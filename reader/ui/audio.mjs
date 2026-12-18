export const local = document.documentElement.dataset.local;
const tab = crypto.randomUUID();
export async function request(route, data = {}, keepalive = false) {
  const res = await fetch(route, {
    method: "POST",
    keepalive,
    headers: { "X-Reader": local, "X-Tab": tab },
    body: data instanceof Int16Array ? data : JSON.stringify(data),
  });
  const result = await res.json();
  if (!res.ok) throw Error(result.error || "Reader session expired. Refresh the page.");
  return result;
}

export class Microphone {
  constructor(update, level, fail) {
    this.update = update;
    this.level = level;
    this.fail = fail;
    this.queue = [];
  }

  async start(device, script, slide, desktop) {
    const context = (this.context = new AudioContext());
    await context.resume();
    const stream = (this.stream = await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, deviceId: device ? { exact: device } : undefined },
    }));
    if (this.closed) return this.stop();
    stream.getAudioTracks()[0].onended = () => this.fail(Error("Microphone disconnected."));
    await context.audioWorklet.addModule("capture.mjs");
    if (this.closed) return;
    const node = (this.node = new AudioWorkletNode(context, "chiron-capture"));
    this.opened = true;
    await request("mic/listen", {
      desktop,
      words: script.words,
      slide,
      slides: script.cards.length,
      text: script.text,
    });
    if (this.closed) return;
    node.port.onmessage = ({ data }) => {
      if (this.closed) return;
      this.level(Math.sqrt(data.reduce((sum, v) => sum + v * v, 0) / data.length) / 32768);
      this.queue.push(data);
      if (this.queue.length > 18) this.fail(Error("Audio is falling behind. Restart listening."));
      else if (!this.sending) this.flush();
    };
    context.createMediaStreamSource(stream).connect(node);
    node.connect(context.destination); // Worklet emits silence, never a mic monitor.
  }

  async flush() {
    this.sending = true;
    try {
      while (this.queue.length && !this.closed) {
        const result = await request("mic/pcm", this.queue.shift());
        if (!this.closed) this.update(result);
      }
    } catch (error) {
      if (!this.closed) this.fail(error);
    }
    this.sending = false;
  }

  async stop() {
    this.closed = true;
    this.node?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    if (this.context && this.context.state !== "closed") this.context.close();
    if (this.opened) {
      this.opened = false;
      await request("mic/stop", {}, true);
    }
  }
}
