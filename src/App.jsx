import { useState, useRef, useEffect } from "react";
import * as Tone from "tone";
import { wave1, wave2, initAudio } from "./audio/engine.js";

// ==============================
// ОСНОВНЫЕ НАСТРОЙКИ
// ==============================

const BPM = 105;
const NOTE_INTERVAL = "16n";
const NOTE_DURATION = "16n";

const EASE_TIME = 0.085;
const DISTORTION_EASING = 0.4;

const WAVEFORMS = ["sine", "square", "sawtooth", "triangle"];

const VELOCITIES = [0.85, 0.65, 0.75, 0.55, 0.9, 0.7, 0.6, 0.45];

// ==============================
// ЦВЕТОВОЙ СПЕКТР — DM7
// ==============================

const SPECTRUM = [
  {
    color: "#ff1010",
    name: "Red",
    wavelength: 700,
    note: "D4",
  },
  {
    color: "#ff4050",
    name: "Scarlet",
    wavelength: 660,
    note: "F4",
  },
  {
    color: "#ff781e",
    name: "Orange",
    wavelength: 610,
    note: "A4",
  },
  {
    color: "#ffff20",
    name: "Yellow",
    wavelength: 570,
    note: "C5",
  },
  {
    color: "#8bc34a",
    name: "Green",
    wavelength: 530,
    note: "D5",
  },
  {
    color: "#65d9e8",
    name: "Cyan",
    wavelength: 490,
    note: "F5",
  },
  {
    color: "#c046e8",
    name: "Violet",
    wavelength: 420,
    note: "A5",
  },
].map((item) => {
  const frequency = Tone.Frequency(item.note).toFrequency();

  return {
    ...item,
    frequency,
    soundWavelength: 343 / frequency,
  };
});

// ==============================
// РЕГУЛЯТОРЫ
// ==============================

const PARAMETERS = [
  { name: "attack", min: 0, max: 1, step: 0.01 },
  { name: "sustain", min: 0, max: 1, step: 0.01 },
  { name: "release", min: 0, max: 1, step: 0.01 },
  { name: "volume", min: 0, max: 1, step: 0.01 },
];

const ZERO_SETTINGS = {
  attack: 0,
  sustain: 0,
  release: 0,
  volume: 0,
};

const CHANNELS = [wave1, wave2];

// ==============================
// ГЕНЕРАЦИЯ АРПЕДЖИО
// ==============================

function createArpeggio(selected) {
  const ascending = selected
    .slice()
    .sort((a, b) => a - b)
    .map((index) => SPECTRUM[index].frequency);

  if (ascending.length <= 2) {
    return ascending;
  }

  return [...ascending, ...ascending.slice(1, -1).reverse()];
}

// ==============================
// EASE IN-OUT
// ==============================

function smoothstep(t) {
  return t * t * (3 - 2 * t);
}

function createEaseCurve(from, to) {
  const points = 64;

  return Array.from({ length: points }, (_, i) => {
    const t = i / (points - 1);
    const eased = smoothstep(t);

    return from * Math.pow(to / from, eased);
  });
}

// ==============================
// КРУГЛЫЙ РЕГУЛЯТОР
// ==============================

function Knob({ name, value, min, max, step, onChange }) {
  const drag = useRef(null);

  const angle = -135 + ((value - min) / (max - min)) * 270;

  function update(next) {
    const clamped = Math.min(max, Math.max(min, next));

    onChange(Number(clamped.toFixed(2)));
  }

  function handlePointerDown(e) {
    e.preventDefault();

    drag.current = {
      y: e.clientY,
      value,
    };

    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e) {
    if (!drag.current) return;

    const delta = drag.current.y - e.clientY;

    update(drag.current.value + (delta / 100) * (max - min));
  }

  function handleKeyDown(e) {
    if (e.key === "ArrowUp" || e.key === "ArrowRight") {
      e.preventDefault();
      update(value + step);
    }

    if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
      e.preventDefault();
      update(value - step);
    }

    if (e.key === "Home") {
      e.preventDefault();
      update(min);
    }

    if (e.key === "End") {
      e.preventDefault();
      update(max);
    }
  }

  return (
    <div className="knob-container">
      <div
        className="knob"
        role="slider"
        tabIndex={0}
        title={name}
        aria-label={name}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
        onKeyDown={handleKeyDown}
        onDoubleClick={() => update(0)}
      >
        <div
          className="knob-indicator"
          style={{
            transform: `rotate(${angle}deg)`,
          }}
        />

        <div className="knob-center" />
      </div>

      <span className="knob-value">{value.toFixed(2)}</span>
    </div>
  );
}

// ==============================
// ВЫБОР ФОРМЫ ВОЛНЫ
// ==============================

function WaveSelector({ title, selected, onSelect }) {
  return (
    <section className="wave-panel">
      <div className="panel-title">{title}</div>

      <div className="wave-buttons">
        {WAVEFORMS.map((type) => (
          <button
            key={type}
            className={`wave-button ${selected === type ? "selected" : ""}`}
            aria-pressed={selected === type}
            onClick={() => onSelect(type)}
          >
            {type}
          </button>
        ))}
      </div>
    </section>
  );
}

// ==============================
// ГРУППА РЕГУЛЯТОРОВ
// ==============================

function WaveControls({ title, values, onChange }) {
  return (
    <div className="wave-controls">
      <div className="knob-row">
        {PARAMETERS.map((param) => (
          <Knob
            key={param.name}
            {...param}
            value={values[param.name]}
            onChange={(value) => onChange(param.name, value)}
          />
        ))}
      </div>

      <div className="bracket" />

      <div className="group-title">{title}</div>
    </div>
  );
}

// ==============================
// ЦВЕТОВОЙ СЕКВЕНСОР
// ==============================

function Spectrum({ selected, onSelect }) {
  return (
    <section className="spectrum">
      <div
        className="spectrum-colors"
        style={{
          gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
        }}
      >
        {SPECTRUM.map((item, index) => (
          <button
            key={item.name}
            className={`color-button ${
              selected.includes(index) ? "active-color" : ""
            }`}
            style={{
              "--spectrum-color": item.color,

              backgroundColor: item.color,

              border: "none",

              opacity: selected.includes(index) ? 1 : 0.15,

              transition: "opacity 200ms ease-in-out",
            }}
            aria-pressed={selected.includes(index)}
            aria-label={`${item.name}, ${item.note}`}
            title={
              `${item.name} / ${item.note}\n` +
              `Light: ${item.wavelength} nm\n` +
              `Sound: ${item.frequency.toFixed(1)} Hz\n` +
              `Sound wavelength: ${(item.soundWavelength * 100).toFixed(1)} cm`
            }
            onClick={() => onSelect(index)}
          />
        ))}
      </div>

      <div className="spectrum-bracket" />

      <div
        className="spectrum-title"
        style={{
          color: "#ffffff",
        }}
      >
        SPECTRE
      </div>
    </section>
  );
}

// ==============================
// ОСНОВНОЙ КОМПОНЕНТ
// ==============================

export default function App() {
  const [power, setPower] = useState(false);
  const [busy, setBusy] = useState(false);

  const [ease, setEase] = useState(false);
  const [distortion, setDistortion] = useState(false);

  const [selected, setSelected] = useState([]);
  const [error, setError] = useState("");

  const [types, setTypes] = useState(["sine", "triangle"]);

  const [settings, setSettings] = useState([
    { ...ZERO_SETTINGS },
    { ...ZERO_SETTINGS },
  ]);

  const loopRef = useRef(null);

  const live = useRef({
    power: false,
    ease: false,
    notes: [],
    noteIndex: 0,
    previousFrequency: null,
    lastTime: 0,
    lastReleaseTime: 0,
  });

  // ==============================
  // ПАРАМЕТРЫ ОСЦИЛЛЯТОРОВ
  // ==============================

  useEffect(() => {
    CHANNELS.forEach((channel, i) => {
      const params = settings[i];

      // Форма волны

      channel.synth.oscillator.type = types[i];

      // Attack

      channel.synth.envelope.attack = 0.005 + params.attack * 0.25;

      // Sustain

      channel.synth.envelope.sustain = params.sustain;

      // Release

      channel.synth.envelope.release = 0.03 + params.release * 5;

      // Volume

      channel.gain.gain.rampTo(
        0.08 + Math.pow(params.volume, 1.5) * 0.82,
        0.05,
      );

      // Стандартный Glide отключён

      channel.synth.portamento = 0;
    });
  }, [types, settings]);

  // ==============================
  // EASE
  // ==============================

  useEffect(() => {
    live.current.ease = ease;
  }, [ease]);

  // ==============================
  // DISTORTION
  // ==============================

  useEffect(() => {
    CHANNELS.forEach((channel) => {
      channel.distortion?.wet.rampTo(distortion ? 1 : 0, DISTORTION_EASING);

      channel.drive?.gain.rampTo(distortion ? 6 : 1, DISTORTION_EASING);

      channel.compensation?.gain.rampTo(
        distortion ? 0.4 : 1,
        DISTORTION_EASING,
      );

      channel.lowpass?.frequency.rampTo(
        distortion ? 10000 : 4500,
        DISTORTION_EASING,
      );
    });
  }, [distortion]);

  // ==============================
  // ОБНОВЛЕНИЕ АРПЕДЖИО
  // ==============================

  useEffect(() => {
    live.current.notes = createArpeggio(selected);

    live.current.noteIndex = 0;

    if (selected.length === 0) {
      live.current.previousFrequency = null;
    }
  }, [selected]);

  // ==============================
  // ВЫБОР ЦВЕТОВ
  // ==============================

  function toggleColor(index) {
    setSelected((previous) =>
      previous.includes(index)
        ? previous.filter((item) => item !== index)
        : [...previous, index],
    );
  }

  // ==============================
  // КЛАВИАТУРА 1–7
  // ==============================

  useEffect(() => {
    function handleKeyboard(e) {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;

      if (
        e.target instanceof HTMLElement &&
        (e.target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName))
      )
        return;

      if (!/^[1-7]$/.test(e.key)) return;

      const index = Number(e.key) - 1;

      setSelected((previous) =>
        previous.includes(index)
          ? previous.filter((item) => item !== index)
          : [...previous, index],
      );
    }

    window.addEventListener("keydown", handleKeyboard);

    return () => {
      window.removeEventListener("keydown", handleKeyboard);
    };
  }, []);

  // ==============================
  // ИЗМЕНЕНИЕ РЕГУЛЯТОРОВ
  // ==============================

  function updateSetting(index, name, value) {
    setSettings((previous) =>
      previous.map((item, i) =>
        i === index
          ? {
              ...item,
              [name]: value,
            }
          : item,
      ),
    );
  }

  function updateWave(index, type) {
    setTypes((previous) =>
      previous.map((item, i) => (i === index ? type : item)),
    );
  }

  // ==============================
  // ОСТАНОВКА СИНТЕЗАТОРА
  // ==============================

  function stopAudio() {
    live.current.power = false;

    loopRef.current?.dispose();
    loopRef.current = null;

    Tone.getTransport().stop();

    const stopTime = Math.max(Tone.now(), live.current.lastReleaseTime + 0.001);

    CHANNELS.forEach(({ synth }) => {
      synth.triggerRelease(stopTime);
    });

    live.current.previousFrequency = null;
  }

  // ==============================
  // ВКЛЮЧЕНИЕ / ВЫКЛЮЧЕНИЕ
  // ==============================

  async function togglePower() {
    if (busy) return;

    // Выключение

    if (power) {
      stopAudio();
      setPower(false);

      return;
    }

    // Включение

    setBusy(true);
    setError("");

    try {
      await initAudio();

      await Promise.all(CHANNELS.map((channel) => channel.reverb?.ready));

      const transport = Tone.getTransport();

      transport.bpm.value = BPM;
      transport.position = 0;

      const startDelay = Math.max(
        0.1,
        live.current.lastReleaseTime - Tone.now() + 0.02,
      );

      live.current.power = true;
      live.current.noteIndex = 0;
      live.current.previousFrequency = null;
      live.current.lastTime = 0;

      // ==============================
      // ЦИКЛ АРПЕДЖИО DM7
      // ==============================

      loopRef.current = new Tone.Loop(
        (time) => {
          const current = live.current;

          if (!current.power) return;

          // Если цвета не выбраны,
          // синтезатор молчит.

          if (current.notes.length === 0) {
            return;
          }

          const frequency =
            current.notes[current.noteIndex % current.notes.length];

          const velocity = VELOCITIES[current.noteIndex % VELOCITIES.length];

          const previous = current.previousFrequency;

          const interval = Tone.Time(NOTE_INTERVAL).toSeconds();

          // Небольшой зазор между нотами
          // для корректной повторной атаки.

          const duration = current.ease
            ? interval * 0.95
            : Math.min(Tone.Time(NOTE_DURATION).toSeconds(), interval * 0.9);

          CHANNELS.forEach(({ synth }) => {
            synth.frequency.cancelScheduledValues(time);

            // Повторная атака каждой ноты

            synth.triggerAttackRelease(
              current.ease && previous !== null ? previous : frequency,
              duration,
              time,
              velocity,
            );

            // Мягкий переход частоты

            if (current.ease && previous !== null && previous !== frequency) {
              const transitionTime = Math.min(EASE_TIME, interval * 0.7);

              const curve = createEaseCurve(previous, frequency);

              synth.frequency.cancelScheduledValues(time);

              synth.frequency.setValueCurveAtTime(curve, time, transitionTime);
            } else {
              synth.frequency.setValueAtTime(frequency, time);
            }
          });

          current.previousFrequency = frequency;

          current.lastTime = time;
          current.lastReleaseTime = time + duration;

          current.noteIndex++;
        },

        NOTE_INTERVAL,
      ).start(0);

      transport.start(`+${startDelay}`);

      setPower(true);
    } catch (err) {
      stopAudio();

      setPower(false);
      setError(err.message);

      console.error(err);
    } finally {
      setBusy(false);
    }
  }

  // ==============================
  // ОЧИСТКА
  // ==============================

  useEffect(() => {
    return () => {
      if (loopRef.current) {
        live.current.power = false;

        loopRef.current.dispose();
        loopRef.current = null;

        Tone.getTransport().stop();

        const time = Math.max(Tone.now(), live.current.lastReleaseTime + 0.001);

        CHANNELS.forEach(({ synth }) => {
          synth.triggerRelease(time);
        });
      }
    };
  }, []);

  // ==============================
  // ИНТЕРФЕЙС CHROMA
  // ==============================

  return (
    <main className="chroma">
      <header className="brand">CHROMA</header>

      <div className="synth-frame">
        {/* Левый осциллятор */}

        <WaveSelector
          title="wave-1"
          selected={types[0]}
          onSelect={(type) => updateWave(0, type)}
        />

        {/* Правый осциллятор */}

        <WaveSelector
          title="wave-2"
          selected={types[1]}
          onSelect={(type) => updateWave(1, type)}
        />

        {/* Панель управления */}

        <section className="control-panel">
          <div className="control-groups">
            <WaveControls
              title="wave-1"
              values={settings[0]}
              onChange={(name, value) => updateSetting(0, name, value)}
            />

            <WaveControls
              title="wave-2"
              values={settings[1]}
              onChange={(name, value) => updateSetting(1, name, value)}
            />
          </div>

          {/* Эффекты */}

          <div className="bottom-controls">
            <button
              className={`control-button ${ease ? "selected" : ""}`}
              aria-pressed={ease}
              onClick={() => setEase((prev) => !prev)}
            >
              ease
            </button>

            <button
              className={`control-button ${distortion ? "selected" : ""}`}
              aria-pressed={distortion}
              onClick={() => setDistortion((prev) => !prev)}
            >
              distortion
            </button>
          </div>
        </section>
      </div>

      {/* Спектр и питание */}

      <div className="lower-panel">
        <Spectrum selected={selected} onSelect={toggleColor} />

        <div className="power-panel">
          <button
            className={`power-button ${power ? "powered" : ""}`}
            aria-pressed={power}
            disabled={busy}
            onClick={togglePower}
          >
            {busy ? "loading" : power ? "turn off" : "turn on"}
          </button>
        </div>
      </div>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </main>
  );
}
