import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

/**
 * Swipe in from the left edge to go back, for the site saved to the home screen.
 * Safari and the Oracle iPhone app already do this themselves; a home-screen
 * web app has no back button and no back swipe, so this gives it one.
 */

/** How close to the left edge a swipe must start, in CSS pixels. */
export const EDGE_START = 24;
/** How far across it must travel before it counts. */
export const MIN_TRAVEL = 70;

export function isEdgeSwipeBack(startX: number, startY: number, endX: number, endY: number): boolean {
  const dx = endX - startX;
  const dy = Math.abs(endY - startY);
  return startX <= EDGE_START && dx >= MIN_TRAVEL && dy < dx / 2;
}

function isHomeScreenApp(): boolean {
  try {
    if ((navigator as Navigator & { standalone?: boolean }).standalone === true) return true;
    return window.matchMedia?.('(display-mode: standalone)').matches ?? false;
  } catch {
    return false;
  }
}

/** react-router keeps its own position in history.state.idx; 0 means this is the first screen. */
function canGoBack(): boolean {
  const idx = (window.history.state as { idx?: number } | null)?.idx;
  return typeof idx === 'number' && idx > 0;
}

export function useEdgeSwipeBack(): void {
  const navigate = useNavigate();
  useEffect(() => {
    if (!isHomeScreenApp()) return;
    let start: { x: number; y: number } | null = null;
    const onStart = (e: TouchEvent) => {
      const t = e.touches[0];
      start = e.touches.length === 1 && t.clientX <= EDGE_START ? { x: t.clientX, y: t.clientY } : null;
    };
    const onEnd = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      if (start && t && isEdgeSwipeBack(start.x, start.y, t.clientX, t.clientY) && canGoBack()) navigate(-1);
      start = null;
    };
    const onCancel = () => { start = null; };
    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchend', onEnd, { passive: true });
    window.addEventListener('touchcancel', onCancel, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onCancel);
    };
  }, [navigate]);
}
