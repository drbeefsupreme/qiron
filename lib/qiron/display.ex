defmodule Qiron.Display do
  @ids ~w(sd chart intro crow beef peter santa ticker line1 line2 line3 line4 line5 lineF join price interest callin snake daniel leader rekt buffett)
       |> Enum.with_index()
       |> Map.new()
       |> Map.merge(Qiron.Mathpocalypse.widget_ids())
  @stack_limit 23
  @gif_widgets ~w(sd line1 line2 line3 line4 line5 lineF)
  @booth Qiron.Scenes.builtins()
  @builtins @booth ++ Qiron.Mathpocalypse.scenes() ++ Qiron.Mathpocalypse.shoot_scenes()
  @builtin_ids Enum.map(@builtins, &elem(&1, 0))
  @defaults Map.new(@builtins, fn {id, _, scene} -> {id, scene} end)

  defstruct preset_id: "gif",
            widgets: @gif_widgets,
            melt: 0,
            hue: 0,
            mode: "gif",
            brightness: 255,
            lines: %{},
            speeds: %{},
            gif: %{preset: "gifJ", file: "", playing: true}

  @folders %{
    "gifK" => "koyaanisqatsi",
    "gifO" => "obama",
    "gifF" => "flag",
    "gifD" => "drugs",
    "gifJ" => "joker",
    "gifS" => "spooky",
    "gifB" => "subgenius",
    "gifT" => "transparent",
    "gifA" => "aj",
    "gifP" => "blue",
    "gifH" => "hank",
    "gifM" => "math"
  }

  @effects ~w(runFeatureDemo drawRandomShapes drawRandomPixels hitShapes hitPixels setBlackBackground setRedBackground toggleBlinking nextGif noGif enableGifsLoop disableGifsLoop gifK gifO gifF gifD gifJ gifS gifB gifT gifA gifP gifH clearLoops)
  @methods @effects |> Enum.with_index(13) |> Map.new()
  def actions, do: ~w(caw dopamine clearText clear) ++ @effects
  def method(name), do: Map.fetch!(@methods, name)

  def widget_id(widget), do: Map.fetch!(@ids, widget)

  def join_url do
    case System.get_env("QYRON_JOIN_URL") do
      url when url in [nil, ""] ->
        port = System.get_env("PORT", "4000")

        case lan_address() do
          nil -> "chyron.local:" <> port
          address -> address <> ":" <> port
        end

      url ->
        url
    end
  end

  def lan_address do
    {:ok, interfaces} = :inet.getifaddrs()
    routed = default_route_interfaces()

    interfaces
    |> Enum.flat_map(fn {name, options} ->
      name = List.to_string(name)
      flags = Keyword.get(options, :flags, [])

      for {:addr, {a, b, _, _} = ip} <- options,
          :up in flags and :running in flags and :loopback not in flags,
          not String.starts_with?(name, ~w(docker br- veth virbr lo tun tap wg zt tailscale)),
          a == 10 or (a == 172 and b in 16..31) or (a == 192 and b == 168),
          do: {interface_rank(name, routed), name, ip}
    end)
    |> Enum.min(fn -> nil end)
    |> case do
      nil -> nil
      {_, _, ip} -> ip |> :inet.ntoa() |> List.to_string()
    end
  end

  defp interface_rank(name, routed) do
    cond do
      name in routed -> 0
      String.starts_with?(name, "wlan") -> 1
      String.starts_with?(name, ["eth", "en"]) -> 2
      true -> 3
    end
  end

  defp default_route_interfaces do
    case File.read("/proc/net/route") do
      {:ok, table} ->
        for line <- tl(String.split(table, "\n", trim: true)),
            [name, "00000000" | _] <- [String.split(line)],
            do: name

      {:error, _} ->
        []
    end
  end

  def join_banner! do
    url = join_url()

    line =
      [
        {"TRADE BLOOD FUTURES ON YOUR PHONE", url},
        {"WI-FI", System.get_env("QYRON_JOIN_SSID")},
        {"PASSWORD", System.get_env("QYRON_JOIN_PASSWORD")}
      ]
      |> Enum.reject(fn {_, value} -> value in [nil, ""] end)
      |> Enum.map_join("   ", fn {label, value} -> label <> ": " <> value end)

    unless byte_size(line) <= 240 and String.valid?(line) and
             not String.match?(line, ~r/[[:cntrl:]]/u) do
      raise ArgumentError,
            "QYRON_JOIN_URL, QYRON_JOIN_SSID and QYRON_JOIN_PASSWORD must form one UTF-8 banner of at most 240 bytes including labels, without control characters"
    end

    line
  end

  def callin_banner! do
    number = System.get_env("QYRON_CALLIN_NUMBER", "") |> String.trim()

    if number == "" do
      "TELETHON CALL-IN"
    else
      banner = "LEAVE US A VOICEMAIL AT " <> number

      unless byte_size(banner) <= 120 and Regex.match?(~r/\A[ -~]+\z/, banner) do
        raise ArgumentError,
              "QYRON_CALLIN_NUMBER must form a banner of at most one hundred twenty printable ASCII bytes including the LEAVE US A VOICEMAIL AT prefix"
      end

      banner
    end
  end

  def line_widget(6), do: "lineF"
  def line_widget(id), do: "line#{id}"

  def builtin?(id), do: Map.has_key?(@defaults, id)

  defp name(id), do: List.keyfind(@builtins, id, 0) |> elem(1)

  defp builtin(id), do: struct!(%__MODULE__{preset_id: id}, Map.fetch!(@defaults, id))

  def restore(%{widgets: _, mode: mode} = old) do
    struct(__MODULE__, Map.delete(old, :__struct__))
    |> Map.put(:preset_id, Map.get(old, :preset_id, mode))
  end

  def restore(old) do
    mode = Map.get(old, :mode, "gif")
    keys = if mode == "gif", do: [:brightness, :lines, :speeds, :gif], else: [:brightness]
    struct!(builtin(mode), Map.take(old, keys))
  end

  def migrate_blood_widgets(%{preset_id: "blood", widgets: ["chart", "ticker"]} = scene),
    do: %{scene | widgets: @defaults["blood"].widgets}

  def migrate_blood_widgets(scene), do: scene

  def restore_presets(old, draft) do
    remembered = Map.get(old, :templates, %{})

    for {id, _, _} <- @booth, into: %{} do
      base = %{builtin(id) | brightness: draft.brightness}

      scene =
        cond do
          draft.preset_id == id ->
            draft

          Map.has_key?(remembered, id) ->
            struct!(base, Map.fetch!(remembered, id))

          id == "gif" and not Map.has_key?(old, :widgets) ->
            struct!(base, Map.take(old, [:lines, :speeds, :gif]))

          true ->
            base
        end

      {id, %{name: name(id), scene: scene}}
    end
  end

  # Materialize a cutaway only when first requested. Unused film settings
  # should not enlarge every market snapshot on the Pi.
  def load_preset(presets, id, brightness) do
    case Map.fetch(presets, id) do
      {:ok, %{scene: scene}} ->
        {:ok, scene, presets}

      :error when is_map_key(@defaults, id) ->
        scene = %{builtin(id) | brightness: brightness}
        {:ok, scene, Map.put(presets, id, %{scene: scene, name: name(id)})}

      :error ->
        :error
    end
  end

  def preset_list(presets, selected) do
    custom =
      presets |> Map.drop(@builtin_ids) |> Enum.sort_by(fn {_, p} -> String.downcase(p.name) end)

    # Keep the original booth rail compact when switching between shows.
    current = for "math-" <> _ = id <- Enum.uniq(selected), do: %{id: id, name: presets[id].name}

    Enum.map(@booth, fn {id, name, _} -> %{id: id, name: name} end) ++
      current ++
      Enum.map(custom, fn {id, p} -> %{id: id, name: p.name, widgets: p.scene.widgets} end)
  end

  def cue(d, name) do
    if "sd" in d.widgets or is_nil(name) or
         (name in ["caw", "dopamine", "clearText"] and
            Enum.any?(d.widgets, &String.starts_with?(&1, "line"))) do
      apply_cue(d, name)
    else
      :wrong_mode
    end
  end

  defp apply_cue(_, name) when not is_binary(name) and not is_nil(name), do: :invalid
  defp apply_cue(d, nil), do: {:ok, d, nil}

  defp apply_cue(d, name) when name in ["caw", "dopamine", "clearText", "clear"] do
    {:ok, next} = change(d, {:macro, name})
    {:ok, next, if(name == "clear", do: "clearLoops")}
  end

  defp apply_cue(d, "gifM"),
    do: {:ok, %{d | gif: %{preset: "gifM", file: "/gifs/math/knot.gif", playing: true}}, nil}

  defp apply_cue(d, preset) when is_map_key(@folders, preset),
    do: {:ok, %{d | gif: %{preset: preset, file: "", playing: true}}, nil}

  defp apply_cue(d, name)
       when name in ["nextGif", "noGif", "enableGifsLoop", "disableGifsLoop", "clearLoops"] do
    play = name in ["nextGif", "enableGifsLoop"]
    {:ok, next} = change(d, {:playing, play})
    {:ok, next, if(name in ["nextGif", "clearLoops"], do: name)}
  end

  defp apply_cue(d, name) when name in @effects, do: {:ok, d, name}
  defp apply_cue(_, _), do: :invalid

  def layers(display) do
    for {speed, id} <- Enum.with_index([10, 20, 40, 80, 120, 40], 1) do
      text = Map.get(display.lines, id, "")
      %{id: id, speed: Map.get(display.speeds, id, speed), text: text, override: text}
    end
  end

  def change(%{preset_id: "math-" <> _ = id} = d, :reset_math),
    do: {:ok, %{builtin(id) | brightness: d.brightness}}

  def change(d, {:widgets, widgets}) when is_list(widgets) do
    if length(widgets) <= @stack_limit and Enum.uniq(widgets) == widgets and
         Enum.all?(widgets, &Map.has_key?(@ids, &1)),
       do: {:ok, %{d | widgets: widgets}},
       else: :invalid
  end

  def change(d, {:fx, melt, hue}) when melt in 0..100 and hue in 0..100,
    do: {:ok, %{d | melt: melt, hue: hue}}

  def change(d, {:melt, melt}), do: change(d, {:fx, melt, d.hue})
  def change(d, {:hue, hue}), do: change(d, {:fx, d.melt, hue})
  def change(d, {:brightness, value}) when value in 0..255, do: {:ok, %{d | brightness: value}}

  def change(d, {:speed, id, speed}) when id in 1..6 and speed in 0..255,
    do:
      if(line_widget(id) in d.widgets,
        do: {:ok, %{d | speeds: Map.put(d.speeds, id, speed)}},
        else: :wrong_mode
      )

  def change(d, {:line, id, text})
      when id in 1..6 and is_binary(text) and byte_size(text) <= 32767 do
    cond do
      line_widget(id) not in d.widgets ->
        :wrong_mode

      String.valid?(text) and not String.contains?(text, <<0>>) ->
        {:ok, %{d | lines: Map.put(d.lines, id, text)}}

      true ->
        :invalid
    end
  end

  def change(d, {:gif, "gifM", ""}), do: change(d, {:gif, "gifM", "/gifs/math/knot.gif"})

  def change(d, {:gif, preset, file})
      when is_map_key(@folders, preset) and is_binary(file) and byte_size(file) <= 240 do
    cond do
      "sd" not in d.widgets ->
        :wrong_mode

      file == "" or valid_file?(file, @folders[preset]) ->
        {:ok, %{d | gif: %{preset: preset, file: file, playing: true}}}

      true ->
        :invalid
    end
  end

  def change(d, {:playing, false}), do: {:ok, %{d | gif: %{d.gif | playing: false}}}

  def change(%{gif: %{preset: "gifM"}} = d, {:playing, true}),
    do: {:ok, %{d | gif: %{d.gif | playing: true}}}

  def change(d, {:playing, true}), do: {:ok, %{d | gif: %{d.gif | playing: true, file: ""}}}

  def change(d, {:macro, name}) when name in ["clear", "clearText"] do
    gif = if name == "clear", do: %{d.gif | playing: false}, else: d.gif
    {:ok, %{d | lines: Map.drop(d.lines, Enum.to_list(1..5)), gif: gif}}
  end

  def change(d, {:macro, name}) when name in ["caw", "dopamine"] do
    lines = Enum.with_index(macro_lines(name), 1) |> Map.new(fn {text, i} -> {i, text} end)
    speeds = Map.new(1..5, &{&1, :rand.uniform(99)})
    {:ok, %{d | lines: Map.merge(d.lines, lines), speeds: Map.merge(d.speeds, speeds)}}
  end

  def change(_, _), do: :invalid

  defp valid_file?(file, folder) do
    case String.split(file, "/") do
      ["", "gifs", ^folder, name] ->
        String.valid?(name) and String.length(name) > 4 and
          String.ends_with?(String.downcase(name), ".gif") and
          not String.starts_with?(name, ".") and not String.contains?(name, ["\\", <<0>>]) and
          not String.match?(name, ~r/[[:cntrl:]]/)

      _ ->
        false
    end
  end

  defp macro_lines("caw"),
    do: [
      "CAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAW",
      "CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW",
      "CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW CAW",
      "CAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAWCAW",
      "CAW"
    ]

  defp macro_lines("dopamine"),
    do: [
      "DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE ",
      "DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE",
      "DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE",
      "DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE",
      "DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE DOPAMINE"
    ]
end
