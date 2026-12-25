import { describe, expect, it } from 'vitest';
import { onRequestGet } from '../../functions/api/wall/index';
import { LASTING_LINE, LASTING_SINCE, lastingSince } from '../../utils/lastingLine';
import { memoryWallBucket } from './helpers/wallBucket';

describe('telling people their words last', () => {
  it('has a line and a real day together, or neither', () => {
    expect(Boolean(LASTING_LINE)).toBe(Boolean(LASTING_SINCE));
    if (LASTING_SINCE) expect(Number.isFinite(Date.parse(LASTING_SINCE))).toBe(true);
  });

  it('is always said by the wall, because the art site keeps no words without it', async () => {
    const res = await onRequestGet({ request: new Request('https://mandalacodes.com/api/wall'), env: { ORACLE_PRIVATE: memoryWallBucket() } });
    expect(await res.json()).toMatchObject({ ok: true, lastingSince: lastingSince() });
  });
});
