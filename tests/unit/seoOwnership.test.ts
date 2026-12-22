import { describe, expect, it } from 'vitest';
import { isChildOwnedPath, resolveSeoConfig } from '../../useSeoMeta';

describe('seo ownership', () => {
  it('leaves card and profile titles to their pages', () => {
    for (const p of ['/universal-language/1', '/universal-language/64', '/profile', '/profile/shared/abc']) expect(isChildOwnedPath(p), p).toBe(true);
    for (const p of ['/universal-language', '/about', '/wall/UL-1', '/privacy']) expect(isChildOwnedPath(p), p).toBe(false);
  });
  it('titles the two closed entrances', () => {
    expect(resolveSeoConfig('/make').title).toBe('Have a Piece Made · Mandala Codes');
    expect(resolveSeoConfig('/atlas/claim').title).toBe('Your Physical Piece · Mandala Codes');
  });
  it('titles the wall, privacy and terms', () => {
    expect(resolveSeoConfig('/wall/UL-1').title).toBe('Intention wall · Mandala Codes');
    expect(resolveSeoConfig('/privacy').title).toBe('Privacy · Mandala Codes');
    expect(resolveSeoConfig('/terms').title).toBe('Terms · Mandala Codes');
  });
});
