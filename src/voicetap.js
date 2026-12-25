// Runs beside the page's own work: takes the microphone, brings it down to 16,000 samples a second and hands on 60 ms at a time.
registerProcessor('voicetap', class extends AudioWorkletProcessor {
  constructor() { super(); this.out = new Float32Array(960); this.n = 0; this.sum = 0; this.k = 0; this.at = 0; this.step = sampleRate / 16000; }
  process(inputs) {
    const c = inputs[0] && inputs[0][0]; if (!c) return true;
    for (const v of c) { this.sum += v; this.k++; if (++this.at >= this.step) { this.at -= this.step; this.out[this.n++] = this.sum / this.k; this.sum = this.k = 0; if (this.n === 960) { this.port.postMessage(this.out); this.n = 0; } } }
    return true;
  }
});
