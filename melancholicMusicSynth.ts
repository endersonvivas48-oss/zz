/**
 * Síntesis procedural en memoria de música de fondo melancólica original.
 * Genera AudioBuffers estéreo de piano suave (felt piano), violonchelo expresivo,
 * pad armónico cálido y reverberación circular para bucles sin cortes.
 */

export type ProceduralMelancholicTrackId =
  | 'melancholic_nocturne'
  | 'melancholic_lament_arena'
  | 'melancholic_abyss_requiem';

const PROCEDURAL_PREFIX = 'procedural://';

export function isProceduralMusicUrl(url: string): boolean {
  return typeof url === 'string' && url.startsWith(PROCEDURAL_PREFIX);
}

export function extractProceduralTrackId(url: string): ProceduralMelancholicTrackId {
  const raw = url.slice(PROCEDURAL_PREFIX.length);
  if (raw === 'melancholic_lament_arena' || raw === 'melancholic_abyss_requiem') {
    return raw;
  }
  return 'melancholic_nocturne';
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function addFeltPianoNote(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  totalSamples: number,
  startSec: number,
  midi: number,
  durSec: number,
  amp: number,
  pan = 0
): void {
  const freq = midiToFreq(midi);
  const startIdx = Math.floor(startSec * sampleRate);
  const noteSamples = Math.max(1, Math.floor(durSec * sampleRate));
  const attackSamples = Math.max(1, Math.floor(0.018 * sampleRate));
  const releaseSamples = Math.max(1, Math.floor(0.09 * sampleRate));

  const panAngle = ((Math.max(-1, Math.min(1, pan)) + 1) * Math.PI) / 4;
  const gainL = amp * Math.cos(panAngle);
  const gainR = amp * Math.sin(panAngle);

  const w = 2 * Math.PI * freq;
  const wDetune = 2 * Math.PI * (freq + 0.35);
  const decayRate = 1.65 + (midi - 48) * 0.045;

  for (let i = 0; i < noteSamples; i++) {
    const t = i / sampleRate;
    const attackEnv = i < attackSamples ? i / attackSamples : 1;
    const releaseEnv =
      i > noteSamples - releaseSamples ? (noteSamples - i) / releaseSamples : 1;
    const decayEnv = Math.exp(-t * Math.max(0.9, decayRate));
    const env = attackEnv * releaseEnv * decayEnv;

    const sample =
      (Math.sin(w * t) * 0.72 +
        Math.sin(wDetune * t) * 0.08 +
        Math.sin(2 * w * t) * 0.24 * Math.exp(-t * 2.5) +
        Math.sin(3 * w * t) * 0.07 * Math.exp(-t * 4.8) +
        Math.sin(4 * w * t) * 0.02 * Math.exp(-t * 7.5)) *
      env;

    const idx = (startIdx + i) % totalSamples;
    left[idx] += sample * gainL;
    right[idx] += sample * gainR;
  }
}

function addCelloNote(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  totalSamples: number,
  startSec: number,
  midi: number,
  durSec: number,
  amp: number,
  pan = -0.15
): void {
  const baseFreq = midiToFreq(midi);
  const startIdx = Math.floor(startSec * sampleRate);
  const noteSamples = Math.max(1, Math.floor(durSec * sampleRate));
  const attackSamples = Math.max(1, Math.floor(Math.min(0.42, durSec * 0.32) * sampleRate));
  const releaseSamples = Math.max(1, Math.floor(Math.min(0.48, durSec * 0.35) * sampleRate));

  const panAngle = ((Math.max(-1, Math.min(1, pan)) + 1) * Math.PI) / 4;
  const gainL = amp * Math.cos(panAngle);
  const gainR = amp * Math.sin(panAngle);

  let phase = 0;
  for (let i = 0; i < noteSamples; i++) {
    const t = i / sampleRate;
    const attackRatio = i < attackSamples ? i / attackSamples : 1;
    const attackEnv = 0.5 - 0.5 * Math.cos(Math.PI * attackRatio);
    const releaseRatio =
      i > noteSamples - releaseSamples ? (noteSamples - i) / releaseSamples : 1;
    const releaseEnv = 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, releaseRatio));
    const env = attackEnv * releaseEnv;

    const vibratoRamp = Math.min(1, Math.max(0, (t - 0.28) / 0.45));
    const instFreq = baseFreq * (1 + 0.0042 * vibratoRamp * Math.sin(2 * Math.PI * 4.9 * t));
    phase += (2 * Math.PI * instFreq) / sampleRate;

    const sample =
      (Math.sin(phase) * 0.65 +
        Math.sin(2 * phase) * 0.28 +
        Math.sin(3 * phase) * 0.11 +
        Math.sin(4 * phase) * 0.03) *
      env;

    const idx = (startIdx + i) % totalSamples;
    left[idx] += sample * gainL;
    right[idx] += sample * gainR;
  }
}

function addWarmPadNote(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  totalSamples: number,
  startSec: number,
  midi: number,
  durSec: number,
  amp: number,
  pan = 0
): void {
  const freq = midiToFreq(midi);
  const startIdx = Math.floor(startSec * sampleRate);
  const noteSamples = Math.max(1, Math.floor(durSec * sampleRate));
  const attackSamples = Math.max(1, Math.floor(Math.min(0.85, durSec * 0.35) * sampleRate));
  const releaseSamples = Math.max(1, Math.floor(Math.min(0.95, durSec * 0.38) * sampleRate));

  const panAngle = ((Math.max(-1, Math.min(1, pan)) + 1) * Math.PI) / 4;
  const gainL = amp * Math.cos(panAngle);
  const gainR = amp * Math.sin(panAngle);

  const w1 = 2 * Math.PI * freq;
  const w2 = 2 * Math.PI * (freq * 1.0022);

  for (let i = 0; i < noteSamples; i++) {
    const t = i / sampleRate;
    const a = i < attackSamples ? i / attackSamples : 1;
    const r = i > noteSamples - releaseSamples ? (noteSamples - i) / releaseSamples : 1;
    const env = Math.sin((a * Math.PI) / 2) * Math.sin((Math.max(0, r) * Math.PI) / 2);

    const sample =
      (Math.sin(w1 * t) * 0.55 + Math.sin(w2 * t) * 0.32 + Math.sin(2 * w1 * t) * 0.12) * env;

    const idx = (startIdx + i) % totalSamples;
    left[idx] += sample * gainL;
    right[idx] += sample * gainR;
  }
}

function addMutedPulse(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  totalSamples: number,
  startSec: number,
  amp: number
): void {
  const startIdx = Math.floor(startSec * sampleRate);
  const pulseSamples = Math.max(1, Math.floor(0.42 * sampleRate));
  const attackSamples = Math.max(1, Math.floor(0.014 * sampleRate));
  let phase = 0;

  for (let i = 0; i < pulseSamples; i++) {
    const t = i / sampleRate;
    const attack = i < attackSamples ? i / attackSamples : 1;
    const env = attack * Math.exp(-t * 8.5);
    const freq = 46 + 34 * Math.exp(-t * 16);
    phase += (2 * Math.PI * freq) / sampleRate;
    const sample = Math.sin(phase) * env * amp;

    const idx = (startIdx + i) % totalSamples;
    left[idx] += sample;
    right[idx] += sample;
  }
}

function applyCircularStereoReverb(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  wetMix: number
): void {
  const totalSamples = left.length;
  const wetL = new Float32Array(totalSamples);
  const wetR = new Float32Array(totalSamples);

  const tapsL = [
    { delay: Math.floor(0.167 * sampleRate), gain: 0.34 },
    { delay: Math.floor(0.283 * sampleRate), gain: 0.25 },
    { delay: Math.floor(0.419 * sampleRate), gain: 0.18 },
    { delay: Math.floor(0.613 * sampleRate), gain: 0.11 },
  ];
  const tapsR = [
    { delay: Math.floor(0.193 * sampleRate), gain: 0.34 },
    { delay: Math.floor(0.311 * sampleRate), gain: 0.25 },
    { delay: Math.floor(0.467 * sampleRate), gain: 0.18 },
    { delay: Math.floor(0.661 * sampleRate), gain: 0.11 },
  ];

  // Primer paso: mezcla cruzada suave izquierda-derecha para sensación de sala amplia
  for (let i = 0; i < totalSamples; i++) {
    let accL = 0;
    let accR = 0;
    for (let t = 0; t < tapsL.length; t++) {
      const idxL = (i - tapsL[t].delay + totalSamples) % totalSamples;
      const idxR = (i - tapsR[t].delay + totalSamples) % totalSamples;
      accL += (left[idxL] * 0.7 + right[idxR] * 0.3) * tapsL[t].gain;
      accR += (right[idxR] * 0.7 + left[idxL] * 0.3) * tapsR[t].gain;
    }
    wetL[i] = accL;
    wetR[i] = accR;
  }

  // Filtro paso bajo cálido circular (2 pasadas) para suavizar agudos en la cola
  const alpha = 0.24;
  let lpL = wetL[totalSamples - 1] || 0;
  let lpR = wetR[totalSamples - 1] || 0;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < totalSamples; i++) {
      lpL += alpha * (wetL[i] - lpL);
      lpR += alpha * (wetR[i] - lpR);
      wetL[i] = lpL;
      wetR[i] = lpR;
    }
  }

  const dryMix = 1 - wetMix * 0.3;
  for (let i = 0; i < totalSamples; i++) {
    left[i] = left[i] * dryMix + wetL[i] * wetMix;
    right[i] = right[i] * dryMix + wetR[i] * wetMix;
  }
}

function normalizeStereoBuffer(left: Float32Array, right: Float32Array, targetPeak = 0.78): void {
  let peak = 0;
  for (let i = 0; i < left.length; i++) {
    const absL = Math.abs(left[i]);
    const absR = Math.abs(right[i]);
    if (absL > peak) peak = absL;
    if (absR > peak) peak = absR;
  }
  if (peak <= 0.0001) return;
  const scale = targetPeak / peak;
  for (let i = 0; i < left.length; i++) {
    left[i] *= scale;
    right[i] *= scale;
  }
}

function renderMelancholicNocturne(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  totalSamples: number,
  beatSec: number
): void {
  // Progresión en La menor melancólico (Am9 -> Fmaj7 -> Dm9 -> E7sus4/E7 -> Am9 -> Fmaj7 -> G6 -> Em7)
  const bars: Array<{
    bass: number;
    arp: number[];
    pad: number[];
  }> = [
    { bass: 45, arp: [52, 59, 60, 64, 60, 59, 64, 60], pad: [57, 64] }, // Am9
    { bass: 41, arp: [48, 57, 60, 64, 60, 57, 60, 57], pad: [53, 60] }, // Fmaj7
    { bass: 38, arp: [45, 52, 53, 57, 60, 57, 53, 52], pad: [50, 57] }, // Dm9
    { bass: 40, arp: [47, 52, 57, 59, 56, 59, 64, 59], pad: [52, 59] }, // E7sus4 -> E7
    { bass: 45, arp: [52, 59, 60, 64, 67, 64, 60, 59], pad: [57, 64] }, // Am9
    { bass: 41, arp: [48, 53, 57, 60, 64, 60, 57, 53], pad: [53, 60] }, // Fmaj7
    { bass: 43, arp: [50, 55, 59, 64, 62, 59, 55, 50], pad: [55, 62] }, // G6
    { bass: 40, arp: [47, 55, 59, 62, 59, 55, 52, 47], pad: [52, 59] }, // Em7
  ];

  bars.forEach((bar, bIdx) => {
    const barStart = bIdx * 4 * beatSec;

    // Pad cálido de fondo
    bar.pad.forEach((m, pIdx) => {
      addWarmPadNote(
        left,
        right,
        sampleRate,
        totalSamples,
        barStart,
        m,
        beatSec * 4.15,
        0.11,
        pIdx === 0 ? -0.25 : 0.25
      );
    });

    // Bajo suave en piano
    addFeltPianoNote(
      left,
      right,
      sampleRate,
      totalSamples,
      barStart,
      bar.bass,
      beatSec * 3.8,
      0.24,
      -0.12
    );

    // Arpegio roto expresivo en corcheas
    bar.arp.forEach((midi, step) => {
      const stepTime = barStart + step * (beatSec * 0.5);
      const velocity = step % 2 === 0 ? 0.165 : 0.125;
      const pan = ((midi - 56) / 18) * 0.45;
      addFeltPianoNote(
        left,
        right,
        sampleRate,
        totalSamples,
        stepTime,
        midi,
        beatSec * 2.1,
        velocity,
        pan
      );
    });
  });

  // Melodía principal nostálgica en piano suave (notas expresivas en octava alta)
  const melody: Array<[number, number, number, number]> = [
    // [beatStart, midi, durBeats, amp]
    [0.0, 76, 1.8, 0.22], // E5
    [2.0, 72, 1.0, 0.19], // C5
    [3.0, 71, 1.4, 0.19], // B4
    [4.0, 69, 3.2, 0.22], // A4
    [8.0, 77, 1.6, 0.21], // F5
    [10.0, 76, 1.2, 0.19], // E5
    [11.0, 72, 1.4, 0.18], // C5
    [12.0, 71, 2.2, 0.20], // B4
    [14.5, 68, 1.8, 0.17], // G#4

    [16.0, 76, 1.5, 0.22], // E5
    [17.5, 79, 1.5, 0.21], // G5
    [19.0, 76, 1.4, 0.19], // E5
    [20.0, 77, 2.0, 0.22], // F5
    [22.0, 76, 1.2, 0.19], // E5
    [23.0, 72, 1.4, 0.18], // C5
    [24.0, 74, 2.2, 0.21], // D5
    [26.5, 72, 1.5, 0.18], // C5
    [28.0, 71, 3.5, 0.21], // B4
  ];

  melody.forEach(([beat, midi, durBeats, amp]) => {
    addFeltPianoNote(
      left,
      right,
      sampleRate,
      totalSamples,
      beat * beatSec,
      midi,
      durBeats * beatSec,
      amp,
      0.16
    );
  });

  // Contramelodía melancólica de violonchelo en la segunda mitad del ciclo
  const celloLines: Array<[number, number, number, number]> = [
    [8.0, 57, 3.8, 0.15], // A3
    [12.0, 59, 2.2, 0.14], // B3
    [14.25, 56, 1.8, 0.14], // G#3
    [16.0, 60, 3.6, 0.17], // C4
    [20.0, 57, 3.6, 0.16], // A3
    [24.0, 59, 3.5, 0.16], // B3
    [28.0, 55, 2.2, 0.15], // G3
    [30.25, 52, 1.9, 0.13], // E3
  ];

  celloLines.forEach(([beat, midi, durBeats, amp]) => {
    addCelloNote(
      left,
      right,
      sampleRate,
      totalSamples,
      beat * beatSec,
      midi,
      durBeats * beatSec,
      amp,
      -0.22
    );
  });
}

function renderMelancholicArenaLament(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  totalSamples: number,
  beatSec: number
): void {
  // Progresión trágica en Re menor (Dm9 -> Bbmaj7 -> Gm9 -> A7sus4 -> Dm9 -> Bbmaj7 -> C6 -> A7)
  const bars: Array<{ bass: number; ostinato: number[]; pad: number[] }> = [
    { bass: 38, ostinato: [50, 57, 60, 57, 53, 57, 60, 57], pad: [50, 57] },
    { bass: 34, ostinato: [46, 53, 58, 53, 50, 53, 58, 53], pad: [46, 57] },
    { bass: 43, ostinato: [50, 55, 58, 55, 53, 55, 58, 55], pad: [50, 58] },
    { bass: 45, ostinato: [52, 57, 62, 57, 61, 57, 52, 57], pad: [52, 57] },
    { bass: 38, ostinato: [50, 57, 60, 57, 62, 57, 60, 57], pad: [50, 57] },
    { bass: 34, ostinato: [46, 53, 58, 53, 60, 53, 58, 53], pad: [46, 57] },
    { bass: 36, ostinato: [48, 55, 60, 55, 57, 55, 60, 55], pad: [48, 57] },
    { bass: 45, ostinato: [52, 55, 61, 55, 57, 55, 52, 49], pad: [52, 55] },
  ];

  bars.forEach((bar, bIdx) => {
    const barStart = bIdx * 4 * beatSec;

    bar.pad.forEach((m, pIdx) => {
      addWarmPadNote(
        left,
        right,
        sampleRate,
        totalSamples,
        barStart,
        m,
        beatSec * 4.1,
        0.1,
        pIdx === 0 ? -0.3 : 0.3
      );
    });

    addFeltPianoNote(
      left,
      right,
      sampleRate,
      totalSamples,
      barStart,
      bar.bass,
      beatSec * 3.7,
      0.24,
      -0.1
    );

    // Pulso grave atenuado en tiempos 1 y 3
    addMutedPulse(left, right, sampleRate, totalSamples, barStart, 0.085);
    addMutedPulse(left, right, sampleRate, totalSamples, barStart + 2 * beatSec, 0.055);

    bar.ostinato.forEach((midi, step) => {
      addFeltPianoNote(
        left,
        right,
        sampleRate,
        totalSamples,
        barStart + step * (beatSec * 0.5),
        midi,
        beatSec * 1.65,
        step % 2 === 0 ? 0.145 : 0.105,
        ((midi - 54) / 16) * 0.4
      );
    });
  });

  // Violonchelo solista cantabile melancólico
  const celloMelody: Array<[number, number, number, number]> = [
    [0.0, 62, 2.0, 0.18], // D4
    [2.0, 65, 1.5, 0.19], // F4
    [3.5, 64, 1.0, 0.16], // E4
    [4.5, 62, 2.5, 0.18], // D4
    [7.0, 58, 1.2, 0.15], // Bb3
    [8.0, 57, 3.6, 0.19], // A3
    [12.0, 55, 2.0, 0.17], // G3
    [14.0, 57, 2.0, 0.17], // A3

    [16.0, 62, 1.8, 0.19], // D4
    [18.0, 69, 1.5, 0.20], // A4
    [19.5, 67, 1.0, 0.17], // G4
    [20.5, 65, 2.5, 0.18], // F4
    [23.0, 64, 1.2, 0.16], // E4
    [24.0, 60, 3.4, 0.18], // C4
    [28.0, 61, 2.2, 0.18], // C#4
    [30.5, 57, 1.6, 0.15], // A3
  ];

  celloMelody.forEach(([beat, midi, durBeats, amp]) => {
    addCelloNote(
      left,
      right,
      sampleRate,
      totalSamples,
      beat * beatSec,
      midi,
      durBeats * beatSec,
      amp,
      -0.14
    );
  });

  // Eco agudo de piano sobre las frases clave
  const upperEcho: Array<[number, number, number, number]> = [
    [2.0, 77, 1.6, 0.14],
    [10.0, 74, 2.2, 0.14],
    [18.0, 81, 1.8, 0.15],
    [26.0, 76, 2.4, 0.14],
  ];
  upperEcho.forEach(([beat, midi, durBeats, amp]) => {
    addFeltPianoNote(
      left,
      right,
      sampleRate,
      totalSamples,
      beat * beatSec,
      midi,
      durBeats * beatSec,
      amp,
      0.24
    );
  });
}

function renderMelancholicAbyssRequiem(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  totalSamples: number,
  beatSec: number
): void {
  // Progresión en Do# menor solemne (C#m9 -> Amaj7 -> F#m9 -> G#7 -> C#m9 -> Amaj7 -> B6 -> G#7)
  const bars: Array<{ bass: number; arp: number[]; pad: number[] }> = [
    { bass: 37, arp: [49, 56, 59, 61, 64, 61, 59, 56], pad: [49, 56] },
    { bass: 45, arp: [52, 57, 61, 64, 68, 64, 61, 57], pad: [45, 56] },
    { bass: 42, arp: [49, 54, 57, 61, 64, 61, 57, 54], pad: [42, 54] },
    { bass: 44, arp: [51, 56, 60, 63, 66, 63, 60, 56], pad: [44, 56] },
    { bass: 37, arp: [49, 56, 61, 64, 68, 64, 61, 56], pad: [49, 56] },
    { bass: 45, arp: [52, 56, 61, 64, 68, 64, 61, 56], pad: [45, 56] },
    { bass: 47, arp: [54, 59, 63, 68, 66, 63, 59, 54], pad: [47, 59] },
    { bass: 44, arp: [51, 56, 60, 63, 61, 60, 56, 51], pad: [44, 56] },
  ];

  bars.forEach((bar, bIdx) => {
    const barStart = bIdx * 4 * beatSec;

    bar.pad.forEach((m, pIdx) => {
      addWarmPadNote(
        left,
        right,
        sampleRate,
        totalSamples,
        barStart,
        m,
        beatSec * 4.1,
        0.105,
        pIdx === 0 ? -0.28 : 0.28
      );
    });

    addFeltPianoNote(
      left,
      right,
      sampleRate,
      totalSamples,
      barStart,
      bar.bass,
      beatSec * 3.7,
      0.24,
      -0.12
    );

    addMutedPulse(left, right, sampleRate, totalSamples, barStart, 0.095);
    addMutedPulse(left, right, sampleRate, totalSamples, barStart + 2 * beatSec, 0.065);

    bar.arp.forEach((midi, step) => {
      addFeltPianoNote(
        left,
        right,
        sampleRate,
        totalSamples,
        barStart + step * (beatSec * 0.5),
        midi,
        beatSec * 1.55,
        step % 2 === 0 ? 0.145 : 0.11,
        ((midi - 56) / 16) * 0.45
      );
    });
  });

  const requiemTheme: Array<[number, number, number, number]> = [
    [0.0, 80, 1.5, 0.19], // G#5
    [1.5, 76, 1.5, 0.17], // E5
    [3.0, 75, 1.2, 0.17], // D#5
    [4.0, 73, 3.2, 0.19], // C#5
    [8.0, 78, 1.5, 0.18], // F#5
    [9.5, 76, 1.5, 0.17], // E5
    [11.0, 73, 1.2, 0.16], // C#5
    [12.0, 75, 2.2, 0.18], // D#5
    [14.5, 72, 1.6, 0.16], // C5 / B#4
    [16.0, 80, 1.8, 0.20], // G#5
    [18.0, 83, 1.2, 0.19], // B5
    [19.5, 80, 1.5, 0.18], // G#5
    [20.5, 76, 2.5, 0.19], // E5
    [24.0, 75, 2.2, 0.18], // D#5
    [26.5, 73, 1.5, 0.17], // C#5
    [28.0, 72, 3.6, 0.19], // B#4
  ];

  requiemTheme.forEach(([beat, midi, durBeats, amp]) => {
    addFeltPianoNote(
      left,
      right,
      sampleRate,
      totalSamples,
      beat * beatSec,
      midi,
      durBeats * beatSec,
      amp,
      0.18
    );
  });

  const celloLament: Array<[number, number, number, number]> = [
    [0.0, 56, 3.8, 0.16],
    [4.0, 57, 3.6, 0.16],
    [8.0, 54, 3.6, 0.16],
    [12.0, 56, 3.6, 0.16],
    [16.0, 61, 3.8, 0.18],
    [20.0, 60, 3.6, 0.17],
    [24.0, 59, 3.5, 0.17],
    [28.0, 56, 3.7, 0.16],
  ];

  celloLament.forEach(([beat, midi, durBeats, amp]) => {
    addCelloNote(
      left,
      right,
      sampleRate,
      totalSamples,
      beat * beatSec,
      midi,
      durBeats * beatSec,
      amp,
      -0.2
    );
  });
}

export function synthesizeProceduralMusicBuffer(
  ctx: BaseAudioContext,
  trackId: ProceduralMelancholicTrackId
): AudioBuffer {
  const sampleRate = ctx.sampleRate || 44100;
  const bpm =
    trackId === 'melancholic_lament_arena'
      ? 74
      : trackId === 'melancholic_abyss_requiem'
      ? 80
      : 62;
  const beatSec = 60 / bpm;
  const totalBeats = 32; // 8 compases de 4/4
  const durationSec = totalBeats * beatSec;
  const totalSamples = Math.max(256, Math.floor(durationSec * sampleRate));

  const buffer = ctx.createBuffer(2, totalSamples, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  if (trackId === 'melancholic_lament_arena') {
    renderMelancholicArenaLament(left, right, sampleRate, totalSamples, beatSec);
    applyCircularStereoReverb(left, right, sampleRate, 0.36);
  } else if (trackId === 'melancholic_abyss_requiem') {
    renderMelancholicAbyssRequiem(left, right, sampleRate, totalSamples, beatSec);
    applyCircularStereoReverb(left, right, sampleRate, 0.38);
  } else {
    renderMelancholicNocturne(left, right, sampleRate, totalSamples, beatSec);
    applyCircularStereoReverb(left, right, sampleRate, 0.42);
  }

  normalizeStereoBuffer(left, right, 0.76);
  return buffer;
}
