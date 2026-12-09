interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const inflightRequests = new Map<string, Promise<unknown>>();

export const CACHE_TTL = {
  SCHOOLS: 60_000, // 60 detik
  SANTRI: 20_000, // 20 detik
  KASIR: 30_000, // 30 detik
  PRODUCTS: 30_000, // 30 detik
  TRANSACTIONS: 15_000, // 15 detik
  LOGS: 20_000, // 20 detik
} as const;

/**
 * Mengambil data dengan in-memory TTL cache + deduplikasi request paralel
 * untuk menghemat bandwidth dan mencegah duplicate network calls.
 */
export async function cachedQuery<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>,
  forceRefresh = false
): Promise<T> {
  const now = Date.now();

  if (!forceRefresh) {
    const cached = memoryCache.get(key) as CacheEntry<T> | undefined;
    if (cached && cached.expiresAt > now) {
      return cached.data;
    }
  }

  const existingInflight = inflightRequests.get(key) as
    | Promise<T>
    | undefined;
  if (existingInflight) {
    return existingInflight;
  }

  const request = fetcher()
    .then((data) => {
      memoryCache.set(key, {
        data,
        expiresAt: Date.now() + ttlMs,
      });
      return data;
    })
    .finally(() => {
      inflightRequests.delete(key);
    });

  inflightRequests.set(key, request);
  return request;
}

/**
 * Menghapus cache berdasarkan prefix key setelah terjadi mutasi (insert/update/delete).
 */
export function invalidateCachePrefix(prefix: string): void {
  for (const key of memoryCache.keys()) {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key);
    }
  }
}

export function clearAllCache(): void {
  memoryCache.clear();
  inflightRequests.clear();
}
