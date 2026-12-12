/* One tap on a deck tile opens the card. On the way, the tile lifts out of the
   deck, turns over as it comes to the middle of the screen, shows its art, and
   dissolves into the card's own entrance. The deck fades to the page colour
   behind it, so the entrance appears out of the same dark (or light) ground.

   The lifted card is a copy laid over the page, not the tile itself, so the
   deck's layout never moves. It lives on the body and outlasts the route
   change. On landing the dark lifts first, so the entrance's ring blooms
   around the art; then the art recedes into the centre, where the card's
   hexagram draws itself a moment later (html[data-oe-arrival] holds the
   entrance's hexagram and words back while it does). No second name, no
   blank frame. */

const MOVE_MS = 820;
// The art is fetched the moment the tile is tapped. A card whose art has never
// been asked for can take most of a second to be made, so the reveal holds a
// little longer for it, but never more than this.
const HOLD_MIN_MS = 320;
const HOLD_MAX_MS = 900;
const EASE = 'cubic-bezier(.2,.8,.2,1)';

let active = false;

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function revealTile(tile: HTMLElement, art: string, label: string, onOpen: () => void) {
  if (active) return;
  if (reducedMotion() || typeof document.body.animate !== 'function') { onOpen(); return; }
  active = true;

  const cell = tile.closest<HTMLElement>('[data-oe-num]') ?? tile;
  const face = tile.querySelector<HTMLElement>(':scope > span:not([data-oe])') ?? tile;
  const from = face.getBoundingClientRect();
  const style = getComputedStyle(cell);
  const ink = style.getPropertyValue('--ink3').trim() || style.color;
  const text = style.getPropertyValue('--ink').trim() || ink;
  const ground = style.getPropertyValue('--bg').trim() || getComputedStyle(document.body).backgroundColor;
  const hex = style.getPropertyValue('--oe-hex').trim();

  const size = Math.min(window.innerWidth * 0.72, window.innerHeight * 0.5, 380);
  const left = (window.innerWidth - size) / 2;
  const top = (window.innerHeight - size) / 2;
  const dx = from.left + from.width / 2 - (left + size / 2);
  const dy = from.top + from.height / 2 - (top + size / 2);
  const scale = from.width / size;

  const root = document.createElement('div');
  root.className = 'oe-reveal';
  root.setAttribute('aria-hidden', 'true');
  root.style.cssText = `--oe-reveal-ink:${ink};--oe-reveal-text:${text};--oe-reveal-ground:${ground};${hex ? `--oe-hex:${hex};` : ''}`;
  root.innerHTML = `<div class="oe-reveal-shade"></div>
<div class="oe-reveal-card" style="left:${left}px;top:${top}px;width:${size}px;height:${size}px">
  <div class="oe-reveal-turn">
    <div class="oe-reveal-front"></div>
    <div class="oe-reveal-back"><img alt="" decoding="async"></div>
  </div>
</div>`;
  root.setAttribute('aria-label', label);
  document.body.appendChild(root);
  cell.style.visibility = 'hidden';

  let artReady = false;
  const img = root.querySelector('img')!;
  img.addEventListener('load', () => { artReady = true; img.classList.add('is-in'); }, { once: true });
  img.addEventListener('error', () => { artReady = true; }, { once: true });
  img.crossOrigin = 'anonymous';
  img.src = art;

  const card = root.querySelector<HTMLElement>('.oe-reveal-card')!;
  const turn = root.querySelector<HTMLElement>('.oe-reveal-turn')!;
  const shade = root.querySelector<HTMLElement>('.oe-reveal-shade')!;

  card.animate([
    { transform: `translate(${dx}px,${dy}px) scale(${scale})` },
    { transform: 'translate(0,0) scale(1)' },
  ], { duration: MOVE_MS, easing: EASE, fill: 'both' });
  turn.animate([
    { transform: 'rotateY(0deg)' },
    { transform: 'rotateY(180deg)' },
  ], { duration: MOVE_MS, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'both' });
  shade.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 620, easing: 'ease-out', fill: 'both' });

  const started = performance.now();
  // The card page loads on demand, so it may take a moment to appear. The
  // lifted card stays fully in place until the entrance is on screen, then
  // fades over it.
  const finish = () => {
    document.documentElement.setAttribute('data-oe-arrival', '');
    onOpen();
    const opened = performance.now();
    const landed = () => document.querySelector('.oracle-entrance-portal, [data-oracle-reader]');
    const check = () => {
      if (landed() || performance.now() - opened > 2500) requestAnimationFrame(() => requestAnimationFrame(recede));
      else window.setTimeout(check, 40);
    };
    check();
  };
  const recede = () => {
    shade.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 400, easing: 'ease-out', fill: 'both' });
    const out = card.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.9)' }], { duration: 800, delay: 300, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' });
    const cleanup = () => { root.remove(); cell.style.visibility = ''; active = false; };
    out.onfinish = cleanup;
    window.setTimeout(cleanup, 1500);
    // The lead must stay while the entrance plays: changing it mid-way would
    // shift its timings. It goes once the entrance has gone.
    const release = window.setInterval(() => {
      if (!document.querySelector('.oracle-entrance-portal') || performance.now() - started > 60000) {
        document.documentElement.removeAttribute('data-oe-arrival');
        window.clearInterval(release);
      }
    }, 500);
  };
  const wait = () => {
    const elapsed = performance.now() - started;
    if (elapsed >= MOVE_MS + HOLD_MAX_MS || (artReady && elapsed >= MOVE_MS + HOLD_MIN_MS)) finish();
    else window.setTimeout(wait, 40);
  };
  window.setTimeout(wait, MOVE_MS + HOLD_MIN_MS);
}
