/** Starts every scroll sequence on the page. Loaded only on pages that have one. */
import { finish } from './kit';
import * as home from './home';
import * as work from './work';
import * as cast from './cast';
import * as notes from './notes';
import * as factory from './factory';
import * as products from './products';
import * as services from './services';
import * as agents from './agents';
import * as lists from './lists';

const makers: Record<string, (el: HTMLElement) => void> = { ...home, ...work, ...cast, ...notes, ...factory, ...products, ...services, ...agents, ...lists };

export default function sequences() {
  // A picture that this layout does not show has no box, and nothing in it has to move.
  document.querySelectorAll<HTMLElement>('[data-seq]').forEach((el) => { if ([el, ...el.children].some((e) => e.getClientRects().length)) makers[el.dataset.seq!]?.(el); });
  return finish;
}
