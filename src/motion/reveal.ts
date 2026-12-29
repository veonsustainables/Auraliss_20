/**
 * One way of appearing for the whole site.
 *   data-reveal   headings: each line rises out of a soft mask
 *   data-rise     everything else: a short lift and fade. data-rise="children" staggers the children
 *   data-depth    moves a little slower or faster than the page, for depth. The number is a share of the screen height
 */
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { ease, phone, time } from './tokens';

gsap.registerPlugin(ScrollTrigger, SplitText);

export function reveal() {
  // What the first screen shows appears at once, however low it sits.
  const start = (el: Element) => ({ trigger: el, start: () => (el.getBoundingClientRect().top + scrollY < innerHeight ? 'top bottom' : 'top 97%'), once: true });
  gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
    SplitText.create(el, {
      type: 'lines', mask: 'lines', autoSplit: true,
      onSplit: (split) => {
        gsap.set(el, { opacity: 1 });
        // Room inside each mask for the tails of letters such as y and g.
        gsap.set(split.masks, { paddingBottom: '0.24em', marginBottom: '-0.24em' });
        return gsap.from(split.lines, { yPercent: 118, duration: time.reveal, ease: ease.settle, stagger: 0.1, delay: Number(el.dataset.reveal || 0), scrollTrigger: start(el) });
      },
    });
  });
  gsap.utils.toArray<HTMLElement>('[data-rise]').forEach((el) => {
    const group = el.dataset.rise === 'children', targets = group ? [...el.children] : el;
    // The waits belong to the opening of a page. On a phone, what is reached by scrolling is there at once.
    if (group) gsap.set(el, { opacity: 1 });
    gsap.fromTo(targets, { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: time.reveal, ease: ease.settle, stagger: 0.1, delay: group || (matchMedia(phone).matches && el.getBoundingClientRect().top + scrollY > innerHeight) ? 0 : Number(el.dataset.rise || 0.12), scrollTrigger: start(el), clearProps: 'transform' });
  });
  gsap.matchMedia().add(`not all and ${phone}`, () => {
    gsap.utils.toArray<HTMLElement>('[data-depth]').forEach((el) => {
      const far = () => Number(el.dataset.depth) * innerHeight;
      gsap.fromTo(el, { y: far }, { y: () => -far(), ease: 'none', scrollTrigger: { trigger: el.parentElement!, start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true } });
    });
  });
}
