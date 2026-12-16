import { describe, expect, it } from 'vitest';
import { lightsUrl } from '../../lib/account/lightsLink';

describe('lightsUrl', () => {
  it('builds the Lightweaver link for a valid plate code', () => {
    expect(lightsUrl('AR-ABCDEFGH')).toBe('https://led.mandalacodes.com/#screen=pieces&plate=AR-ABCDEFGH');
  });

  it('returns null for an invalid code', () => {
    for (const bad of ['AR-ABCDEFG', 'AR-ABCDEFGHJ', 'ar-ABCDEFGH', 'AR-ABCDEFG0', 'AR-ABCDEFGI', 'XX-ABCDEFGH', '', null, undefined, 5]) {
      expect(lightsUrl(bad)).toBeNull();
    }
  });
});
