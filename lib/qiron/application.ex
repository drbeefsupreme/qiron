defmodule Qiron.Application do
  use Application

  def start(_, _) do
    children =
      if Application.fetch_env!(:qiron, :server) do
        [
          Supervisor.child_spec(
            {Qiron.Market,
             path: System.get_env("SHOW_FILE", "data/show.etf"), name: Qiron.Market},
            shutdown: 30_000
          ),
          Qiron.Panel,
          {Bandit,
           plug: Qiron.Web,
           port: String.to_integer(System.get_env("PORT", "4000")),
           ip: {0, 0, 0, 0}}
        ]
      else
        []
      end

    Supervisor.start_link(children, strategy: :one_for_one)
  end
end
