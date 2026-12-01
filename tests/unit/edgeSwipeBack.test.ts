import { describe, expect, it } from 'vitest';
import { isEdgeSwipeBack } from '../../hooks/useEdgeSwipeBack';

describe('edge swipe back', () => {
  it('goes back on a swipe in from the left edge', () => {
    expect(isEdgeSwipeBack(8, 300, 140, 310)).toBe(true);
  });
  it('ignores a swipe that starts away from the edge', () => {
    expect(isEdgeSwipeBack(60, 300, 220, 300)).toBe(false);
  });
  it('ignores a short nudge', () => {
    expect(isEdgeSwipeBack(8, 300, 50, 300)).toBe(false);
  });
  it('ignores a scroll that starts at the edge', () => {
    expect(isEdgeSwipeBack(8, 300, 90, 420)).toBe(false);
  });
  it('ignores a swipe toward the edge', () => {
    expect(isEdgeSwipeBack(20, 300, 0, 300)).toBe(false);
  });
});
