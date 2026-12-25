import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderSystemsBody } from '../../scripts/systemsPageBody';

describe('the words in the prerendered Systems page', () => {
  it('carries every paragraph of the live page, without its styling', () => {
    const html = renderSystemsBody().replace(/&#x27;/g, "'");
    const source = readFileSync('components/OracleSystems.tsx', 'utf8');
    const paragraphs = [...source.matchAll(/<p(?: className="[^"]*")?>([^<{]+)<\/p>/g)].map((m) => m[1].trim()).filter((text) => text.length > 40);
    expect(paragraphs.length).toBeGreaterThan(10);
    for (const paragraph of paragraphs) expect(html).toContain(paragraph);
    expect(html.match(/<h1>/g)).toHaveLength(1);
    expect(html.match(/<h2>/g)).toHaveLength(3);
    expect(html).toContain('href="/universal-language"');
    expect(html).not.toMatch(/class=|data-card-place|undefined/);
  });
});
