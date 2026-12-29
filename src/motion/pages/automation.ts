/** Automation as a Service on a phone: a finger chooses the view of the dashboard, and in the end one of the three choices. */
export default function automation() {
  const stop = new AbortController(), { signal } = stop;
  const pick = document.querySelector<HTMLElement>('[data-pick]'), tabs = [...(pick?.querySelectorAll<HTMLButtonElement>('[data-pick-tab]') ?? [])], panel = pick?.querySelector('[role="tabpanel"]');
  const show = (i: number, focus = false) => {
    tabs.forEach((t, k) => { t.setAttribute('aria-selected', String(k === i)); t.tabIndex = k === i ? 0 : -1; });
    pick!.querySelectorAll<HTMLElement>('[data-pick-text], [data-pane]').forEach((e) => e.toggleAttribute('data-active', Number(e.dataset.pickText ?? e.dataset.pane) === i));
    panel?.setAttribute('aria-labelledby', tabs[i]!.id);
    if (focus) tabs[i]!.focus();
  };
  tabs.forEach((tab, i) => tab.addEventListener('click', () => show(i), { signal }));
  // Arrow keys go from tab to tab, for a tablet with a keyboard.
  pick?.addEventListener('keydown', (e) => { const now = tabs.indexOf(document.activeElement as HTMLButtonElement), step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 2, ArrowUp: -2 }[e.key]; if (now < 0 || !step) return; e.preventDefault(); show((now + step + tabs.length) % tabs.length, true); }, { signal });
  const turn = document.querySelector<HTMLElement>('[data-turn]');
  turn?.addEventListener('click', (e) => {
    const one = (e.target as Element).closest('button');
    if (!one) return;
    turn.dataset.mine = '';
    turn.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === one)));
  }, { signal });
  return () => stop.abort();
}
