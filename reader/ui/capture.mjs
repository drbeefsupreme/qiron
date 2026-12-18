// Capture at the device's rate (often 44.1 or 48 kHz). Reduce to mono
// 16 kHz by integrating each source sample over its share of the output
// interval. Keep fractional samples between AudioWorklet render blocks.
class Capture extends AudioWorkletProcessor {
  offset = 0;
  chunk = new Int16Array(2048);
  count = 0;
  sum = 0;
  process(inputs) {
    const input = inputs[0][0];
    if (!input) return true;
    for (const sample of input) {
      let left = 16000;
      while (left > 0) {
        const share = Math.min(left, sampleRate - this.count);
        this.count += share;
        this.sum += sample * share;
        left -= share;
        if (this.count < sampleRate) continue;
        const value = this.sum / this.count;
        this.sum = this.count = 0;
        this.chunk[this.offset++] = Math.round(Math.min(1, Math.max(-1, value)) * 32767);
        if (this.offset === this.chunk.length) {
          this.port.postMessage(this.chunk, [this.chunk.buffer]);
          this.chunk = new Int16Array(2048);
          this.offset = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor("chiron-capture", Capture);
