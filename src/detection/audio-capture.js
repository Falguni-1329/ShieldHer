// Assumption: AudioContext sampleRate forced to 16 000 Hz; browser resamples
//             from hardware rate automatically.
// Assumption: onFrame callback is async-safe (inference won't overlap because
//             PcmProcessor buffers exactly 3 sec before posting).

const SAMPLE_RATE = 16000;
const WORKLET_URL = "/worklets/pcm-processor.js";

let _audioCtx  = null;
let _source    = null;
let _worklet   = null;
let _stream    = null;

/**
 * startCapture(onFrame: (pcm: Float32Array) => void) → Promise<stop: () => void>
 *
 * Requests mic, sets up AudioContext at 16 kHz, loads the AudioWorklet,
 * and calls onFrame with each non-overlapping 3-sec PCM window.
 */
export async function startCapture(onFrame) {
  _stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      sampleRate: SAMPLE_RATE,
      channelCount: 1,
      echoCancellation: false, // preserve full dynamic range for inference
      noiseSuppression: false,
      autoGainControl: false,
    },
  });

  _audioCtx = new AudioContext({ sampleRate: SAMPLE_RATE });

  // Unlock AudioContext on iOS (requires user-gesture call site).
  if (_audioCtx.state === "suspended") await _audioCtx.resume();

  await _audioCtx.audioWorklet.addModule(WORKLET_URL);

  _source  = _audioCtx.createMediaStreamSource(_stream);
  _worklet = new AudioWorkletNode(_audioCtx, "pcm-processor", {
    numberOfInputs:  1,
    numberOfOutputs: 0,  // no audio output needed
    channelCount:    1,
    processorOptions: {},
  });

  _worklet.port.onmessage = (event) => {
    onFrame(event.data); // Float32Array[48 000]
  };

  _source.connect(_worklet);

  return function stop() {
    _source?.disconnect();
    _worklet?.port.close();
    _audioCtx?.close();
    _stream?.getTracks().forEach((t) => t.stop());
    _source = _worklet = _audioCtx = _stream = null;
  };
}
