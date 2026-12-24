import type { WallBucket } from '../../../functions/api/wall/_store';

/** A private bucket in memory that lists and refuses the way R2 does. */
export function memoryWallBucket(listMax = 1000) {
  const objects = new Map<string, { body: string; etag: string; customMetadata?: Record<string, string> }>();
  let writes = 0;
  const bucket: WallBucket = {
    async get(key) {
      const o = objects.get(key);
      return o ? { etag: o.etag, text: async () => o.body } : null;
    },
    async put(key, value, options) {
      const there = objects.get(key);
      if (options?.onlyIf?.etagDoesNotMatch === '*' && there) return null;
      if (options?.onlyIf?.etagMatches && there?.etag !== options.onlyIf.etagMatches) return null;
      const metadataSize = Object.entries(options?.customMetadata ?? {}).reduce((n, [k, v]) => n + k.length + v.length, 0);
      if (metadataSize > 8192) throw new Error('metadata too large');
      objects.set(key, { body: value, etag: `e${++writes}`, customMetadata: options?.customMetadata });
      return {};
    },
    // R2 may answer with fewer than asked when metadata is included; listMax stands in for that.
    async list({ prefix, limit = 1000, startAfter = '' }) {
      const keys = [...objects.keys()].filter((k) => k.startsWith(prefix) && k > startAfter).sort();
      const page = keys.slice(0, Math.min(limit, listMax));
      return {
        objects: page.map((key) => ({ key, customMetadata: objects.get(key)!.customMetadata })),
        truncated: page.length < keys.length,
      };
    },
  };
  return { ...bucket, objects };
}
