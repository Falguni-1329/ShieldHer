// audioCapture.js
// Handles mic access, resampling to the 16kHz the model was trained on,
// and slices a rolling buffer into 2-second windows every 1 second (50% overlap).

const TARGET_SR = 16000;
const WINDOW_SEC = 2.0;
const HOP_SEC = 1.0; // how often we emit a new window for inference
const WINDOW_SAMPLES = TARGET_SR * WINDOW_SEC; // 32000
const HOP_SAMPLES = TARGET_SR * HOP_SEC; // 16000

export class AudioCapture {
  constructor(onWindowReady) {
    this.onWindowReady = onWindowReady; // callback(Float32Array of 32000 samples @16kHz)
    this.audioContext = null;
    this.ringBuffer = new Float32Array(0);
    this.nativeSampleRate = 48000; // will be corrected once context is created
  }

  async start() {
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false, // we want raw signal, not voice-call-optimized audio
          noiseSuppression: false, // built-in noise suppression can eat scream transients
          autoGainControl: false,
        },
      });
      const track = stream.getAudioTracks()[0];
      const settings = track ? track.getSettings() : {};
      console.log(`[DEBUG 2] getUserMedia() succeeded! Audio track sampleRate: ${settings.sampleRate || 48000}`);
    } catch (err) {
      console.error('[DEBUG 2 ERROR] getUserMedia() failed/rejected:', err);
      throw err;
    }

    this.audioContext = new AudioContext(); // native rate, usually 48000 or 44100
    this.nativeSampleRate = this.audioContext.sampleRate;

    if (this.audioContext.state === 'suspended') {
      try {
        await this.audioContext.resume();
      } catch (err) {
        console.warn('[AudioCapture] AudioContext resume failed:', err);
      }
    }

    try {
      await this.audioContext.audioWorklet.addModule('/audio-capture-processor.js');
    } catch (err) {
      await this.audioContext.audioWorklet.addModule('audio-capture-processor.js');
    }

    const source = this.audioContext.createMediaStreamSource(stream);
    const workletNode = new AudioWorkletNode(this.audioContext, 'audio-capture-processor');

    workletNode.port.onmessage = (event) => {
      this._handleRawChunk(event.data); // Float32Array at native sample rate
    };

    source.connect(workletNode);
    // NOTE: we deliberately do NOT connect workletNode to audioContext.destination
    // — we don't want to play the mic audio back out through speakers.

    this._stream = stream;
    this._workletNode = workletNode;
  }

  stop() {
    if (this._stream) {
      this._stream.getTracks().forEach((t) => t.stop());
    }
    if (this.audioContext) {
      this.audioContext.close();
    }
  }

  _handleRawChunk(chunk) {
    // Compute real-time RMS volume level (0.0 quiet to 1.0 loud)
    let sumSq = 0;
    for (let i = 0; i < chunk.length; i++) {
      sumSq += chunk[i] * chunk[i];
    }
    const rms = Math.sqrt(sumSq / Math.max(1, chunk.length));
    this.lastRms = rms;

    console.log(`[DEBUG 2] chunk captured, length: ${chunk.length} samples, RMS: ${rms.toFixed(4)}`);

    if (typeof this.onVolume === 'function') {
      this.onVolume(rms);
    }

    // 1. Resample this chunk from native rate (e.g. 48000) down to 16000
    const resampled = this._resample(chunk, this.nativeSampleRate, TARGET_SR);

    // 2. Append to ring buffer
    const combined = new Float32Array(this.ringBuffer.length + resampled.length);
    combined.set(this.ringBuffer, 0);
    combined.set(resampled, this.ringBuffer.length);
    this.ringBuffer = combined;

    // 3. Emit a window every HOP_SAMPLES once we have enough history (32000 samples = 2.0s @ 16kHz)
    while (this.ringBuffer.length >= WINDOW_SAMPLES) {
      const audioWindow = this.ringBuffer.slice(0, WINDOW_SAMPLES);
      console.log(`[DEBUG 2.5] Rolling audio buffer FULL! Final buffered audio length: ${audioWindow.length} samples (@16kHz)`);
      if (typeof this.onWindowReady === 'function') {
        this.onWindowReady(audioWindow, this.lastRms || 0);
      }
      // slide forward by HOP_SAMPLES (16000 samples overlap)
      this.ringBuffer = this.ringBuffer.slice(HOP_SAMPLES);
    }
  }

  // Simple linear-interpolation resampler.
  // Good enough for a classifier operating on mel-spectrogram energy patterns;
  // NOT hi-fi audio quality, which we don't need here.
  _resample(input, fromRate, toRate) {
    if (fromRate === toRate) return input;
    const ratio = fromRate / toRate;
    const outLength = Math.floor(input.length / ratio);
    const output = new Float32Array(outLength);
    for (let i = 0; i < outLength; i++) {
      const srcIndex = i * ratio;
      const idxLow = Math.floor(srcIndex);
      const idxHigh = Math.min(idxLow + 1, input.length - 1);
      const frac = srcIndex - idxLow;
      output[i] = input[idxLow] * (1 - frac) + input[idxHigh] * frac;
    }
    return output;
  }
}