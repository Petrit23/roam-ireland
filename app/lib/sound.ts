import { Platform, TurboModuleRegistry } from "react-native";
import type * as AudioModule from "react-native-audio-api";

// Loaded only where the phone build has it; without it the app is simply silent.
export const Audio: typeof AudioModule | null = Platform.OS === "web" || TurboModuleRegistry?.get("AudioAPIModule") ? require("react-native-audio-api") : null;

/** One beat of Bua's wings in a flight: when it starts and how long it lasts, in seconds, and how hard it is. */
export type Wingbeat = { at: number; length: number; strength: number };

/**
 * The beats of one flight, shared by the sound and by how his wings are drawn: a flurry at take-off that slows as
 * he gets up to speed, a quiet glide through the middle, then two braking beats as he comes in to land.
 */
export function wingbeats(seconds: number): Wingbeat[] {
  const beats: Wingbeat[] = [];
  // Take-off: about six beats a second, easing off, over the first two fifths of the flight.
  const flurry = Math.max(2, Math.round((seconds * 0.42) / 0.18));
  let at = 0.03;
  for (let i = 0; i < flurry; i++) {
    const length = 0.15 + 0.012 * i;
    beats.push({ at, length, strength: 1 - 0.12 * i });
    at += length + 0.015;
  }
  // Landing: two shorter, harder beats against the air, the last one ending just before his feet touch.
  const brake = 0.13;
  const end = seconds - 0.05;
  const first = Math.max(at + 0.08, end - 2 * brake - 0.02);
  beats.push({ at: first, length: brake, strength: 0.7 });
  if (first + 2 * brake + 0.02 <= end + 0.001) beats.push({ at: first + brake + 0.02, length: brake, strength: 0.85 });
  return beats;
}

let context: AudioModule.AudioContext | null = null;

function speaker(): AudioModule.AudioContext | null {
  if (!Audio) return null;
  if (!context) {
    // A small effect: it mixes with the person's music and stays quiet when the phone's silent switch is on.
    Audio.AudioManager.setSystemOptions({ ios: { category: "ambient", options: ["mixWithOthers"] } });
    context = new Audio.AudioContext();
  }
  if (context.state === "suspended") context.resume().catch(() => {});
  return context;
}

/**
 * Bua's wings, drawn sample by sample. Each beat is a deep, rounded "whuff" of pushed air on the downstroke and a
 * lighter brush of feathers on the upstroke, with soft edges so nothing clicks. A faint breath of air runs under
 * the whole flight, so the glide between the take-off and the landing is quiet rather than dead.
 */
export function wingSound(seconds: number, rate: number): Float32Array<ArrayBuffer> {
  const length = Math.max(1, Math.floor(seconds * rate));
  const out = new Float32Array(length);
  const beats = wingbeats(seconds);
  let k = 0;
  // A band-pass over white noise for the moving air, a low-pass for the weight of the stroke, another for the glide.
  let low = 0;
  let band = 0;
  let soft = 0;
  let body = 0;
  let air = 0;
  let seed = 22222;
  let peak = 0;
  const weight = 1 - Math.exp((-2 * Math.PI * 130) / rate);
  const breeze = 1 - Math.exp((-2 * Math.PI * 420) / rate);
  for (let i = 0; i < length; i++) {
    seed = (seed * 16807) % 2147483647;
    const noise = seed / 1073741823.5 - 1;
    const time = i / rate;
    while (k < beats.length && time >= beats[k].at + beats[k].length) k++;
    let push = 0;
    let brush = 0;
    let centre = 300;
    const beat = beats[k];
    if (beat && time >= beat.at) {
      const phase = (time - beat.at) / beat.length;
      if (phase < 0.6) {
        // Down: a quick but rounded rise, a longer fall, the pitch dropping as the wing sweeps through.
        const p = phase / 0.6;
        push = Math.sin(Math.PI * Math.pow(p, 0.5)) * beat.strength;
        centre = 440 - 260 * p;
      } else {
        // Up: lighter and higher, the feathers letting the air through.
        const p = (phase - 0.6) / 0.4;
        brush = Math.sin(Math.PI * Math.pow(p, 0.7)) * beat.strength;
        centre = 700 + 350 * p;
      }
    }
    const f = 2 * Math.sin((Math.PI * centre) / rate);
    low += f * band;
    band += f * (noise - low - 1.2 * band);
    // Rounded off above the band, so a stroke reads as air rather than hiss.
    soft += (1 - Math.exp((-2 * Math.PI * 1.6 * centre) / rate)) * (band - soft);
    body += weight * (noise - body);
    air += breeze * (noise - air);
    const whole = i / length;
    const glide = Math.sin(Math.PI * whole);
    const sample = soft * (push + 0.3 * brush) + 2.2 * body * push + 0.22 * air * glide * glide;
    out[i] = sample;
    peak = Math.max(peak, Math.abs(sample));
  }
  // The same loudness whatever the length of the flight.
  const level = peak > 0 ? 0.85 / peak : 0;
  for (let i = 0; i < length; i++) out[i] *= level;
  return out;
}

/** Plays Bua's wings for a flight of `ms` milliseconds. Silent where the phone build has no sound. */
export function flap(ms: number) {
  try {
    const ctx = speaker();
    if (!ctx) return;
    const seconds = Math.max(0.3, ms / 1000);
    const buffer = ctx.createBuffer(1, Math.floor(seconds * ctx.sampleRate), ctx.sampleRate);
    buffer.copyToChannel(wingSound(seconds, ctx.sampleRate), 0);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const volume = ctx.createGain();
    volume.gain.value = 0.6;
    source.connect(volume);
    volume.connect(ctx.destination);
    source.start(ctx.currentTime);
  } catch {
    // Sound is a nicety: a flight never fails for want of it.
  }
}
