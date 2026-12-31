// description: Sonidos breves de interfaz (clic y aviso) con Web Audio, activos solo si la preferencia local ui_sounds está encendida.
// context: U-009.6; sin assets ni DOM obligatorio. Si el almacén está apagado, no hay AudioContext o falla la creación, es no-op silencioso.

import { getAppearanceSnapshot } from "./appearance-store";

export type UiSoundKind = "click" | "notice";

interface Tone {
  frequency: number;
  duration: number;
  type: OscillatorType;
  gain: number;
}

const TONES: Record<UiSoundKind, Tone> = {
  click: { frequency: 880, duration: 0.045, type: "triangle", gain: 0.04 },
  notice: { frequency: 660, duration: 0.12, type: "sine", gain: 0.05 },
};

/** true si el alumno activó los sonidos de interfaz. */
export function shouldPlayUiSound(): boolean {
  return getAppearanceSnapshot().ui_sounds;
}

type AudioContextCtor = new () => AudioContext;

function audioContextCtor(): AudioContextCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/** Toca un sonido corto si los sonidos de interfaz están activados. */
export function playUiSound(kind: UiSoundKind): boolean {
  if (!shouldPlayUiSound()) return false;
  const Ctor = audioContextCtor();
  if (!Ctor) return false;
  const tone = TONES[kind];
  try {
    const context = new Ctor();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = tone.type;
    oscillator.frequency.value = tone.frequency;
    gain.gain.value = tone.gain;
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + tone.duration);
    oscillator.onended = () => {
      void context.close?.().catch?.(() => undefined);
    };
    return true;
  } catch {
    return false;
  }
}

export function playUiClick(): void {
  playUiSound("click");
}

export function playUiNotice(): void {
  playUiSound("notice");
}
