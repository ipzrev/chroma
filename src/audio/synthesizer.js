import * as Tone from "tone";

export function createSynthesizer(pan = 0) {
  // ==============================
  // ОСЦИЛЛЯТОР
  // ==============================

  const synth = new Tone.Synth({
    oscillator: {
      type: "sine",
    },

    envelope: {
      attack: 0.005,
      decay: 0.35,
      sustain: 0.2,
      release: 1.4,
    },

    portamento: 0,
  });

  // ==============================
  // ФИЛЬТРАЦИЯ НИЗКИХ ЧАСТОТ
  // ==============================

  const highpass = new Tone.Filter({
    type: "highpass",
    frequency: 120,
    rolloff: -12,
  });

  // ==============================
  // УСИЛЕНИЕ СИГНАЛА
  // ==============================

  const drive = new Tone.Gain(1);

  // ==============================
  // DISTORTION
  // ==============================

  const distortion = new Tone.Distortion({
    distortion: 0.95,
    oversample: "4x",
    wet: 0,
  });

  // ==============================
  // ФИЛЬТРАЦИЯ ВЫСОКИХ ЧАСТОТ
  // ==============================

  const lowpass = new Tone.Filter({
    type: "lowpass",
    frequency: 4500,
    Q: 0.8,
    rolloff: -12,
  });

  // ==============================
  // КОМПЕНСАЦИЯ ГРОМКОСТИ
  // ==============================

  const compensation = new Tone.Gain(1);

  // ==============================
  // СТЕКЛЯННОЕ ЭХО
  // ==============================

  const delay = new Tone.FeedbackDelay({
    delayTime: 0.225,
    feedback: 0.25,
    wet: 0.18,
  });

  // ==============================
  // РЕВЕРБЕРАЦИЯ
  // ==============================

  const reverb = new Tone.Reverb({
    decay: 3.5,
    preDelay: 0.025,
    wet: 0.35,
  });

  // ==============================
  // ЗАЩИТА ОТ ПЕРЕГРУЗКИ
  // ==============================

  const limiter = new Tone.Limiter(-6);

  // ==============================
  // ГРОМКОСТЬ И СТЕРЕО
  // ==============================

  const gain = new Tone.Gain(0.3);

  const panner = new Tone.Panner(pan);

  // ==============================
  // ЗВУКОВАЯ ЦЕПОЧКА
  // ==============================

  synth.chain(
    highpass,
    drive,
    distortion,
    lowpass,
    compensation,
    delay,
    reverb,
    limiter,
    gain,
    panner,
  );

  return {
    synth,
    gain,
    panner,
    highpass,
    lowpass,
    drive,
    distortion,
    compensation,
    delay,
    reverb,
    limiter,
  };
}
