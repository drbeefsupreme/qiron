defmodule Qiron.TradersTest do
  use ExUnit.Case, async: false
  alias Qiron.{Display, Market}

  @tag :tmp_dir
  test "seats pick unique LED-safe names before trading and keep them through refills and restarts",
       %{tmp_dir: dir} do
    opts = [path: Path.join(dir, "show"), tick: false]
    pid = start_supervised!({Market, opts})
    call = &Market.call(&1, pid)
    assert %{name: nil} = call.({:account, "a"})
    assert :name_required = call.({:trade, "a", "up", 5})

    for bad <- ["", "   ", "🩸🩸", String.duplicate("x", 17), nil, 42, <<255>>],
        do: assert(:invalid_name == call.({:name, "a", bad}))

    assert %{name: "Creme Brulee 2x"} = call.({:name, "a", "  Crème\tBrûlée 🩸 2x "})
    assert :duplicate_name = call.({:name, "b", "CREME BRULEE 2X"})
    assert %{name: "creme brulee 2x"} = call.({:name, "a", "creme brulee 2x"})
    assert %{name: "Baron"} = call.({:name, "b", "Baron"})
    assert %{side: "up"} = call.({:trade, "a", "up", 50})
    assert %{side: "down"} = call.({:trade, "b", "down", 2})
    assert %{leaderboard: [%{name: "Baron"}, %{name: "creme brulee 2x"}]} = call.(:stage)
    call.({:mark, 10_100})

    assert %{
             leaderboard: [
               %{name: "creme brulee 2x", balance_cents: 7_500_000, side: "up", leverage: 50},
               %{name: "Baron", balance_cents: 4_900_000}
             ]
           } = call.({:account, "c"})

    call.({:mark, 9_700})
    assert %{side: "flat", refill_in: wait, name: "creme brulee 2x"} = call.({:account, "a"})
    assert wait in 299..300

    assert %{
             liquidations: [
               %{
                 seq: 1,
                 name: "creme brulee 2x",
                 side: "up",
                 leverage: 50,
                 lost_cents: 5_000_000,
                 verdict: "GOT WRECKED",
                 age_ms: age
               }
             ],
             leaderboard: [%{name: "Baron"}, %{name: "creme brulee 2x", balance_cents: 0}]
           } = call.(:stage)

    assert age < 1000
    assert [%{seq: 1}] = call.({:account, "b"}).liquidations
    stop_supervised!(Market)

    show = opts[:path] |> File.read!() |> :erlang.binary_to_term()
    players = Map.update!(show.players, "a", &%{&1 | refill_at: 0})
    File.write!(opts[:path], :erlang.term_to_binary(%{show | players: players}))
    pid = start_supervised!({Market, opts})
    call = &Market.call(&1, pid)

    assert %{name: "creme brulee 2x", piss_coin: 50_000.0, refill_in: nil} =
             call.({:account, "a"})

    assert [%{seq: 1, name: "creme brulee 2x"}] = call.(:stage).liquidations
    call.({:trade, "a", "down", 50})
    call.({:mark, 9_900})
    assert [%{seq: 2, side: "down", verdict: "IS REKT"}, %{seq: 1}] = call.(:stage).liquidations
  end

  @tag :tmp_dir
  test "old snapshots without names prompt their seats and still announce liquidations",
       %{tmp_dir: dir} do
    path = Path.join(dir, "show")

    legacy = %{
      side: "up",
      bank: 5_000_000,
      entry: 10_000,
      leverage: 10,
      refill_at: nil,
      position_id: "pos"
    }

    show =
      %Market{players: %{"Zq3-legacy-seat" => legacy}}
      |> Map.from_struct()
      |> Map.drop([:liquidations, :liquidation_seq])

    File.write!(path, :erlang.term_to_binary(show))

    pid = start_supervised!({Market, path: path, tick: false})
    call = &Market.call(&1, pid)
    assert %{name: nil, side: "up"} = call.({:account, "Zq3-legacy-seat"})
    assert :name_required = call.({:leverage, "Zq3-legacy-seat", "pos", 5})
    assert %{leaderboard: [], liquidations: []} = call.(:stage)
    call.({:mark, 9_000})

    assert [%{seq: 1, name: "SEAT ZQ3-", leverage: 10, verdict: "GOT WRECKED"}] =
             call.(:stage).liquidations
  end

  @tag :tmp_dir
  test "the join banner advertises the panel's LAN address unless the operator overrides it",
       %{tmp_dir: dir} do
    previous = System.get_env("QYRON_JOIN_URL")
    on_exit(fn -> if previous, do: System.put_env("QYRON_JOIN_URL", previous) end)
    System.delete_env("QYRON_JOIN_URL")
    {:ok, interfaces} = :inet.getifaddrs()

    private =
      for {name, options} <- interfaces,
          flags = Keyword.get(options, :flags, []),
          :up in flags and :running in flags and :loopback not in flags,
          not String.starts_with?(List.to_string(name), ~w(docker br- veth)),
          {:addr, {a, b, _, _} = ip} <- options,
          a == 10 or (a == 172 and b in 16..31) or (a == 192 and b == 168),
          do: ip |> :inet.ntoa() |> List.to_string()

    port = System.get_env("PORT", "4000")
    url = Display.join_url()

    case private do
      [] -> assert url == "chyron.local:" <> port
      _ -> assert url in Enum.map(private, &(&1 <> ":" <> port))
    end

    pid = start_supervised!({Market, path: Path.join(dir, "show"), tick: false})
    call = &Market.call(&1, pid)
    assert :ok = call.({:widgets, ["join"]})
    assert call.(:panel).join_banner == "TRADE BLOOD FUTURES ON YOUR PHONE: " <> url
    assert call.(:stage).join_url == url
    System.put_env("QYRON_JOIN_URL", "blood.example:80")
    assert call.(:panel).join_banner == "TRADE BLOOD FUTURES ON YOUR PHONE: blood.example:80"
    assert call.(:stage).join_url == "blood.example:80"
    System.delete_env("QYRON_JOIN_URL")
    assert call.(:stage).join_url == url
  end
end
