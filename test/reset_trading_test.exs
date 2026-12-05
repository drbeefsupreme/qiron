defmodule Qiron.ResetTradingTest do
  use ExUnit.Case, async: true
  alias Qiron.Market

  defp liquidate_alice(call) do
    call.({:hold, true})
    call.({:mark, 10_000})
    call.({:volatility_bps, 120})
    call.({:name, "alice-seat", "Alice"})
    call.({:name, "bob-seat", "Bob"})
    call.({:account, "lurker"})
    call.({:trade, "alice-seat", "up", 50})
    call.({:trade, "bob-seat", "down", 2})
    call.({:mark, 9_700})
    call.({:mark, 9_900})
  end

  @tag :tmp_dir
  test "a reset flattens every seat, keeps names and the show, and leaves a restorable backup",
       %{tmp_dir: dir} do
    path = Path.join(dir, "show.etf")
    pid = start_supervised!({Market, path: path, tick: false})
    call = &Market.call(&1, pid)
    liquidate_alice(call)

    before = call.(:stage)
    assert [%{name: "Alice", seq: seq}] = before.liquidations
    assert %{refill_in: wait} = call.({:account, "alice-seat"})
    assert is_integer(wait)
    assert %{side: "down"} = call.({:account, "bob-seat"})
    assert before.short_oi_cents > 0

    assert %{backup: backup, seats: 3, epoch: 1} = call.({:reset_trading, false})
    assert Path.dirname(backup) == dir
    assert Path.basename(backup) =~ ~r/^show\.etf\.before-reset-\d{8}-\d{6}$/

    for seat <- ["alice-seat", "bob-seat"] do
      account = call.({:account, seat})
      assert %{side: "flat", piss_coin: 50_000.0, refill_in: nil, market_epoch: 1} = account
      assert [%{id: 1, points: [[_, 0]]}] = account.pnl_runs
    end

    assert %{name: "Alice", liquidations: []} = call.({:account, "alice-seat"})
    assert %{name: "Bob"} = call.({:trade, "bob-seat", "up", 3})
    assert %{side: "down"} = call.({:trade, "alice-seat", "down", 1})

    after_reset = call.(:stage)

    assert %{mark_cents: 9_900, held: true, volatility_bps: 120, market_epoch: 1} = after_reset
    assert after_reset.layers == before.layers
    assert after_reset.preset_id == before.preset_id
    assert after_reset.liquidations == []
    assert %{up: 1, down: 1} = after_reset

    assert Enum.map(after_reset.leaderboard, &{&1.name, &1.balance_cents}) == [
             {"Alice", 5_000_000},
             {"Bob", 5_000_000}
           ]

    call.({:mark, 6_000})
    assert [%{name: "Bob", seq: next}] = call.(:stage).liquidations
    assert next == seq + 1

    assert (File.read!(path) |> :erlang.binary_to_term()).market_epoch == 1
    stop_supervised!(Market)

    File.cp!(backup, path)
    pid = start_supervised!({Market, path: path, tick: false})
    restored = Market.call(:stage, pid)
    assert [%{name: "Alice"}] = restored.liquidations
    assert restored.market_epoch == 0
    assert %{side: "down", name: "Bob"} = Market.call({:account, "bob-seat"}, pid)
    assert %{refill_in: wait} = Market.call({:account, "alice-seat"}, pid)
    assert is_integer(wait)
  end

  @tag :tmp_dir
  test "forgetting names keeps seats but sends everyone back to the name prompt",
       %{tmp_dir: dir} do
    path = Path.join(dir, "show.etf")
    pid = start_supervised!({Market, path: path, tick: false})
    call = &Market.call(&1, pid)
    liquidate_alice(call)

    assert %{backup: first} = call.({:reset_trading, true})
    assert %{backup: second} = call.({:reset_trading, true})
    assert first != second
    assert File.exists?(first) and File.exists?(second)

    assert %{leaderboard: [], liquidations: [], up: 0, down: 0, market_epoch: 2} =
             call.(:stage)

    assert %{name: nil, piss_coin: 50_000.0, side: "flat"} = call.({:account, "alice-seat"})
    assert :name_required = call.({:trade, "alice-seat", "up", 1})
    assert %{name: "Alice"} = call.({:name, "bob-seat", "Alice"})
  end
end
