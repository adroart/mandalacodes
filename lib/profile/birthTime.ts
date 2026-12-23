/**
 * A birth time as people write it: "9:30", "930", "2:30 pm", "14.30", "11:05p".
 * Returns the HH:MM the chart is built from, or null when it cannot be read.
 *
 * An hour on its own ("9") is not accepted without am or pm: a chart needs the
 * minutes, and guessing them would move the fast positions.
 */
export function parseBirthTime(raw: string): string | null {
  const text = raw.trim().toLowerCase();
  const match = /^(?:(\d{1,2})\s*[:.]\s*(\d{2})|(\d{1,2})(\d{2})|(\d{1,2}))\s*(?:([ap])\.?\s*(?:m\.?)?)?$/.exec(text);
  if (!match) return null;
  const half = match[6];
  const bareHour = match[5] !== undefined;
  if (bareHour && !half) return null;
  let hour = Number(match[1] ?? match[3] ?? match[5]);
  const minute = Number(match[2] ?? match[4] ?? 0);
  if (minute > 59 || hour > 23) return null;
  if (half) {
    // "14:30 pm" says the same thing twice; "14:30 am" contradicts itself.
    if (hour > 12) { if (half === 'a') return null; }
    else if (hour === 0) { if (half === 'p') return null; }
    else hour = (hour % 12) + (half === 'p' ? 12 : 0);
  }
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** "14:30" read back in words, so a morning typed for an afternoon is seen. */
export function sayBirthTime(hhmm: string): string {
  const [hour, minute] = hhmm.split(':').map(Number);
  const clock = `${hour % 12 === 0 ? 12 : hour % 12}:${String(minute).padStart(2, '0')}`;
  const part = hour < 5 ? 'at night' : hour < 12 ? 'in the morning' : hour < 18 ? 'in the afternoon' : 'in the evening';
  return `${clock} ${part}`;
}
