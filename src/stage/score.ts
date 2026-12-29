/**
 * The link between pages and the stage. Pages describe what they want in plain values, the stage reads them.
 * Nothing here loads Three.js, so pages work the same when the stage is off.
 */
export type ActorName = 'zyren' | 'ayam' | 'motor' | 'twin' | 'goods';

/** What a scene asks of a machine. Every value eases toward its target, so it can change at any time. Characters take no orders: their moments are in src/data/moments.ts. */
export interface Direction {
  /** Degrees. 0 faces the visitor, positive turns to the visitor's right. */
  yaw?: number;
  /** True: holds completely still, for pictures. */
  still?: boolean;
  tilt?: number; light?: number;
  /** How far apart. */
  apart?: number;
  /** A sheet of light across a machine, 0 to 1. The twin exists only where it has passed. */
  scan?: number;
  /** 1: the motor and its twin share one place. Each is shown on its own side of the sheet. */
  split?: number;
  /** Motor: 0 to 1, the sensor comes down and closes around it. */
  clamp?: number;
  step?: number; speed?: number; focus?: number; strain?: number;
  /** Phones. Motor: 1 stands it upright, shaft first, so that all its parts lie one below the other. Goods: 1 puts the things on three shelves instead of one long floor. */
  upright?: number;
}

const live = new Map<ActorName, Direction>(), scenes = new Map<ActorName, Map<Element, Direction>>();
/**
 * Directions on top of what the mark asks for. They are forgotten when the page changes.
 * With `by`, an element of a scene, they count only while the actor stands in that scene. So two scenes that are both in view never argue.
 */
export const direct = (who: ActorName, direction: Direction, by?: Element) => {
  const scene = by?.closest('[data-scene]');
  if (!scene) { live.set(who, { ...live.get(who), ...direction }); return; }
  const mine = scenes.get(who) ?? new Map<Element, Direction>();
  scenes.set(who, mine.set(scene, { ...mine.get(scene), ...direction }));
};
export const release = (who: ActorName, by: Element) => { const scene = by.closest('[data-scene]'); if (scene) scenes.get(who)?.delete(scene); };
export const directionOf = (who: ActorName, scene?: Element): Direction => ({ ...live.get(who), ...(scene && scenes.get(who)?.get(scene)) });

/** `dark` sinks the light while a page changes. */
export const mood = { dark: 0, leaving: false };

/** Where Eidos sees each thing, in pixels of the window. The stage writes it, the page draws the boxes. */
export const seen: { x: number; y: number; w: number; h: number }[] = [];

export function resetScore() {
  live.clear();
  scenes.clear();
}
