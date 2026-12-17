defmodule Qiron.Market do
  use GenServer
  alias Qiron.{Display, PnlHistory, Snapshot}

  @min_mark 100
  @max_mark 1_000_000
  @slug 5_000_000
  @cooldown_ms 60_000
  @verdicts ["LIQUIDATED", "GOT WRECKED", "IS REKT", "DONATED BLOOD", "BLED OUT", "SPLATTERED"]
  @tickers [
    {"PISSCOIN", "#FFD84A", 1250},
    {"PRICECOIN", "#54CFFF", 2400},
    {"BONER", "#FF77B7", 6900},
    {"FARTCOIN", "#A9EC5C", 420},
    {"ROGUE", "#C18EFF", 8700},
    {"CROW", "#FF9259", 3300}
  ]

  defstruct mark: 10000,
            previous: 10000,
            held: false,
            volatility_bps: 50,
            players: %{},
            display: %Display{},
            draft: nil,
            presets: %{},
            blood_layout_version: 2,
            revision: 0,
            pending_action: nil,
            candles: [],
            splice_seconds: 0,
            ticker_seed: nil,
            liquidations: [],
            liquidation_seq: 0,
            market_epoch: 0,
            ticker_prices: Enum.map(@tickers, &elem(&1, 2))

  def start_link(opts), do: GenServer.start_link(__MODULE__, opts, Keyword.take(opts, [:name]))

  def call(command, server \\ __MODULE__, timeout \\ 5000),
    do: GenServer.call(server, command, timeout)

  def init(opts) do
    Process.flag(:trap_exit, true)
    Code.ensure_loaded!(PnlHistory)
    Display.join_banner!()
    Display.callin_banner!()
    path = Keyword.fetch!(opts, :path)

    show =
      case File.read(path) do
        {:ok, bytes} -> :erlang.binary_to_term(bytes, [:safe])
        {:error, :enoent} -> %__MODULE__{}
      end

    if Keyword.get(opts, :tick, true), do: Process.send_after(self(), :tick, 2000)

    display =
      Map.get_lazy(show, :display, fn ->
        Map.take(show, [:lines, :speeds, :brightness])
      end)

    saved_draft = Map.get(show, :draft) || display
    draft = Display.restore(saved_draft)

    presets =
      Map.merge(Display.restore_presets(saved_draft, draft), Map.get(show, :presets) || %{})

    next = struct(__MODULE__, Map.delete(show, :__struct__))
    next = %{next | display: Display.restore(display), draft: draft, presets: presets}

    next =
      if Map.get(show, :blood_layout_version, 1) < 2 do
        presets =
          Map.update!(presets, "blood", fn saved ->
            %{saved | scene: Display.migrate_blood_widgets(saved.scene)}
          end)

        %{
          next
          | display: Display.migrate_blood_widgets(next.display),
            draft: Display.migrate_blood_widgets(next.draft),
            presets: presets,
            blood_layout_version: 2
        }
      else
        next
      end

    restored = next |> migrate_accounts() |> record_mark()
    if restored != show, do: Snapshot.write!(path, restored)

    {:ok, writer} =
      Snapshot.start_link(path: path, write: Keyword.get(opts, :write, &Snapshot.write!/2))

    {:ok, {restored, writer, arm_splice(%{cue: nil, save_pending: false, path: path})}}
  end

  def terminate(_, {s, writer, _}) do
    Snapshot.save(writer, s)
    Snapshot.flush(writer)
  end

  def handle_info({:EXIT, writer, reason}, {_, writer, _} = state), do: {:stop, reason, state}
  def handle_info({:EXIT, _, _}, state), do: {:noreply, state}

  def handle_info(:save, {s, writer, %{save_pending: true} = fx}) do
    Snapshot.save(writer, s)
    {:noreply, {s, writer, %{fx | save_pending: false}}}
  end

  def handle_info(:save, state), do: {:noreply, state}

  def handle_info(:tick, {s, writer, fx}) do
    next =
      if s.held do
        s |> observe_players(s.mark) |> record_mark()
      else
        step = :rand.uniform(2 * s.volatility_bps + 1) - s.volatility_bps - 1
        move(s, div(s.mark * (10_000 + step) + 5_000, 10_000))
      end

    seed = if s.ticker_seed, do: :rand.seed_s(s.ticker_seed), else: :rand.seed_s(:exsss)
    {prices, seed} = Enum.map_reduce(s.ticker_prices, seed, &tick_price/2)
    next = %{next | ticker_prices: prices, ticker_seed: :rand.export_seed_s(seed)}
    Process.send_after(self(), :tick, 2000)
    {:noreply, {next, writer, persist(next, s, fx)}}
  end

  def handle_call({:screen_cue, kind, seed}, _, {s, writer, fx})
      when kind in ["crack", "stars"] and seed in 0..0xFFFFFFFF do
    {:reply, :ok, {s, writer, %{fx | cue: {kind, seed, now_ms()}}}}
  end

  def handle_call({:splice_seconds, seconds}, _, {s, writer, fx}) when seconds in [0, 5, 60] do
    if seconds == s.splice_seconds do
      {:reply, :ok, {s, writer, fx}}
    else
      next = %{s | splice_seconds: seconds}
      {:reply, :ok, {next, writer, arm_splice(persist(next, s, fx))}}
    end
  end

  def handle_call(:restart_films, _, {s, writer, fx}) do
    {:reply, :ok, {s, writer, Map.put(fx, :restart_at, now_ms())}}
  end

  def handle_call(:flush, _, {s, writer, fx}) do
    Snapshot.save(writer, s)
    Snapshot.flush(writer)
    {:reply, :ok, {s, writer, %{fx | save_pending: false}}}
  end

  def handle_call({:reset_trading, forget_names}, _, {s, writer, fx})
      when is_boolean(forget_names) do
    backup = backup_path(fx.path)
    Snapshot.write!(backup, s)
    next = reset_trading(s, forget_names)
    Snapshot.save(writer, next)
    Snapshot.flush(writer)

    {:reply, %{backup: backup, seats: map_size(next.players), epoch: next.market_epoch},
     {next, writer, %{fx | save_pending: false}}}
  end

  def handle_call(:splice_seconds, _, {s, _, _} = state), do: {:reply, s.splice_seconds, state}

  # Mirror the connected board's photo capability without editing the saved show.
  def handle_call(:splice_suspended, _, {s, writer, fx}),
    do: {:reply, :ok, {s, writer, Map.put(fx, :splice_suspended, true)}}

  def handle_call(:splice_rearmed, _, {s, writer, fx}),
    do: {:reply, :ok, {s, writer, arm_splice(Map.delete(fx, :splice_suspended))}}

  def handle_call(command, _, {s, _, fx} = state) when command in [:stage, :panel, :live_panel] do
    {_, scene} = apply_command(command, s)
    seconds = if fx[:splice_suspended], do: 0, else: s.splice_seconds
    now = now_ms()

    cue =
      case fx.cue do
        {kind, seed, at} when now - at < 10_000 -> %{kind: kind, seed: seed, elapsed_ms: now - at}
        _ -> nil
      end

    {:reply,
     Map.merge(scene, %{
       screen_cue: cue,
       restart_at: fx[:restart_at],
       restart_elapsed_ms: if(fx[:restart_at], do: now - fx.restart_at, else: 0),
       splice_seconds: seconds,
       splice_generation: fx.splice_generation,
       splice_elapsed_ms: if(seconds == 0, do: 0, else: now - fx.splice_at)
     }), state}
  end

  def handle_call(command, _, {s, writer, fx}) do
    {next, reply} = apply_command(command, s)

    fx =
      if match?({:take, _}, command) and reply == :ok, do: Map.delete(fx, :restart_at), else: fx

    {:reply, reply, {next, writer, persist(next, s, fx)}}
  end

  defp backup_path(path, attempt \\ 1) do
    {{y, mo, d}, {h, mi, sec}} = :calendar.local_time()

    stamp =
      :io_lib.format("~4..0B~2..0B~2..0B-~2..0B~2..0B~2..0B", [y, mo, d, h, mi, sec])
      |> IO.iodata_to_binary()

    suffix = if attempt == 1, do: "", else: "-#{attempt}"
    candidate = "#{path}.before-reset-#{stamp}#{suffix}"
    if File.exists?(candidate), do: backup_path(path, attempt + 1), else: candidate
  end

  defp reset_trading(s, forget_names) do
    at = System.system_time(:millisecond)

    players =
      Map.new(s.players, fn {id, p} ->
        name = if forget_names, do: nil, else: p.name

        {id,
         Map.merge(fresh_player(s.mark), %{name: name, pnl_runs: PnlHistory.start([], at, 0)})}
      end)

    %{s | players: players, liquidations: [], market_epoch: s.market_epoch + 1}
  end

  defp tick_price(price, seed) do
    {step, seed} = :rand.uniform_s(max(1, div(price, 50)), seed)
    {direction, seed} = :rand.uniform_s(2, seed)
    next = if direction == 1, do: max(1, price - step), else: min(@max_mark, price + step)
    {next, seed}
  end

  defp now_ms, do: System.monotonic_time(:millisecond)

  defp arm_splice(fx) do
    <<id::48>> = :crypto.strong_rand_bytes(6)
    Map.merge(fx, %{splice_at: now_ms(), splice_generation: id + 1})
  end

  defp persist(s, s, fx), do: fx
  defp persist(_, _, %{save_pending: true} = fx), do: fx

  defp persist(_, _, fx) do
    Process.send_after(self(), :save, 250)
    %{fx | save_pending: true}
  end

  defp apply_command(:stage, s), do: {s, stage(s)}

  defp apply_command({:account, id}, s) do
    {s, p, at} = seat(s, id)
    {s, account(s, id, p, at)}
  end

  defp apply_command({:name, id, raw}, s) do
    {s, p, at} = seat(s, id)

    case trader_name(raw) do
      nil ->
        {s, :invalid_name}

      name ->
        key = String.downcase(name)

        if Enum.any?(s.players, fn {other, q} ->
             other != id and q.name != nil and String.downcase(q.name) == key
           end) do
          {s, :duplicate_name}
        else
          p = %{p | name: name}
          s = %{s | players: Map.put(s.players, id, p)}
          {s, account(s, id, p, at)}
        end
    end
  end

  defp apply_command({:trade, id, side, leverage}, s)
       when side in ["up", "down", "flat"] and leverage in 1..50 do
    {s, p, at} = seat(s, id)

    cond do
      p.name == nil ->
        {s, :name_required}

      p.refill_at != nil ->
        {s, :liquidated}

      p.side == side ->
        {s, account(s, id, p, at)}

      true ->
        position = if side == "flat", do: nil, else: new_position_id()
        settle_position(s, id, Map.put(p, :position_id, position), side, leverage, at)
    end
  end

  defp apply_command({:leverage, id, position, leverage}, s)
       when is_binary(position) and leverage in 1..50 do
    {s, p, at} = seat(s, id)

    cond do
      p.name == nil -> {s, :name_required}
      p.side == "flat" or p.position_id != position -> {s, :position_changed}
      p.leverage == leverage -> {s, account(s, id, p, at)}
      true -> settle_position(s, id, p, p.side, leverage, at)
    end
  end

  defp apply_command({:refill, id}, s) do
    case s.players[id] do
      %{refill_at: deadline} when is_integer(deadline) ->
        if System.system_time(:millisecond) >= deadline,
          do: apply_command({:account, id}, s),
          else: {s, :liquidated}

      _ ->
        {s, :invalid}
    end
  end

  defp apply_command({:hold, held}, s) when is_boolean(held), do: {%{s | held: held}, :ok}

  defp apply_command({:volatility_bps, value}, s) when value in 0..500,
    do: {%{s | volatility_bps: value}, :ok}

  defp apply_command({:mark, cents}, s) when cents in @min_mark..@max_mark,
    do: {move(s, cents), :ok}

  defp apply_command({:nudge, dir}, s) when dir in [-1, 1],
    do: {move(s, round(s.mark * (1 + dir * 0.05))), :ok}

  defp apply_command(:panel, s) do
    draft = scene(s.draft, s)

    {s,
     Map.merge(draft, %{
       revision: s.revision,
       dirty: s.draft != s.display or s.pending_action != nil,
       live_mode: s.display.mode,
       live_preset_id: s.display.preset_id,
       presets: Display.preset_list(s.presets, [s.draft.preset_id, s.display.preset_id]),
       live_melt: s.display.melt,
       live_hue: s.display.hue,
       action: s.pending_action
     })}
  end

  defp apply_command(:live_panel, s), do: {s, scene(s.display, s)}

  defp apply_command({:mode, mode}, s) do
    if Display.builtin?(mode), do: apply_command({:preset, mode}, s), else: {s, :invalid}
  end

  defp apply_command({:preset, id}, s) do
    case Display.load_preset(s.presets, id, s.draft.brightness) do
      {:ok, _, _} when id == s.draft.preset_id -> {s, :ok}
      {:ok, scene, presets} -> edit(%{s | presets: presets}, scene, nil)
      :error -> {s, :invalid}
    end
  end

  defp apply_command({:save_as, raw}, s) when is_binary(raw) do
    name = raw |> String.trim() |> String.normalize(:nfc)

    cond do
      String.length(name) not in 1..48 or String.match?(name, ~r/\p{Cc}/u) ->
        {s, :invalid_preset_name}

      Enum.any?(s.presets, fn {_, preset} ->
        String.downcase(preset.name) == String.downcase(name)
      end) ->
        {s, :duplicate_preset_name}

      true ->
        id = "stack-" <> Base.url_encode64(:crypto.strong_rand_bytes(12), padding: false)
        draft = %{s.draft | preset_id: id}
        presets = Map.put(s.presets, id, %{name: name, scene: draft})
        edit(%{s | presets: presets}, draft, s.pending_action)
    end
  end

  defp apply_command({:live_fx, melt, hue}, s) when melt in 0..100 and hue in 0..100 do
    live = %{s.display | melt: melt, hue: hue}
    id = live.preset_id
    saved = s.presets[id].scene
    clean = s.draft == s.display and is_nil(s.pending_action)

    presets =
      if clean or
           (s.draft.preset_id != id and {saved.melt, saved.hue} == {s.display.melt, s.display.hue}) do
        put_in(s.presets, [id, :scene], %{saved | melt: melt, hue: hue})
      else
        s.presets
      end

    {%{s | display: live, draft: if(clean, do: live, else: s.draft), presets: presets}, :ok}
  end

  defp apply_command({:take, rev}, %{revision: rev} = s) do
    {%{s | display: s.draft, pending_action: nil, revision: rev + 1}, :ok}
  end

  defp apply_command({:take, _}, s), do: {s, :stale}

  defp apply_command({:action, name}, s) do
    case Display.cue(s.draft, name) do
      {:ok, draft, action} -> edit(s, draft, action)
      error -> {s, error}
    end
  end

  defp apply_command(command, s) do
    case Display.change(s.draft, command) do
      {:ok, draft} ->
        action = if draft.mode == s.draft.mode and "sd" in draft.widgets, do: s.pending_action
        edit(s, draft, action)

      error ->
        {s, error}
    end
  end

  defp edit(%{draft: draft, pending_action: action} = s, draft, action), do: {s, :ok}

  defp edit(s, draft, action),
    do:
      {%{
         s
         | draft: draft,
           presets: put_in(s.presets, [draft.preset_id, :scene], draft),
           pending_action: action,
           revision: s.revision + 1
       }, :ok}

  defp record_mark(s) do
    bucket = div(System.system_time(:second), 10) * 10
    mark = s.mark

    candles =
      case s.candles do
        [%{bucket: ^bucket} = current | history] ->
          [
            %{current | high: max(current.high, mark), low: min(current.low, mark), close: mark}
            | history
          ]

        prior ->
          candle = %{bucket: bucket, open: mark, high: mark, low: mark, close: mark}
          [candle | Enum.filter(prior, &(&1.bucket < bucket and &1.bucket > bucket - 240))]
      end

    %{s | candles: candles}
  end

  defp move(s, cents) do
    mark = min(@max_mark, max(@min_mark, cents))

    next = observe_players(s, mark)
    record_mark(%{next | previous: s.mark, mark: mark})
  end

  defp observe_players(s, mark) do
    at = System.system_time(:millisecond)

    {players, events} =
      Enum.map_reduce(s.players, [], fn {id, p}, events ->
        next =
          cond do
            p.refill_at ->
              refill_when_due(p, mark, at)

            p.side == "flat" ->
              p

            true ->
              case equity(p, mark) do
                0 ->
                  %{
                    p
                    | side: "flat",
                      bank: 0,
                      leverage: 1,
                      refill_at: at + @cooldown_ms,
                      pnl_runs: PnlHistory.finish(p.pnl_runs, at, -@slug)
                  }

                amount ->
                  %{p | pnl_runs: PnlHistory.sample(p.pnl_runs, at, amount - @slug)}
              end
          end

        events =
          if next.refill_at != nil and p.refill_at == nil,
            do: [liquidation_event(id, p, at) | events],
            else: events

        {{id, next}, events}
      end)

    {feed, seq} =
      events
      |> Enum.sort_by(& &1.name)
      |> Enum.reduce({s.liquidations, s.liquidation_seq}, fn event, {feed, seq} ->
        {[Map.put(event, :seq, seq + 1) | feed], seq + 1}
      end)

    %{
      s
      | players: Map.new(players),
        liquidations: Enum.take(feed, 20),
        liquidation_seq: seq
    }
  end

  defp liquidation_event(id, p, at) do
    %{
      name: p.name || "SEAT " <> String.upcase(String.slice(id, 0, 4)),
      side: p.side,
      leverage: p.leverage,
      lost_cents: p.bank,
      at: at
    }
  end

  defp trader_name(raw) when is_binary(raw) and byte_size(raw) <= 256 do
    if String.valid?(raw) do
      name =
        raw
        |> String.normalize(:nfkd)
        |> String.replace(~r/\s+/u, " ")
        |> String.replace(~r/[^\x20-\x7E]/u, "")
        |> String.replace(~r/ +/, " ")
        |> String.trim()

      if String.length(name) in 1..16, do: name
    end
  end

  defp trader_name(_), do: nil

  defp leaderboard(s, count) do
    s.players
    |> Enum.filter(fn {_, p} -> p.name != nil end)
    |> Enum.map(fn {_, p} ->
      %{name: p.name, balance_cents: equity(p, s.mark), side: p.side, leverage: p.leverage}
    end)
    |> Enum.sort_by(&{-&1.balance_cents, String.downcase(&1.name)})
    |> Enum.take(count)
  end

  defp public_liquidations(s) do
    now = System.system_time(:millisecond)

    s.liquidations
    |> Enum.take(10)
    |> Enum.map(fn event ->
      event
      |> Map.take([:seq, :name, :side, :leverage, :lost_cents])
      |> Map.merge(%{
        age_ms: max(0, now - event.at),
        verdict: Enum.at(@verdicts, rem(event.seq, length(@verdicts)))
      })
    end)
  end

  defp fresh_player(mark),
    do: %{side: "flat", bank: @slug, entry: mark, leverage: 1, refill_at: nil, name: nil}

  defp refill_when_due(%{refill_at: deadline} = p, mark, at)
       when is_integer(deadline) and deadline <= at do
    %{fresh_player(mark) | name: p.name}
    |> Map.put(:pnl_runs, PnlHistory.start(p.pnl_runs, deadline, 0))
  end

  defp refill_when_due(p, _, _), do: p

  defp seat(s, id) do
    at = System.system_time(:millisecond)

    p =
      case Map.fetch(s.players, id) do
        {:ok, existing} -> refill_when_due(existing, s.mark, at)
        :error -> Map.put(fresh_player(s.mark), :pnl_runs, PnlHistory.start([], at, 0))
      end

    {%{s | players: Map.put(s.players, id, p)}, p, at}
  end

  defp new_position_id, do: Base.url_encode64(:crypto.strong_rand_bytes(12), padding: false)

  defp settle_position(s, id, p, side, leverage, at) do
    bank = equity(p, s.mark)

    next = %{
      p
      | side: side,
        bank: bank,
        entry: s.mark,
        leverage: if(side == "flat", do: 1, else: leverage),
        pnl_runs: PnlHistory.sample(p.pnl_runs, at, bank - @slug)
    }

    s = %{s | players: Map.put(s.players, id, next)}
    {s, account(s, id, next, at)}
  end

  defp migrate_accounts(s) do
    players =
      Map.new(s.players, fn
        {_, %{leverage: _}} = current ->
          current

        {id, old} ->
          stake = min(old.bank, 10_000)

          change =
            case old.side do
              "flat" -> 0
              "up" -> s.mark - old.entry
              "down" -> old.entry - s.mark
            end

          bank = 50 * (old.bank + max(-stake, round(stake * change / old.entry)))
          deadline = if bank == 0, do: System.system_time(:millisecond) + @cooldown_ms
          {id, %{fresh_player(s.mark) | bank: bank, refill_at: deadline}}
      end)

    at = System.system_time(:millisecond)

    players =
      Map.new(players, fn {id, p} ->
        p =
          if Map.has_key?(p, :pnl_runs) do
            p
          else
            runs =
              if p.refill_at do
                ended = p.refill_at - @cooldown_ms
                [] |> PnlHistory.start(ended, -@slug) |> PnlHistory.finish(ended, -@slug)
              else
                PnlHistory.start([], at, equity(p, s.mark) - @slug)
              end

            Map.put(p, :pnl_runs, runs)
          end

        p =
          if p.side == "flat", do: p, else: Map.put_new_lazy(p, :position_id, &new_position_id/0)

        p = Map.put_new(p, :name, nil)

        p =
          case p do
            %{refill_at: deadline, pnl_runs: [%{ended_at_ms: ended} | _]}
            when is_integer(deadline) and is_integer(ended) ->
              %{p | refill_at: min(deadline, ended + @cooldown_ms)}

            _ ->
              p
          end

        {id, refill_when_due(p, s.mark, at)}
      end)

    %{s | players: players}
  end

  defp equity(%{side: "flat", bank: bank}, _), do: bank

  defp equity(p, mark) do
    change = if p.side == "up", do: mark - p.entry, else: p.entry - mark
    pnl = p.bank * p.leverage * change
    rounded = div(abs(pnl) + div(p.entry, 2), p.entry)
    max(0, p.bank + if(pnl < 0, do: -rounded, else: rounded))
  end

  defp liquidation("flat", _, _, _), do: nil

  defp liquidation(side, entry, bank, leverage) do
    exposure = bank * leverage
    loss_numerator = bank * entry - div(entry, 2)
    distance = div(loss_numerator + exposure - 1, exposure)
    trigger = if side == "up", do: entry - distance, else: entry + distance
    if trigger in @min_mark..@max_mark, do: trigger
  end

  defp account(s, id, p, at) do
    balance = equity(p, s.mark)
    active = liquidation(p.side, p.entry, p.bank, p.leverage)

    quotes =
      for side <- ["up", "down"], into: %{} do
        triggers =
          for lev <- 1..50, is_nil(p.refill_at) do
            if {side, lev} == {p.side, p.leverage},
              do: active,
              else: liquidation(side, s.mark, balance, lev)
          end

        {side, triggers}
      end

    remaining =
      if p.refill_at do
        div(max(0, p.refill_at - at) + 999, 1000)
      end

    %{
      pnl_runs: PnlHistory.public(p.pnl_runs),
      as_of_ms: at,
      side: p.side,
      piss_coin: balance / 100,
      mark_cents: s.mark,
      position_id: if(p.side != "flat", do: p.position_id),
      entry_cents: if(p.side != "flat", do: p.entry),
      stake_cents: if(p.side != "flat", do: p.bank),
      liquidation_cents: active,
      candles: Enum.reverse(s.candles),
      quotes_cents: quotes,
      leverage: p.leverage,
      refill_in: remaining,
      seat: String.slice(id, 0, 6),
      name: p.name,
      leaderboard: leaderboard(s, 5),
      liquidations: public_liquidations(s),
      market_epoch: s.market_epoch
    }
  end

  defp stage(s) do
    scene(s.display, s)
  end

  defp scene(display, s) do
    {up, down, long_oi, short_oi} =
      Enum.reduce(s.players, {0, 0, 0, 0}, fn
        {_, %{side: "flat"}}, totals ->
          totals

        {_, p}, {up, down, long, short} ->
          notional = div(p.bank * p.leverage * s.mark + div(p.entry, 2), p.entry)

          if p.side == "up",
            do: {up + 1, down, long + notional, short},
            else: {up, down + 1, long, short + notional}
      end)

    scene = %{
      mode: display.mode,
      preset_id: display.preset_id,
      preset_name: Map.fetch!(s.presets, display.preset_id).name,
      widgets: display.widgets,
      melt: display.melt,
      hue: display.hue,
      gif: display.gif,
      sd_widgets: Qiron.Mathpocalypse.preview(display.gif.file),
      brightness: display.brightness,
      mark_cents: s.mark,
      candles: Enum.reverse(s.candles),
      tickers:
        Enum.zip_with(@tickers, s.ticker_prices, fn {symbol, color, _}, price ->
          %{symbol: symbol, color: color, price_cents: price}
        end),
      mark: s.mark / 100,
      change: (s.mark - s.previous) / 100,
      up: up,
      down: down,
      long_oi_cents: long_oi,
      short_oi_cents: short_oi,
      held: s.held,
      volatility_bps: s.volatility_bps,
      layers: Display.layers(display),
      leaderboard: leaderboard(s, 5),
      liquidations: public_liquidations(s),
      market_epoch: s.market_epoch,
      join_url: Display.join_url()
    }

    Enum.reduce(display.widgets, scene, fn
      "join", scene -> Map.put(scene, :join_banner, Display.join_banner!())
      "callin", scene -> Map.put(scene, :callin_banner, Display.callin_banner!())
      _, scene -> scene
    end)
  end
end
