// Assumption: AudioContext sampleRate = 16 000 Hz (enforced in audio-capture.js).
// Sends complete 3-sec frames (48 000 samples) via port; partial tail discarded.

const SAMPLE_RATE  = 16000;
const WINDOW_SEC   = 2.0;
const FRAME_SIZE   = Math.round(SAMPLE_RATE * WINDOW_SEC); // 32 000 samples

class PcmProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buf = new Float32Array(FRAME_SIZE);
    this._pos = 0;
  }

  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;

    let remaining = channel.length;
    let srcOffset  = 0;

    while (remaining > 0) {
      const space    = FRAME_SIZE - this._pos;
      const toCopy   = Math.min(space, remaining);

      this._buf.set(channel.subarray(srcOffset, srcOffset + toCopy), this._pos);
      this._pos    += toCopy;
      srcOffset    += toCopy;
      remaining    -= toCopy;

      if (this._pos === FRAME_SIZE) {
        // Transfer ownership — zero-copy via SharedArrayBuffer fallback omitted
        // for cross-origin isolation requirement simplicity.
        this.port.postMessage(this._buf.slice());
        this._pos = 0;
      }
    }

    return true; // keep processor alive
  }
}

registerProcessor("pcm-processor", PcmProcessor);
