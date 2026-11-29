defmodule Qiron.Snapshot do
  use GenServer

  def start_link(opts), do: GenServer.start_link(__MODULE__, opts)
  def save(writer, state), do: GenServer.cast(writer, {:save, state})
  def flush(writer), do: GenServer.call(writer, :flush, :infinity)

  def write!(path, state) do
    File.mkdir_p!(Path.dirname(path))
    File.write!(path <> ".tmp", :erlang.term_to_binary(state), [:sync])
    File.rename!(path <> ".tmp", path)
  end

  def init(opts) do
    Process.flag(:trap_exit, true)
    {:ok, {Keyword.fetch!(opts, :path), Keyword.get(opts, :write, &write!/2)}}
  end

  def handle_cast({:save, state}, s), do: {:noreply, store(latest(state), s)}
  def handle_call(:flush, _, s), do: {:reply, :ok, store(latest(nil), s)}
  def terminate(_, s), do: store(latest(nil), s)

  defp latest(state) do
    receive do
      {:"$gen_cast", {:save, next}} -> latest(next)
    after
      0 -> state
    end
  end

  defp store(nil, s), do: s

  defp store(state, {path, write} = s) do
    write.(path, state)
    s
  end
end
