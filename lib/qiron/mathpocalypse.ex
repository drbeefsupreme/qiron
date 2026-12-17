defmodule Qiron.Mathpocalypse do
  @moduledoc "Shared catalog for the layered and SD editions of each cutaway."
  @external_resource "priv/static/math/catalog.json"
  @catalog @external_resource |> File.read!() |> JSON.decode!()
  @scenes Enum.reject(@catalog, &(&1["group"] == "Overlays"))
  @stacks Map.new(@scenes, fn item ->
            layers = Map.get(item, "layers", [item["key"]])
            {"/gifs/math/" <> item["key"] <> ".gif", Enum.map(layers, &("math-" <> &1))}
          end)

  def widget_ids, do: Map.new(@catalog, &{"math-" <> &1["key"], &1["id"]})
  def preview(file), do: @stacks[file]

  def scenes do
    Enum.flat_map(@scenes, fn %{"key" => key, "name" => name} ->
      file = "/gifs/math/" <> key <> ".gif"
      gif = %{preset: "gifM", playing: true, file: file}

      [
        {"math-" <> key, name, %{widgets: @stacks[file]}},
        {"math-sd-" <> key, name <> " (SD)", %{widgets: ["sd"], gif: gif}}
      ]
    end)
  end
end
