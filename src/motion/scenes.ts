/**
 * Scenes with steps. The picture stays in view while the text scrolls past at its normal speed.
 * The step that rests nearest is the one that counts, in both directions. It is worked out from the scroll position alone.
 * A step may tell a machine what to do: <li data-cue='{"motor":{"apart":1}}'>.
 */
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { resting } from '../lib/moment';
import { direct, type ActorName, type Direction } from '../stage/score';
import { phone } from './tokens';

type Cues = Partial<Record<ActorName, Direction>>;
const tell = (text: string | undefined, by?: Element) => { for (const [who, direction] of Object.entries(JSON.parse(text || '{}') as Cues) as [ActorName, Direction][]) direct(who, direction, by); };

export function scenes() {
  document.querySelectorAll<HTMLElement>('[data-steps]').forEach((list) => {
    const steps = [...list.children] as HTMLElement[], shot = list.closest<HTMLElement>('.shot') ?? list;
    let active = -1;
    const find = () => {
      let i = 0, best = Infinity;
      steps.forEach((step, k) => { const d = Math.abs(resting(step)); if (d < best) { best = d; i = k; } });
      if (i !== active) { active = i; steps.forEach((step, k) => step.toggleAttribute('data-active', k === i)); tell(steps[i]?.dataset.cue, list); }
    };
    ScrollTrigger.create({ trigger: shot, start: 'top bottom', end: 'bottom top', onUpdate: find, onRefresh: find, onToggle: find });
    find();
  });

  // What a machine is told outside a scene, when its section comes into view.
  document.querySelectorAll<HTMLElement>('[data-cue-once]').forEach((el) => { ScrollTrigger.create({ trigger: el, start: 'top 62%', once: true, onEnter: () => tell(el.dataset.cueOnce, matchMedia(phone).matches ? el : undefined) }); });
}
