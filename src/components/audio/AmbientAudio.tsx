import { useEffect, useRef, useState } from "react";
import { Howl } from "howler";

const STORAGE_KEY = "anonimate.muted";

// Synthesized data URI tones — no external assets needed.
function makeTone(freq: number, durationMs: number, type: OscillatorType = "sine", volume = 0.05) {
  // returns a play() function using WebAudio
  return () => {
    if (typeof window === "undefined") return;
    const muted = localStorage.getItem(STORAGE_KEY) === "1";
    if (muted) return;
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.value = volume;
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + durationMs / 1000);
      osc.stop(ctx.currentTime + durationMs / 1000 + 0.05);
      setTimeout(() => ctx.close(), durationMs + 200);
    } catch {}
  };
}

export const playOpen = makeTone(420, 600, "sine", 0.06);
export const playGlitch = makeTone(120, 180, "sawtooth", 0.04);
export const playExpire = makeTone(80, 1200, "triangle", 0.08);

export function useMuted() {
  const [muted, setMuted] = useState(false);
  useEffect(() => {
    setMuted(localStorage.getItem(STORAGE_KEY) === "1");
  }, []);
  const toggle = () => {
    const next = !muted;
    setMuted(next);
    localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
  };
  return { muted, toggle };
}

export function MuteToggle() {
  const { muted, toggle } = useMuted();
  return (
    <button
      onClick={toggle}
      aria-label={muted ? "ativar som" : "silenciar"}
      className="group fixed bottom-4 right-4 z-50 flex h-10 w-10 items-center justify-center rounded-full glass text-[color:var(--neon)] transition hover:scale-110"
    >
      <span className="text-xs font-mono">{muted ? "OFF" : "ON"}</span>
    </button>
  );
}

// Avoid unused import warning while keeping the dep available for future use.
void Howl;
