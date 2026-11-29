import { ENV } from '@/config/env';

/**
 * Protokol HTTP client standar untuk komunikasi Frontend React <-> Backend Next.js API.
 * Saat ini layanan masih memanggil Supabase langsung, tetapi seluruh kontrak endpoint
 * sudah disiapkan di sini agar migrasi ke Next.js `/api/*` tinggal mengaktifkan flag
 * `ENV.USE_BACKEND_API` atau mengganti implementasi di folder `src/services/*`.
 */
export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${ENV.API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    credentials: 'include',
    ...options,
  });

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({}));
    throw new Error(errorBody?.message || `HTTP Error ${response.status}`);
  }

  return response.json() as Promise<T>;
}
