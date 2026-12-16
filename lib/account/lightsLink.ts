/** Plate public codes: AR- then eight characters without 0, 1, I, O. */
const PLATE_CODE = /^AR-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/;

/** The Lightweaver "Your pieces" page with this piece in view, or null. */
export function lightsUrl(publicCode: unknown): string | null {
  if (typeof publicCode !== 'string' || !PLATE_CODE.test(publicCode)) return null;
  return `https://led.mandalacodes.com/#screen=pieces&plate=${publicCode}`;
}
