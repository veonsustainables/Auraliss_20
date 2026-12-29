/**
 * Which block of text is being read, and how far it has passed. The stage and the page ask here, so they always agree.
 *
 * The text scrolls normally. A block counts from the moment it reaches the reading line until the next one does,
 * and what somebody does beside it is spread over that whole way. Nothing waits for a character.
 */
import gsap from 'gsap';
import { walkWay } from '../data/moments';

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** A walk with a soft start and a soft end, and an even pace between them. 0 to 1. */
const glide = (v: number, e = 0.22) => { const t = clamp(v); return (t < e ? (t * t) / (2 * e) : t > 1 - e ? 1 - e - (1 - t) ** 2 / (2 * e) : t - e / 2) / (1 - e); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Where Zyren is on her way through the decision, as a share of the picture. */
export function wayAt(p: number) {
  const t = p * walkWay.ends, [one, two] = walkWay.legs;
  return t < two.at ? mix(walkWay.from, one.to, glide((t - one.at) / one.over)) : mix(one.to, two.to, glide((t - two.at) / two.over));
}

/** Where the eye rests, as a share of the window height. */
export const LINE = 0.5;

/** How far a section that holds still (`data-track`) has come: 0 when it begins to hold, 1 when it goes on. */
export function trackOf(track: Element) {
  const box = track.getBoundingClientRect(), hold = track.querySelector('[data-hold]')!.getBoundingClientRect();
  return clamp(-box.top / Math.max(1, box.height - hold.height));
}

interface Pace { value: number; speed: number; frame: number }
const paces = new WeakMap<Element, Pace>();
/**
 * The same for Zyren's walk, at the pace of somebody who walks. It follows the scroll softly and never faster than she can go.
 * The points on the floor and Zyren both read this number, so the light is always where she is. It moves on once a frame, whoever asks first.
 */
export function paced(track: Element) {
  const goal = trackOf(track), frame = gsap.ticker.frame, box = track.getBoundingClientRect();
  let q = paces.get(track);
  if (!q) paces.set(track, (q = { value: goal, speed: 0, frame }));
  // Out of sight she is simply where the scroll says.
  if (box.top > innerHeight * 0.98 || box.bottom < 0) { q.value = goal; q.speed = 0; q.frame = frame; return goal; }
  if (q.frame === frame) return q.value;
  q.frame = frame;
  const dt = clamp(gsap.ticker.deltaRatio(60) / 60, 0.001, 0.05), left = goal - q.value, most = (walkWay.hurry + Math.max(0, Math.abs(left) - 0.2) * walkWay.hurry * 1.2) / walkWay.ends;
  const next = ease(q.value, q.speed, goal, 12, dt, most);
  q.value = next[0]; q.speed = next[1];
  return q.value;
}

/** One step of a movement that starts and ends softly, never goes past its goal and never faster than `most`. Gives the new value and the new speed. */
export function ease(value: number, speed: number, goal: number, quick: number, dt: number, most = Infinity): [number, number] {
  const off = value - goal, push = (speed + quick * off) * dt, fade = Math.exp(-quick * dt), v = clamp((speed - quick * push) * fade, -most, most), at = goal + (off + push) * fade;
  // Slower than it would like to go: then only as far as the pace allows.
  return Math.abs(at - value) > most * dt ? [value + Math.sign(at - value) * most * dt, Math.sign(at - value) * most] : [at, v];
}

/** How many pixels are still to be scrolled until a step beside a picture rests in the middle of the window. */
export const resting = (step: Element) => { const s = step.getBoundingClientRect(); return s.top + s.height / 2 - innerHeight / 2; };
