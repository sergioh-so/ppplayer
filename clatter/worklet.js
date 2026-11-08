/*
 * LXR drum engine worklet for PPPlayer.
 *
 * Copyright (C) 2026 Sergio Caruso (PPPlayer). SPDX-License-Identifier: GPL-3.0-only
 *
 * The engine contract and the Catmull-Rom resampler follow CLATTER's src/audio/{lxr/lxr,
 * worklet,resample}.ts, Copyright (C) 2026 The CLATTER contributors (GPL-3.0-only).
 * The synthesis itself is lxr.wasm: the LXR-02 firmware's sound engine, Copyright (C)
 * 2012-2026 Erica Synths (GPL-3.0-only with additional terms), compiled by CLATTER.
 * This is a modified version, not an Erica Synths product. See NOTICE.md.
 *
 * One output per LXR voice (6 x stereo) so every voice can be routed on its own.
 *
 * Timing: hits carry an AudioContext time. The queue is kept in that time, and the engine's
 * clock is re-locked to the context clock on every render quantum (t0 below), so a start-up
 * hiccup or a glitch can never leave the drums permanently early or late.
 *
 * This file is embedded into ppplayer.html by tools/inline-clatter.py (together with
 * lxr.wasm). Edit it here, then run the tool.
 */
const ENGINE_RATE = 44100;   // the engine always runs at its native rate; we resample to the context rate
const BLOCK = 64;            // frames per engine block (the firmware's block)
const VOICES = 6;            // drum 1-3, snare, cymbal, hihat (open and closed hat share the last)
const CH = VOICES * 2;

class LxrProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super(options);
    const { wasm, seed } = options.processorOptions;
    this.x = null;
    this.pending = [];
    this.queue = [];                 // timed hits/actions, sorted by context time
    this.t0 = 0;                     // context time at which engine frame 0 would be output (re-locked every quantum)
    this.frame = 0;                  // engine frames rendered so far
    this.at = BLOCK;                 // next unread frame inside the rendered block
    this.peaks = new Float32Array(VOICES);
    this.quanta = 0;
    this.ratio = ENGINE_RATE / sampleRate;
    this.resample = Math.abs(this.ratio - 1) > 1e-9;
    this.pos = 0;
    this.hist = new Float32Array(CH * 4);      // last 4 engine frames per channel: x[-1], x0, x1, x2
    this.port.onmessage = (e) => (this.x ? this.handle(e.data) : this.pending.push(e.data));
    WebAssembly.compile(wasm)
      .then((mod) => {
        const x = new WebAssembly.Instance(mod, {}).exports;
        x.clatter_init((seed >>> 0) || 1);
        this.x = x;
        this.out = new Float32Array(x.memory.buffer, x.clatter_voice_out(), CH * BLOCK);   // [voice][channel][frame]
        for (const m of this.pending) this.handle(m);
        this.pending = [];
        this.port.postMessage({ type: 'ready', rate: sampleRate, resampling: this.resample, params: x.clatter_param_count(), block: x.clatter_block_size() });
      })
      .catch((err) => this.port.postMessage({ type: 'error', message: String(err) }));
  }

  enqueue(item) {
    let i = this.queue.length;       // sorted by time, stable for equal times
    while (i > 0 && this.queue[i - 1].time > item.time) i--;
    this.queue.splice(i, 0, item);
  }

  handle(m) {
    const x = this.x;
    switch (m.type) {
      case 'hits':
        for (const h of m.hits) this.enqueue({ kind: 'hit', time: h.time, trig: h.trig | 0, vel: h.vel, note: h.note, locks: h.locks });
        break;
      case 'params':   // [[param, value], ...], now or at a context time
        if (m.time === undefined) for (const [p, v] of m.values) x.clatter_set_param(p, v);
        else this.enqueue({ kind: 'params', time: m.time, values: m.values });
        break;
      case 'modTarget': x.clatter_set_mod_target(m.kind | 0, m.voice | 0, m.param | 0); break;   // a voice's LFO (kind 0) / velocity (kind 1) target
      case 'cancel': this.queue = this.queue.filter((q) => q.time < m.time); break;
      case 'bpm': x.clatter_set_bpm(Math.round(m.bpm)); break;
      case 'initKit': x.clatter_load_init_kit(); break;
      case 'reseed': x.clatter_seed((m.seed >>> 0) || 1); break;
    }
  }

  /** Apply everything due before `endTime` (a hit in the past plays at once). */
  applyDue(endTime) {
    const x = this.x;
    while (this.queue.length && this.queue[0].time < endTime) {
      const q = this.queue.shift();
      if (q.kind === 'hit') {
        const trig = Math.max(0, Math.min(6, q.trig));
        const vel = Math.max(1, Math.min(127, Math.round(q.vel ?? 100)));
        const note = Math.max(0, Math.min(127, Math.round(q.note ?? 60)));
        const L = q.locks;
        if (L && L.length >= 2) x.clatter_trigger_locked(trig, vel, note, L[0] | 0, L[1] | 0, L[2] | 0, L[3] | 0);
        else x.clatter_trigger(trig, vel, note);
      } else {
        for (const [p, v] of q.values) x.clatter_set_param(p, v);
      }
    }
  }

  renderBlock() {
    this.applyDue(this.t0 + (this.frame + BLOCK) / ENGINE_RATE);
    this.x.clatter_render_block();
    this.frame += BLOCK;
    this.at = 0;
  }

  /** Move to the next engine frame, shifting it into each channel's 4-frame history. */
  advance() {
    if (this.at >= BLOCK) this.renderBlock();
    const h = this.hist, o = this.out, at = this.at++;
    for (let k = 0; k < CH; k++) {
      const b = k * 4;
      h[b] = h[b + 1]; h[b + 1] = h[b + 2]; h[b + 2] = h[b + 3]; h[b + 3] = o[k * BLOCK + at];
    }
  }

  process(_inputs, outputs) {
    if (!this.x) return true;
    const first = outputs[0] && outputs[0][0];
    if (!first) return true;
    // Lock engine time to the context clock: engine frame f is output at t0 + f / ENGINE_RATE.
    this.t0 = currentTime - (this.frame - (BLOCK - this.at)) / ENGINE_RATE;
    const n = first.length;
    const peaks = this.peaks;
    const o = this.out, h = this.hist;
    for (let i = 0; i < n; i++) {
      if (this.resample) {
        while (this.pos >= 1) { this.advance(); this.pos -= 1; }
        const t = this.pos;
        for (let k = 0; k < CH; k++) {
          const dst = outputs[k >> 1] && outputs[k >> 1][k & 1];
          if (!dst) continue;
          const b = k * 4, y0 = h[b], y1 = h[b + 1], y2 = h[b + 2], y3 = h[b + 3];
          const v = y1 + 0.5 * t * (y2 - y0 + t * (2 * y0 - 5 * y1 + 4 * y2 - y3 + t * (3 * (y1 - y2) + y3 - y0)));
          dst[i] = v;
          const a = v < 0 ? -v : v;
          if (a > peaks[k >> 1]) peaks[k >> 1] = a;
        }
        this.pos += this.ratio;
      } else {
        if (this.at >= BLOCK) this.renderBlock();
        const at = this.at++;
        for (let k = 0; k < CH; k++) {
          const dst = outputs[k >> 1] && outputs[k >> 1][k & 1];
          const v = o[k * BLOCK + at];
          if (dst) dst[i] = v;
          const a = v < 0 ? -v : v;
          if (a > peaks[k >> 1]) peaks[k >> 1] = a;
        }
      }
    }
    if (++this.quanta % 8 === 0) {
      this.port.postMessage({ type: 'meters', voices: peaks.slice(), time: currentTime });
      peaks.fill(0);
    }
    return true;
  }
}

registerProcessor('lxr-engine', LxrProcessor);
