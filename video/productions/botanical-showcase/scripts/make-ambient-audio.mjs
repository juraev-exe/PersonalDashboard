// Synthesize a warm, calm botanical ambient soundtrack (48kHz stereo WAV)
import fs from 'node:fs';
import path from 'node:path';

const outPath = process.argv[2] || 'assets/ambient-warm-pad.wav';
fs.mkdirSync(path.dirname(outPath), { recursive: true });

const sampleRate = 48000;
const durationSec = 24;
const totalSamples = sampleRate * durationSec;
const numChannels = 2;

// Warm Fmaj7 -> Dm9 -> Bbmaj7 -> C6 chord progression (6s per bar)
const chords = [
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [146.83, 220.0, 261.63, 329.63], // Dm9
  [116.54, 174.61, 220.0, 293.66], // Bbmaj7
  [130.81, 196.0, 261.63, 329.63], // C6
];

// Gentle wooden chime accents synced to editorial beats
const chimes = [
  { t: 0.4, freq: 523.25 },
  { t: 2.5, freq: 659.25 },
  { t: 6.2, freq: 587.33 },
  { t: 10.5, freq: 698.46 },
  { t: 14.8, freq: 523.25 },
  { t: 19.0, freq: 659.25 },
];

const dataSize = totalSamples * numChannels * 2;
const buffer = Buffer.alloc(44 + dataSize);

// WAV header
buffer.write('RIFF', 0);
buffer.writeUInt32LE(36 + dataSize, 4);
buffer.write('WAVE', 8);
buffer.write('fmt ', 12);
buffer.writeUInt32LE(16, 16);
buffer.writeUInt16LE(1, 20); // PCM
buffer.writeUInt16LE(numChannels, 22);
buffer.writeUInt32LE(sampleRate, 24);
buffer.writeUInt32LE(sampleRate * numChannels * 2, 28);
buffer.writeUInt16LE(numChannels * 2, 32);
buffer.writeUInt16LE(16, 34);
buffer.write('data', 36);
buffer.writeUInt32LE(dataSize, 40);

for (let i = 0; i < totalSamples; i++) {
  const t = i / sampleRate;
  const chordIdx = Math.min(chords.length - 1, Math.floor(t / 6));
  const localT = t - chordIdx * 6;
  const chord = chords[chordIdx];

  // Smooth crossfade envelope per 6s bar
  const barEnv =
    Math.min(1, localT / 0.8) * Math.min(1, (6 - localT) / 0.8);
  const masterEnv =
    Math.min(1, t / 1.0) * Math.min(1, (durationSec - t) / 1.5);

  let sampleL = 0;
  let sampleR = 0;

  chord.forEach((freq, idx) => {
    const detune = (idx % 2 === 0 ? 1 : -1) * 0.0025;
    const w1 = Math.sin(2 * Math.PI * freq * (1 + detune) * t);
    const w2 = Math.sin(2 * Math.PI * freq * 2 * t) * 0.15;
    const tone = (w1 + w2) * 0.11 * barEnv;
    const pan = 0.35 + (idx / (chord.length - 1)) * 0.3;
    sampleL += tone * (1 - pan * 0.35);
    sampleR += tone * (0.65 + pan * 0.35);
  });

  for (const chime of chimes) {
    const dt = t - chime.t;
    if (dt >= 0 && dt < 2.2) {
      const env = Math.exp(-dt * 3.4) * Math.min(1, dt / 0.015);
      const bell =
        Math.sin(2 * Math.PI * chime.freq * dt) * 0.14 +
        Math.sin(2 * Math.PI * chime.freq * 2 * dt) * 0.03;
      sampleL += bell * env * 0.85;
      sampleR += bell * env * 1.0;
    }
  }

  const clamp = (v) => Math.max(-1, Math.min(1, v * masterEnv));
  buffer.writeInt16LE(Math.round(clamp(sampleL) * 32767), 44 + i * 4);
  buffer.writeInt16LE(Math.round(clamp(sampleR) * 32767), 44 + i * 4 + 2);
}

fs.writeFileSync(outPath, buffer);
console.log(`Generated ${outPath} (${durationSec}s, 48kHz stereo)`);
