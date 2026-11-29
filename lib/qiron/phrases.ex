defmodule Qiron.Phrases do
  @max_text 32_767
  @max_title 80

  def path do
    case System.get_env("QYRON_PHRASES_FILE") do
      file when file not in [nil, ""] ->
        file

      _ ->
        config = System.get_env("XDG_CONFIG_HOME") || Path.join(System.user_home!(), ".config")
        Path.join([config, "qiron", "phrases.json"])
    end
  end

  def bundled, do: Application.app_dir(:qiron, "priv/booth/phrases.json")

  def readable_path(file \\ path()), do: if(File.regular?(file), do: file, else: bundled())

  def add(params, file \\ path())

  def add(%{"text" => text} = params, file) when is_binary(text) do
    title = params |> Map.get("title") |> title(text)

    cond do
      byte_size(text) == 0 or byte_size(text) > @max_text or !String.valid?(text) -> :invalid
      !is_binary(title) or String.length(title) > @max_title -> :invalid
      true -> :global.trans({__MODULE__, self()}, fn -> append(file, title, text) end)
    end
  end

  def add(_, _), do: :invalid

  defp title(nil, text), do: title("", text)

  defp title(title, text) when is_binary(title) do
    case String.trim(title) do
      "" -> text |> String.split() |> Enum.join(" ") |> String.slice(0, 40) |> String.trim()
      trimmed -> trimmed
    end
  end

  defp title(_, _), do: nil

  defp append(file, title, text) do
    phrases = file |> readable_path() |> File.read!() |> JSON.decode!()
    phrases = phrases ++ [%{"title" => title, "text" => text}]
    File.mkdir_p!(Path.dirname(file))
    File.write!(file <> ".tmp", JSON.encode!(phrases), [:sync])
    File.rename!(file <> ".tmp", file)
    phrases
  end
end
