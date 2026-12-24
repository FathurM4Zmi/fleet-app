import { Platform } from 'react-native';
import { File, UploadType } from 'expo-file-system';
import * as FileSystem from 'expo-file-system/legacy';

import { API_BASE_URL, API_TIMEOUT_MS, UPLOAD_TIMEOUT_MS } from './config';

export class ApiError extends Error {
  readonly status: number;
  readonly detail?: string;
  readonly validation?: Record<string, string[]>;

  constructor(status: number, message: string, detail?: string, validation?: Record<string, string[]>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
    this.validation = validation;
  }

  /** 401/403 need a re-login or a different account, not a retry. */
  get isAuthError() {
    return this.status === 401 || this.status === 403;
  }

  /** Network-level failure (offline, DNS, timeout) — safe to queue and retry. */
  get isNetworkError() {
    return this.status === 0;
  }

  get isConflict() {
    return this.status === 409;
  }
}

export type TokenProvider = () => Promise<string | null>;
export type UnauthorizedHandler = () => void;
/** FRD-MOB-LOGIN-02 — returns true when a new access token was obtained. */
export type RefreshHandler = () => Promise<boolean>;

let tokenProvider: TokenProvider = async () => null;
let unauthorizedHandler: UnauthorizedHandler | null = null;
let refreshHandler: RefreshHandler | null = null;
let refreshing: Promise<boolean> | null = null;

export function setTokenProvider(provider: TokenProvider) {
  tokenProvider = provider;
}

export function setRefreshHandler(handler: RefreshHandler | null) {
  refreshHandler = handler;
}

/**
 * Coalesces concurrent 401s into a single refresh call, so five parallel
 * requests do not each burn a refresh token.
 */
function tryRefresh(): Promise<boolean> {
  if (!refreshHandler) return Promise.resolve(false);
  refreshing ??= refreshHandler().finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/**
 * Registered by `AuthProvider`: a 401 means the stored session is no longer
 * valid, so the app clears it and returns to the login stack.
 */
export function setUnauthorizedHandler(handler: UnauthorizedHandler | null) {
  unauthorizedHandler = handler;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  query?: Record<string, string | number | boolean | undefined | null>;
  signal?: AbortSignal;
  /** Skip the bearer header (login endpoints). */
  anonymous?: boolean;
  /** Overrides `API_TIMEOUT_MS` for calls that must fail fast (auth). */
  timeoutMs?: number;
}

function buildUrl(path: string, query?: RequestOptions['query']) {
  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  if (!query) return url;
  const params = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  return params.length ? `${url}?${params.join('&')}` : url;
}

function parseErrorText(text: string, status: number): ApiError {
  if (!text) {
    return new ApiError(status, `Permintaan gagal (${status}).`);
  }
  try {
    const payload = JSON.parse(text) as {
      title?: string;
      detail?: string;
      message?: string;
      errors?: Record<string, string[]>;
    };
    const message = payload.detail ?? payload.message ?? payload.title ?? `Permintaan gagal (${status}).`;
    return new ApiError(status, message, payload.detail, payload.errors);
  } catch {
    return new ApiError(status, text.slice(0, 200));
  }
}

async function parseError(response: Response): Promise<ApiError> {
  return parseErrorText(await response.text().catch(() => ''), response.status);
}

function notifyUnauthorized(status: number) {
  if (status === 401) unauthorizedHandler?.();
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Maps a native upload response to the stored path, or throws the server error. */
function finishUpload(body: string, status: number): { path: string; url: string } {
  if (status < 200 || status >= 300) throw parseErrorText(body, status);
  return parseUploadResponse(body, status);
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? API_TIMEOUT_MS);
    const abortFromCaller = () => controller.abort();
    options.signal?.addEventListener('abort', abortFromCaller);

    try {
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (options.body !== undefined) headers['Content-Type'] = 'application/json';
      if (!options.anonymous) {
        const token = await tokenProvider();
        if (token) headers.Authorization = `Bearer ${token}`;
      }

      const response = await fetch(buildUrl(path, options.query), {
        method: options.method ?? 'GET',
        headers,
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
        signal: controller.signal,
      });

      if (response.ok) {
        if (response.status === 204) return undefined as T;
        const text = await response.text();
        return (text ? JSON.parse(text) : undefined) as T;
      }

      const error = await parseError(response);

      // FRD-MOB-LOGIN-02 — access token kedaluwarsa: perpanjang sekali lalu ulangi
      // permintaan dengan token baru. Endpoint refresh sendiri memakai `anonymous`,
      // jadi tidak mungkin rekursif.
      if (error.status === 401 && !options.anonymous && attempt === 0 && (await tryRefresh())) {
        continue;
      }

      notifyUnauthorized(error.status);
      throw error;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if ((error as Error)?.name === 'AbortError') {
        throw new ApiError(0, 'Permintaan melebihi batas waktu. Periksa koneksi.');
      }
      throw new ApiError(0, 'Tidak dapat terhubung ke server. Periksa koneksi.');
    } finally {
      clearTimeout(timeout);
      options.signal?.removeEventListener('abort', abortFromCaller);
    }
  }
}

/**
 * Reads the upload response without assuming it is JSON: the contract says
 * `{ path, url }`, but a plain-text path must not be reported as a network
 * failure just because `response.json()` threw.
 */
function parseUploadResponse(text: string, status: number): { path: string; url: string } {
  const body = text.trim();
  if (!body) {
    throw new ApiError(status, 'Server tidak mengembalikan path berkas. Coba unggah lagi.');
  }

  let rawPath: string | undefined;
  let rawUrl: string | undefined;
  try {
    const parsed = JSON.parse(body) as { path?: string; url?: string } | string;
    if (typeof parsed === 'string') {
      rawPath = parsed;
    } else {
      rawPath = parsed.path;
      rawUrl = parsed.url;
    }
  } catch {
    // Plain-text body — some deployments return the stored path directly.
    rawPath = body;
  }

  const storedPath = rawPath?.trim().replace(/^\/+/, '');
  if (!storedPath) {
    throw new ApiError(status, 'Server tidak mengembalikan path berkas. Coba unggah lagi.');
  }
  return { path: storedPath, url: rawUrl ?? `${API_BASE_URL}/${storedPath}` };
}

/**
 * Multipart upload for DVIR / POD / fuel receipt photos.
 * The backend returns the relative path that is stored in `photoPaths`.
 *
 * Uses a dedicated (larger) timeout so a slow mobile connection is not
 * mistaken for a dead server, and the same error mapping as `apiRequest`.
 */
export async function apiUpload(
  path: string,
  file: { uri: string; name: string; type: string },
  field = 'file',
): Promise<{ path: string; url: string }> {
  for (let attempt = 0; ; attempt++) {
    const token = await tokenProvider();
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };

    try {
      return await uploadOnce(path, file, field, headers);
    } catch (error) {
      // Same contract as apiRequest: an expired access token is refreshed once and
      // the upload is retried, so a long form fill does not lose its photo.
      if (error instanceof ApiError && error.status === 401 && attempt === 0 && (await tryRefresh())) {
        continue;
      }
      if (error instanceof ApiError) notifyUnauthorized(error.status);
      throw error;
    }
  }
}

async function uploadOnce(
  path: string,
  file: { uri: string; name: string; type: string },
  field: string,
  headers: Record<string, string>,
): Promise<{ path: string; url: string }> {
  // Native: `fetch` + FormData with a `file://` URI fails with
  // "Network request failed" on the new architecture even when the API is
  // reachable, so the photo goes through expo-file-system's native uploader.
  // The SDK 58 `File.upload` API is tried first; the legacy `uploadAsync`
  // stays as a fallback because it is not registered in every Expo Go build.
  if (Platform.OS !== 'web' && /^(file|content|ph|assets-library):/i.test(file.uri)) {
    const url = `${API_BASE_URL}${path}`;
    const failures: string[] = [];

    try {
      const uploaded = await new File(file.uri).upload(url, {
        httpMethod: 'POST',
        uploadType: UploadType.MULTIPART,
        fieldName: field,
        mimeType: file.type,
        headers,
      });
      return finishUpload(uploaded.body, uploaded.status);
    } catch (error) {
      if (error instanceof ApiError) throw error;
      failures.push(`File.upload: ${messageOf(error)}`);
    }

    try {
      const uploaded = await FileSystem.uploadAsync(url, file.uri, {
        httpMethod: 'POST',
        uploadType: FileSystem.FileSystemUploadType.MULTIPART,
        fieldName: field,
        mimeType: file.type,
        headers,
      });
      return finishUpload(uploaded.body, uploaded.status);
    } catch (error) {
      if (error instanceof ApiError) throw error;
      failures.push(`uploadAsync: ${messageOf(error)}`);
    }

    throw new ApiError(
      0,
      `Tidak dapat mengunggah foto. Periksa koneksi.${__DEV__ ? ` (${API_BASE_URL}) [${failures.join(' | ')}]` : ''}`,
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);

  try {
    const form = new FormData();
    // On web there is no `{ uri, name, type }` shape: FormData would stringify
    // the object. Fetch the blob:/data: URI into a real Blob first.
    if (Platform.OS === 'web') {
      const blob = await (await fetch(file.uri)).blob();
      form.append(field, blob, file.name);
    } else {
      form.append(field, file as unknown as Blob);
    }

    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers,
      body: form,
      signal: controller.signal,
    });

    if (!response.ok) throw await parseError(response);
    return parseUploadResponse(await response.text(), response.status);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if ((error as Error)?.name === 'AbortError') {
      throw new ApiError(0, 'Unggahan melebihi batas waktu. Periksa koneksi lalu coba lagi.');
    }
    throw new ApiError(
      0,
      `Tidak dapat mengunggah foto. Periksa koneksi.${__DEV__ ? ` (${API_BASE_URL}) [fetch: ${messageOf(error)}]` : ''}`,
    );
  } finally {
    clearTimeout(timeout);
  }
}
