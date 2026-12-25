import type { CatalogKind, CatalogStatus } from '../types';

/** The PUBLIC projection of an entry — the exact GET shape. NEVER keeperEmail,
 *  NEVER notes; price + acquireUrl ONLY when the piece is 'available'. */
export interface PublicCatalogEntry {
  id: string;
  title: string;
  kind: CatalogKind;
  series?: string;
  year?: string;
  dimensions?: string;
  material?: string;
  coverImage?: string;
  images?: string[];
  status: CatalogStatus;
  cityId?: string;
  price?: number;
  acquireUrl?: string;
}
