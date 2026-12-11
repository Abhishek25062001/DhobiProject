import { API_URL } from '@/lib/config';
import { getToken } from '@/lib/session';

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

type Options = { method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'; body?: unknown; signal?: AbortSignal };

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function send<T>(path: string, { method = 'GET', body, signal }: Options): Promise<T> {
  const token = await getToken();
  let response: Response;
  try {
    // No X-Session-Mode header: the API then returns the token in the body instead of a cookie.
    response = await fetch(`${API_URL}${path}`, {
      method,
      signal,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Could not reach IndoDhobi. Check your connection and try again.', 0, 'NETWORK');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && token) onUnauthorized?.();
    throw new ApiError(data?.message || 'Something went wrong. Please try again.', response.status, data?.code);
  }
  return data as T;
}

// Reads retry twice on outages, like the website. Orders, payments and uploads are never retried.
export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const attempts = (options.method ?? 'GET') === 'GET' ? 3 : 1;
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await send<T>(path, options);
    } catch (error) {
      const retryable = error instanceof ApiError && (error.status === 0 || error.status === 503);
      if (!retryable || attempt >= attempts || options.signal?.aborted) throw error;
      await wait(800 * attempt);
    }
  }
}
