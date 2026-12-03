import * as Tone from "tone";
import { createSynthesizer } from "./synthesizer.js";

const master = new Tone.Gain(0.5).toDestination();

// Левый канал
export const wave1 = createSynthesizer(-1);

// Правый канал
export const wave2 = createSynthesizer(1);

wave1.panner.connect(master);
wave2.panner.connect(master);

// Запуск аудиодвижка
export async function initAudio() {
  await Tone.start();
}

// Проверка левого канала
export async function testLeft() {
  await initAudio();
  wave1.synth.triggerAttackRelease("D3", "4n");
}

// Проверка правого канала
export async function testRight() {
  await initAudio();
  wave2.synth.triggerAttackRelease("A3", "4n");
}

// Проверка двух каналов
export async function testStereo() {
  await initAudio();

  const time = Tone.now();

  wave1.synth.triggerAttackRelease("D3", "4n", time);
  wave2.synth.triggerAttackRelease("A3", "4n", time);
}
