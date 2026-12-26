import { getCollection, type CollectionEntry } from 'astro:content'
import { img } from '../../../utils/media'

export type Article = CollectionEntry<'articles'>

/** Published articles, newest first. Drafts never leave the build machine. */
export async function getPublishedArticles(): Promise<Article[]> {
  const articles = await getCollection('articles', ({ data }) => !data.draft)
  return articles.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf())
}

// ───────────────────────── presentation layer ─────────────────────────
// Recreates the design's `renderVals()` logic so the Library landing and the
// Reading Room share one source of truth for covers, tints, plates and meta.

/** Project-owned Cloudflare media URL, a square unless `square` is false. It goes
 *  through the app's own img(), which rounds to a size the media worker serves:
 *  a size off its list comes back as the full original, about 590 KB. */
export function cloud(id: string, w: number, square = true): string {
  return img(id, { w, h: square ? w : undefined, gravity: 'center' })
}

const cloudSet = (id: string, widths: number[], square = true): string =>
  widths.map((w) => `${cloud(id, w, square)} ${w}w`).join(', ')

/** Deck plates used as elegant fallbacks when an article has no cover set. */
const FALLBACK_COVERS = [
  '1_o8tafh', '29_lhj3ug', '11_rtesiu', '46_hqh9va', '45_xjnohi',
  '5_egctcj', '2_kvndyq', '60_eoiule', '30_fp8gza', '56_boey2k',
]

export const FIELDS = [
  'Foundations',
  'Creation Stories',
  'Traditions',
  'Symbolism & Geometry',
  'History',
] as const

/** Tab definitions: short label, the field value it filters to, and the URL slug. */
export const TABS: { label: string; value: string; slug: string }[] = [
  { label: 'All', value: 'All', slug: '' },
  { label: 'Foundations', value: 'Foundations', slug: 'foundations' },
  { label: 'Creation Stories', value: 'Creation Stories', slug: 'creation-stories' },
  { label: 'Traditions', value: 'Traditions', slug: 'traditions' },
  { label: 'Geometry', value: 'Symbolism & Geometry', slug: 'geometry' },
  { label: 'History', value: 'History', slug: 'history' },
]

export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']

// Quiet per-field hue, blended ~22% toward the base accent so it stays bronze-family.
const HUE: Record<string, string> = {
  Foundations: '#caa14a',
  'Creation Stories': '#ba8b52',
  Traditions: '#c2742f',
  'Symbolism & Geometry': '#5f9a86',
  History: '#b85c3c',
}

/** Blend two hex colors. t = amount toward b. Concrete hex, no color-mix dependency. */
export function mix(a: string, b: string, t: number): string {
  const p = (h: string) => {
    h = h.replace('#', '')
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
  }
  const [r1, g1, b1] = p(a)
  const [r2, g2, b2] = p(b)
  const m = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, '0')
  return `#${m(r1, r2)}${m(g1, g2)}${m(b1, b2)}`
}

const ACCENT = '#c4a878'

/** Per-field accent tint, robust real hex (theme-independent). */
export function fieldTint(field: string): string {
  return mix(ACCENT, HUE[field] || ACCENT, 0.22)
}

/** Slug for a field's category page, e.g. "Symbolism & Geometry" -> "geometry". */
export function fieldSlug(field: string): string {
  return (TABS.find(t => t.value === field) || { slug: '' }).slug
}

/** ~200 wpm reading estimate from the rendered body length. */
export function estimateRead(body: string): string {
  const words = body.trim().split(/\s+/).filter(Boolean).length
  return `${Math.max(1, Math.round(words / 200))} min`
}

export interface ArticleView {
  id: string
  title: string
  description: string
  field: string
  culture: string
  tags: string[]
  coverAlt: string
  coverCaption: string
  coverCredit: string
  author?: string
  authorUrl?: string
  cover: string // square cover for rows/medallions/related
  /** The same square at smaller served sizes; absent for a cover of its own. */
  coverSet?: string
  coverWide: string // landscape cover for spotlight/figure
  heroWide: string // large landscape for hero
  heroSet?: string
  read: string
  date: string
  dateShort: string
  plate: string
  tint: string
  spotlight: boolean
}

const DATE_LONG = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' })

/** Decorate a raw article entry into the view-model the design templates expect. */
export function toView(article: Article, index: number): ArticleView {
  const d = article.data
  const field = d.field || 'Foundations'
  const coverId = d.cover || FALLBACK_COVERS[index % FALLBACK_COVERS.length]
  const read = estimateRead(article.body ?? '')
  return {
    id: article.id,
    title: d.title,
    description: d.description,
    field,
    culture: d.culture || 'Universal',
    tags: d.tags,
    coverAlt: d.coverAlt || '',
    coverCaption: d.coverCaption || '',
    coverCredit: d.coverCredit || '',
    author: d.author?.trim() || undefined,
    authorUrl: d.authorUrl || undefined,
    cover: d.coverImage || cloud(coverId, 560),
    coverSet: d.coverImage ? undefined : cloudSet(coverId, [280, 400, 560]),
    coverWide: d.coverImage || cloud(coverId, 900, false),
    heroWide: d.coverImage || cloud(coverId, 1600, false),
    heroSet: d.coverImage ? undefined : cloudSet(coverId, [640, 900, 1200, 1600], false),
    read,
    date: DATE_LONG.format(d.pubDate),
    dateShort: DATE_LONG.format(d.pubDate),
    plate: String(coverId.split('_')[0]).padStart(2, '0'),
    tint: fieldTint(field),
    spotlight: d.spotlight,
  }
}
