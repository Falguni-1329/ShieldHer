// audio-capture-processor.js
// Runs on the dedicated audio rendering thread (NOT main thread, NOT a Web Worker).
// Its only job: grab raw mic samples and post them out in small chunks.
// Registered via audioContext.audioWorklet.addModule('audio-capture-processor.js')

class AudioCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    // 128 samples is the fixed browser render quantum - we just forward each block
  }

  process(inputs) {
    const input = inputs[0];
    if (input && input.length > 0 && input[0].length > 0) {
      // input[0] = mono channel Float32Array of 128 samples at the AudioContext's native sample rate
      // Copy it because the underlying buffer gets reused by the audio engine
      const chunk = new Float32Array(input[0]);
      this.port.postMessage(chunk, [chunk.buffer]);
    }
    return true; // keep processor alive
  }
}

registerProcessor('audio-capture-processor', AudioCaptureProcessor);
