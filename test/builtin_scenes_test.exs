defmodule Qiron.BuiltinScenesTest do
  use ExUnit.Case, async: true
  alias Qiron.{Display, Market}

  @ids ~w(intro telethon join blood degen rekt gif joker koyaanisqatsi obama subgenius hank crow beef buffett snake peter)

  @tag :tmp_dir
  test "a fresh show offers every built-in scene ready to take live", %{tmp_dir: dir} do
    pid = start_supervised!({Market, path: Path.join(dir, "show"), tick: false})
    call = &Market.call(&1, pid)
    presets = call.(:panel).presets
    assert Enum.map(presets, & &1.id) == @ids
    assert presets |> Enum.map(&String.downcase(&1.name)) |> Enum.uniq() |> length() == 17

    for %{id: id, name: name} <- presets do
      assert :ok = call.({:preset, id})
      panel = call.(:panel)
      assert %{preset_id: ^id, preset_name: ^name} = panel
      assert panel.mode in ~w(gif blood intro crow beef)
      assert panel.widgets != [] and Enum.uniq(panel.widgets) == panel.widgets
      Enum.each(panel.widgets, &Display.widget_id/1)

      for layer <- panel.layers do
        assert byte_size(layer.text) <= 32767
        assert layer.text =~ ~r/\A[ -~]*\z/
        assert layer.speed in 1..255

        if layer.text != "" do
          assert Display.line_widget(layer.id) in panel.widgets
        end
      end

      texts = Enum.filter(panel.layers, &(&1.text != ""))
      assert texts != [] or id in ~w(intro blood rekt gif crow beef)

      if "sd" in panel.widgets do
        assert %{file: "", playing: true} = panel.gif
      end

      assert :ok = call.({:take, panel.revision})
      assert %{preset_id: ^id, preset_name: ^name, widgets: widgets} = call.(:stage)
      assert widgets == panel.widgets
    end

    assert :ok = call.({:preset, "degen"})
    assert [%{text: rant} | _] = call.(:panel).layers
    assert byte_size(rant) > 2000
    assert rant =~ "POSITIONS OR BAN"
    assert rant =~ "SIR, THIS IS A WENDY'S"
    assert rant =~ "LITERALLY CAN'T GO TITS UP"
  end

  @tag :tmp_dir
  test "an existing show gains the new built-ins and keeps its saved and edited scenes",
       %{tmp_dir: dir} do
    path = Path.join(dir, "show")
    edited_blood = %Display{preset_id: "blood", mode: "blood", widgets: ~w(chart leader)}

    custom = %Display{
      preset_id: "stack-mine",
      mode: "gif",
      widgets: ~w(sd line1),
      lines: %{1 => "MY OWN SCENE"},
      gif: %{preset: "gifS", file: "", playing: true}
    }

    presets =
      for {id, name, mode, widgets} <- [
            {"gif", "GIF", "gif", ~w(sd line1 line2 line3 line4 line5 lineF)},
            {"intro", "Introduction", "intro", ["intro"]},
            {"crow", "Dr. Crow", "crow", ["crow"]},
            {"beef", "Dr. Beef Supreme", "beef", ["beef", "line1"]}
          ],
          into: %{} do
        {id, %{name: name, scene: %Display{preset_id: id, mode: mode, widgets: widgets}}}
      end
      |> Map.put("blood", %{name: "Blood Futures", scene: edited_blood})
      |> Map.put("stack-mine", %{name: "Joker", scene: custom})

    old = %Market{display: custom, draft: edited_blood, presets: presets, revision: 9}
    File.write!(path, :erlang.term_to_binary(old))
    pid = start_supervised!({Market, path: path, tick: false})
    call = &Market.call(&1, pid)
    panel = call.(:panel)
    assert Enum.map(panel.presets, & &1.id) == @ids ++ ["stack-mine"]
    assert List.last(panel.presets).name == "Joker"
    assert %{preset_id: "blood", widgets: ~w(chart leader), live_preset_id: "stack-mine"} = panel
    assert %{preset_name: "Joker", layers: [%{text: "MY OWN SCENE"} | _]} = call.(:stage)
    assert :ok = call.({:preset, "beef"})
    assert call.(:panel).widgets == ["beef", "line1"]
    assert :ok = call.({:preset, "degen"})
    assert %{widgets: ~w(chart ticker lineF line1), revision: rev} = call.(:panel)
    assert :ok = call.({:take, rev})

    stop_supervised!(Market)
    pid = start_supervised!({Market, path: path, tick: false})
    call = &Market.call(&1, pid)
    assert %{preset_id: "degen", live_preset_id: "degen"} = call.(:panel)
    assert :ok = call.({:preset, "stack-mine"})
    assert %{widgets: ~w(sd line1), gif: %{preset: "gifS"}} = call.(:panel)
    assert :ok = call.({:preset, "blood"})
    assert call.(:panel).widgets == ~w(chart leader)
  end
end
