defmodule Qiron.MathpocalypseTest do
  use ExUnit.Case, async: true
  alias Qiron.{Display, Market, Mathpocalypse}

  @tag :tmp_dir
  test "both editions of every cutaway load, take and resolve to the same artwork", %{
    tmp_dir: dir
  } do
    pid = start_supervised!({Market, path: Path.join(dir, "math"), tick: false})
    call = &Market.call(&1, pid)
    ids = Mathpocalypse.widget_ids()
    assert Enum.sort(Map.values(ids)) == Enum.to_list(32..127)

    for {"math-" <> key, id} <- ids do
      assert Display.widget_id("math-" <> key) == id

      assert <<"GIF89a", 128::little-16, 96::little-16, _::binary>> =
               File.read!("priv/static/math/#{key}.gif")
    end

    assert length(Mathpocalypse.shoot_scenes()) == 15

    for {key, _, _} <- Mathpocalypse.shoot_scenes() do
      assert :ok = call.({:preset, key})
      assert %{widgets: [^key], revision: rev} = call.(:panel)
      assert :ok = call.({:take, rev})
      assert :invalid = call.({:preset, String.replace_prefix(key, "math-", "math-sd-")})
    end

    for [{"math-" <> key = layered, _, _}, {sd, _, _}] <-
          Enum.chunk_every(Mathpocalypse.scenes(), 2) do
      assert :ok = call.({:preset, layered})
      %{widgets: stack, revision: rev} = call.(:panel)
      assert stack != []
      assert {:ok, _} = Display.change(%Display{}, {:widgets, stack})
      assert :ok = call.({:take, rev})
      assert :ok = call.({:preset, sd})
      assert call.(:stage).widgets == stack

      assert %{widgets: ["sd"], gif: %{preset: "gifM", file: file}, sd_widgets: ^stack} =
               call.(:panel)

      assert file == "/gifs/math/#{key}.gif"
      assert :ok = call.({:take, call.(:panel).revision})
      assert call.(:stage).gif.file == file
    end
  end

  @tag :tmp_dir
  test "a copy survives a reset, a replay and a controller restart", %{tmp_dir: dir} do
    opts = [path: Path.join(dir, "math"), tick: false]
    pid = start_supervised!({Market, opts})
    call = &Market.call(&1, pid)
    assert :invalid = call.(:reset_math)
    assert :ok = call.({:preset, "math-knot"})
    assert :invalid = call.({:widgets, Enum.take(Map.keys(Mathpocalypse.widget_ids()), 24)})
    assert :ok = call.({:widgets, ~w(math-knot line3 math-eye)})
    assert :ok = call.({:line, 3, "I STILL GO TO THE GYM"})
    assert :ok = call.({:save_as, "Cut three"})
    copy = call.(:panel)
    assert :ok = call.({:take, copy.revision})
    assert :ok = call.(:restart_films)
    assert is_integer(call.(:stage).restart_at)
    assert :ok = call.({:preset, "math-knot"})
    assert :ok = call.(:reset_math)
    assert call.(:panel).widgets == ~w(math-cosmos math-knot math-eye)
    stop_supervised!(Market)
    new = start_supervised!({Market, opts})
    assert Market.call(:stage, new).widgets == copy.widgets
    assert Market.call(:stage, new).restart_at == nil
    assert Market.call(:panel, new).widgets == ~w(math-cosmos math-knot math-eye)
  end
end
