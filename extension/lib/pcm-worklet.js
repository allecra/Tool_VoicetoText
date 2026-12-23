/* Lấy mẫu âm thanh thô để cắt thành từng đoạn gửi đi chuyển thành chữ. */
class PcmTap extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(4096); this.n = 0; }
  process(inputs) {
    const ch = inputs[0];
    if (ch && ch.length) {
      const L = ch[0], R = ch[1];
      for (let i = 0; i < L.length; i++) {
        this.buf[this.n++] = R ? (L[i] + R[i]) * 0.5 : L[i];
        if (this.n === this.buf.length) { this.port.postMessage(this.buf.slice(0)); this.n = 0; }
      }
    }
    return true;
  }
}
registerProcessor('pcm-tap', PcmTap);
