/* Pinch to look closer at any picture, the way most photo apps do it: two
   fingers on an image lift a copy of it above the page and it follows the
   pinch; let go and it settles back into place. The page itself never zooms,
   and one finger still scrolls as normal (Adrian, 2026-12-12: someone handed
   the site tried to zoom into the art straight away and could not).

   One listener on the document covers every image, including ones added
   later. Small images (icons, glyphs) are left alone. */
import './pinchPeek.css';

const MIN_SIZE = 120;
const MAX_SCALE = 5;

const distance = (a: Touch, b: Touch) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
const middle = (a: Touch, b: Touch) => ({ x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 });

function pictureAt(touch: Touch): HTMLImageElement | null {
  const hit = document.elementsFromPoint(touch.clientX, touch.clientY);
  for (const el of hit) {
    if (el instanceof HTMLImageElement) {
      const r = el.getBoundingClientRect();
      if (r.width >= MIN_SIZE && r.height >= MIN_SIZE && el.complete && el.naturalWidth > 0) return el;
      return null;
    }
  }
  return null;
}

export function installPinchPeek() {
  if (typeof window === 'undefined' || (window as any).__pinchPeek) return;
  (window as any).__pinchPeek = true;

  let session: null | {
    img: HTMLImageElement;
    root: HTMLDivElement;
    copy: HTMLImageElement;
    startDistance: number;
    startMiddle: { x: number; y: number };
    scale: number;
    shift: { x: number; y: number };
  } = null;

  const begin = (event: TouchEvent) => {
    if (session || event.touches.length !== 2) return;
    const [a, b] = [event.touches[0], event.touches[1]];
    const img = pictureAt(a) ?? pictureAt(b);
    if (!img) return;
    event.preventDefault();
    const rect = img.getBoundingClientRect();
    const style = getComputedStyle(img);
    const mid = middle(a, b);
    const root = document.createElement('div');
    root.className = 'pinch-peek';
    root.setAttribute('aria-hidden', 'true');
    const copy = document.createElement('img');
    copy.src = img.currentSrc || img.src;
    copy.alt = '';
    copy.style.cssText = `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px;object-fit:${style.objectFit};object-position:${style.objectPosition};transform-origin:${mid.x - rect.left}px ${mid.y - rect.top}px`;
    root.appendChild(copy);
    document.body.appendChild(root);
    img.style.visibility = 'hidden';
    session = { img, root, copy, startDistance: Math.max(1, distance(a, b)), startMiddle: mid, scale: 1, shift: { x: 0, y: 0 } };
  };

  const move = (event: TouchEvent) => {
    if (!session) return;
    event.preventDefault();
    if (event.touches.length < 2) return;
    const [a, b] = [event.touches[0], event.touches[1]];
    const mid = middle(a, b);
    session.scale = Math.min(MAX_SCALE, Math.max(1, distance(a, b) / session.startDistance));
    session.shift = { x: mid.x - session.startMiddle.x, y: mid.y - session.startMiddle.y };
    session.copy.style.transform = `translate(${session.shift.x}px,${session.shift.y}px) scale(${session.scale})`;
    session.root.style.setProperty('--pinch-dim', String(Math.min(1, (session.scale - 1) * 1.5)));
  };

  const end = (event: TouchEvent) => {
    if (!session || event.touches.length >= 2) return;
    const { img, root, copy } = session;
    session = null;
    root.classList.add('is-settling');
    copy.style.transform = 'none';
    root.style.setProperty('--pinch-dim', '0');
    const done = () => { root.remove(); img.style.visibility = ''; };
    copy.addEventListener('transitionend', done, { once: true });
    window.setTimeout(done, 450);
  };

  document.addEventListener('touchstart', begin, { passive: false, capture: true });
  document.addEventListener('touchmove', move, { passive: false, capture: true });
  document.addEventListener('touchend', end, { capture: true });
  document.addEventListener('touchcancel', end, { capture: true });
  // Safari's own page zoom gesture, while a picture is being pinched.
  document.addEventListener('gesturestart', (event) => { if (session) event.preventDefault(); }, { passive: false } as AddEventListenerOptions);
  document.addEventListener('gesturechange', (event) => { if (session) event.preventDefault(); }, { passive: false } as AddEventListenerOptions);
}
