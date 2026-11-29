defmodule Qiron.PhrasesTest do
  use ExUnit.Case, async: false
  @moduletag :tmp_dir
  import Plug.Test
  import Plug.Conn

  @auth "Basic " <> Base.encode64("beef:abc")

  setup %{tmp_dir: dir} do
    file = Path.join([dir, "config", "phrases.json"])
    System.put_env("QYRON_PHRASES_FILE", file)
    System.put_env("OPERATOR_PASSWORD", "abc")

    on_exit(fn ->
      System.delete_env("QYRON_PHRASES_FILE")
      System.delete_env("OPERATOR_PASSWORD")
    end)

    %{phrase_file: file}
  end

  defp request(method, body \\ nil) do
    conn(method, "/api/operator/phrases", body && JSON.encode!(body))
    |> put_req_header("authorization", @auth)
    |> put_req_header("content-type", "application/json")
    |> put_req_header("x-qiron", "1")
    |> Qiron.Web.call(Qiron.Web.init([]))
  end

  test "saved phrases seed from the bundled library, persist atomically and serve back", %{
    phrase_file: file
  } do
    bundled = Qiron.Phrases.bundled() |> File.read!() |> JSON.decode!()
    refute File.exists?(file)
    assert request(:get).resp_body |> JSON.decode!() == bundled

    text = "i got my palantir prenatal data feeds and im ready to trade blood futures"
    conn = request(:post, %{"text" => text})
    assert conn.status == 200
    saved = JSON.decode!(conn.resp_body)
    assert length(saved) == length(bundled) + 1

    assert List.last(saved) == %{
             "title" => "i got my palantir prenatal data feeds an",
             "text" => text
           }

    assert File.read!(file) |> JSON.decode!() == saved
    refute File.exists?(file <> ".tmp")

    assert request(:post, %{"title" => "  Cue B ", "text" => "LINE ONE\nLINE TWO"}).status == 200
    after_restart = request(:get).resp_body |> JSON.decode!()
    assert List.last(after_restart) == %{"title" => "Cue B", "text" => "LINE ONE\nLINE TWO"}

    assert request(:post, %{"text" => ""}).status == 422
    assert request(:post, %{"text" => String.duplicate("A", 32_768)}).status == 422
    assert request(:post, %{"title" => String.duplicate("T", 81), "text" => "OK"}).status == 422
    assert request(:post, %{"title" => 5, "text" => "OK"}).status == 422

    assert request(:post, %{"title" => "Max", "text" => String.duplicate("A", 32_767)}).status ==
             200

    assert length(JSON.decode!(File.read!(file))) == length(bundled) + 3

    unauthorized =
      conn(:post, "/api/operator/phrases", JSON.encode!(%{"text" => "X"}))
      |> put_req_header("content-type", "application/json")
      |> put_req_header("x-qiron", "1")
      |> Qiron.Web.call(Qiron.Web.init([]))

    assert unauthorized.status == 401
  end
end
