defmodule Qiron.SnapshotTest do
  use ExUnit.Case, async: true
  alias Qiron.{Market, Snapshot}

  @tag :tmp_dir
  test "the market keeps answering while a slow disk write is in flight", %{tmp_dir: dir} do
    path = Path.join(dir, "show")
    test = self()

    slow = fn path, state ->
      send(test, {:writing, state.mark})
      Process.sleep(800)
      Snapshot.write!(path, state)
    end

    pid = start_supervised!({Market, path: path, tick: false, write: slow})

    latencies =
      for cents <- 10_100..10_119 do
        {micros, :ok} = :timer.tc(fn -> Market.call({:mark, cents}, pid) end)
        {stage_micros, _} = :timer.tc(fn -> Market.call(:stage, pid) end)
        max(micros, stage_micros)
      end

    assert Enum.max(latencies) < 200_000
    :ok = Market.call(:flush, pid)
    assert (File.read!(path) |> :erlang.binary_to_term()).mark == 10_119

    written = collect_writes([])
    assert List.last(written) == 10_119
    assert length(written) <= 3

    stop_supervised!(Market)
    pid = start_supervised!({Market, path: path, tick: false})
    assert Market.call(:stage, pid).mark_cents == 10_119
  end

  @tag :tmp_dir
  test "stopping the market writes the last change even while the writer is busy", %{tmp_dir: dir} do
    path = Path.join(dir, "show")

    slow = fn path, state ->
      Process.sleep(300)
      Snapshot.write!(path, state)
    end

    pid = start_supervised!({Market, path: path, tick: false, write: slow})
    :ok = Market.call({:mark, 12_345}, pid)
    :ok = Market.call({:mark, 23_456}, pid)
    stop_supervised!(Market)
    assert (File.read!(path) |> :erlang.binary_to_term()).mark == 23_456
  end

  defp collect_writes(acc) do
    receive do
      {:writing, mark} -> collect_writes([mark | acc])
    after
      0 -> Enum.reverse(acc)
    end
  end
end
