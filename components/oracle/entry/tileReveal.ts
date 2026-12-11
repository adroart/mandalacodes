/* One tap on a deck tile opens the card. On the way, the tile lifts out of the
   deck, turns over as it comes to the middle of the screen, shows its art, and
   dissolves into the card's own entrance. The deck fades to the page colour
   behind it, so the entrance appears out of the same dark (or light) ground.

   The lifted card is a copy laid over the page, not the tile itself, so the
   deck's layout never moves. It lives on the body and outlasts the route
   change: navigation happens while the art is still showing, and the copy
   fades out over the entrance as it begins. */

const MOVE_MS = 720;
// The art is fetched the moment the tile is tapped. A card whose art has never
// been asked for can take most of a second to be made, so the reveal holds a
// little longer for it, but never more than this.
const HOLD_MIN_MS = 260;
const HOLD_MAX_MS = 900;
const FADE_MS = 640;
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
  const ink = style.getPropertyValue('--ink3').trim() || '#8a7a5e';
  const text = style.getPropertyValue('--ink').trim() || ink;
  const ground = style.getPropertyValue('--bg').trim() || getComputedStyle(document.body).backgroundColor || '#15110e';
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
  <div class="oe-reveal-name"></div>
</div>`;
  root.querySelector<HTMLElement>('.oe-reveal-name')!.textContent = label;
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
  const name = root.querySelector<HTMLElement>('.oe-reveal-name')!;

  // The card travels on a slight arc: it rises a little towards the viewer
  // half way, then settles at full size.
  card.animate([
    { transform: `translate(${dx}px,${dy}px) scale(${scale})` },
    { transform: `translate(${dx * 0.35}px,${dy * 0.35}px) scale(${Math.min(1.06, scale + (1 - scale) * 0.75)})`, offset: 0.6 },
    { transform: 'translate(0,0) scale(1)' },
  ], { duration: MOVE_MS, easing: EASE, fill: 'both' });
  turn.animate([
    { transform: 'rotateY(0deg)' },
    { transform: 'rotateY(180deg)' },
  ], { duration: MOVE_MS, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'both' });
  shade.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MOVE_MS * 0.8, easing: 'ease-out', fill: 'both' });
  name.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: MOVE_MS - 160, easing: EASE, fill: 'both' });

  const started = performance.now();
  // The card page loads on demand, so it may take a moment to appear. The
  // lifted card stays fully in place until the entrance is on screen, then
  // fades over it.
  const finish = () => {
    onOpen();
    const opened = performance.now();
    const landed = () => document.querySelector('.oracle-entrance-portal, [data-oracle-reader]');
    const check = () => {
      if (landed() || performance.now() - opened > 2500) requestAnimationFrame(() => requestAnimationFrame(dissolve));
      else window.setTimeout(check, 40);
    };
    check();
  };
  const dissolve = () => {
    const fade = root.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, delay: 220, easing: 'ease-in-out', fill: 'both' });
    card.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }], { duration: FADE_MS + 220, easing: 'ease-in', fill: 'both' });
    const cleanup = () => { root.remove(); cell.style.visibility = ''; active = false; };
    fade.onfinish = cleanup;
    window.setTimeout(cleanup, FADE_MS + 400);
  };
  const wait = () => {
    const elapsed = performance.now() - started;
    if (elapsed >= MOVE_MS + HOLD_MAX_MS || (artReady && elapsed >= MOVE_MS + HOLD_MIN_MS)) finish();
    else window.setTimeout(wait, 40);
  };
  window.setTimeout(wait, MOVE_MS + HOLD_MIN_MS);
}
