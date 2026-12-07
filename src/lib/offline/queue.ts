import AsyncStorage from '@react-native-async-storage/async-storage';

import { apiRequest, ApiError } from '@/lib/api/client';
import { isLocalUri, uploadImage } from '@/lib/upload';

const STORAGE_KEY = 'fleetops.driver.outbox';
const MAX_ATTEMPTS = 5;

export type OutboxKind =
  | 'dvir'
  | 'pod'
  | 'fuel'
  | 'damage'
  | 'incident'
  | 'odometer'
  | 'trip';

export interface OutboxItem {
  id: string;
  kind: OutboxKind;
  /** Human label shown on the sync banner, e.g. `DVIR Pre-Trip`. */
  label: string;
  path: string;
  method: 'POST';
  body: unknown;
  /** Call that must run first (e.g. start a task before submitting its POD). */
  prelude?: { path: string; method: 'POST'; body: unknown };
  createdAt: string;
  attempts: number;
  lastError?: string;
}

type Listener = (items: OutboxItem[]) => void;

let items: OutboxItem[] = [];
let loaded = false;
let flushing = false;
const listeners = new Set<Listener>();

function emit() {
  for (const listener of listeners) listener(items);
}

async function persist() {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export async function loadOutbox(): Promise<OutboxItem[]> {
  if (loaded) return items;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    items = raw ? (JSON.parse(raw) as OutboxItem[]) : [];
  } catch {
    items = [];
  }
  loaded = true;
  emit();
  return items;
}

export function subscribeOutbox(listener: Listener): () => void {
  listeners.add(listener);
  listener(items);
  return () => listeners.delete(listener);
}

export function getOutbox(): OutboxItem[] {
  return items;
}

export async function enqueue(input: Omit<OutboxItem, 'id' | 'createdAt' | 'attempts'>) {
  await loadOutbox();
  const item: OutboxItem = {
    ...input,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    attempts: 0,
  };
  items = [item, ...items];
  await persist();
  emit();
  return item;
}

async function remove(id: string) {
  items = items.filter((entry) => entry.id !== id);
  await persist();
  emit();
}

async function markFailed(id: string, message: string) {
  items = items.map((entry) =>
    entry.id === id ? { ...entry, attempts: entry.attempts + 1, lastError: message } : entry,
  );
  await persist();
  emit();
}

/**
 * Uploads every local evidence URI inside a queued body, so a form submitted
 * offline can still replay once the network returns. Server paths are kept
 * as-is, which also makes a retry after a partial upload idempotent.
 */
async function uploadEvidence(value: unknown, prefix: string): Promise<unknown> {
  if (typeof value === 'string') {
    return isLocalUri(value) ? uploadImage(value, prefix) : value;
  }
  if (Array.isArray(value)) {
    const resolved: unknown[] = [];
    for (const entry of value) resolved.push(await uploadEvidence(entry, prefix));
    return resolved;
  }
  if (value && typeof value === 'object') {
    const resolved: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      resolved[key] = await uploadEvidence(entry, prefix);
    }
    return resolved;
  }
  return value;
}

/** DVIR stores per-item evidence inside `checklistJson`, not only `photoPaths`. */
async function uploadDvirEvidence(body: Record<string, unknown>): Promise<Record<string, unknown>> {
  if (typeof body.checklistJson !== 'string') return uploadEvidence(body, 'dvir') as Promise<Record<string, unknown>>;

  let entries: { photoPath?: string | null }[];
  try {
    entries = JSON.parse(body.checklistJson) as { photoPath?: string | null }[];
  } catch {
    return uploadEvidence(body, 'dvir') as Promise<Record<string, unknown>>;
  }

  for (const entry of entries) {
    if (entry.photoPath && isLocalUri(entry.photoPath)) {
      entry.photoPath = await uploadImage(entry.photoPath, 'dvir');
    }
  }

  return {
    ...body,
    photoPaths: entries.map((entry) => entry.photoPath).filter(Boolean),
    checklistJson: JSON.stringify(entries),
  };
}

async function resolveEvidence(item: OutboxItem): Promise<unknown> {
  if (item.kind === 'dvir' && item.body && typeof item.body === 'object' && !Array.isArray(item.body)) {
    return uploadDvirEvidence(item.body as Record<string, unknown>);
  }
  return uploadEvidence(item.body, item.kind);
}

/**
 * Flush the queue oldest-first. Items that fail with a 4xx (except 408/429) are
 * dropped — retrying a validation error forever would block the queue.
 * Returns the number of items still pending.
 */
export async function flushOutbox(): Promise<number> {
  if (flushing) return items.length;
  await loadOutbox();
  if (!items.length) return 0;

  flushing = true;
  try {
    const pending = [...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    for (const item of pending) {
      try {
        if (item.prelude) {
          try {
            await apiRequest(item.prelude.path, {
              method: item.prelude.method,
              body: item.prelude.body,
            });
          } catch (error) {
            // 409 means the object already reached the desired state.
            if (!(error instanceof ApiError && error.status === 409)) throw error;
          }
        }
        const body = await resolveEvidence(item);
        await apiRequest(item.path, { method: item.method, body });
        await remove(item.id);
      } catch (error) {
        const apiError = error as ApiError;
        const isAuthFailure =
          apiError instanceof ApiError && (apiError.status === 401 || apiError.status === 403);
        const permanent =
          apiError instanceof ApiError &&
          apiError.status >= 400 &&
          apiError.status < 500 &&
          apiError.status !== 401 &&
          apiError.status !== 403 &&
          apiError.status !== 408 &&
          apiError.status !== 429;
        if (isAuthFailure) {
          // Keep the evidence: the session can be restored by logging in again.
          await markFailed(item.id, apiError.message ?? 'Sesi berakhir');
          break;
        }
        if (permanent || item.attempts + 1 >= MAX_ATTEMPTS) {
          await remove(item.id);
        } else {
          await markFailed(item.id, apiError.message ?? 'Gagal mengirim');
          // Network is still down — stop this pass.
          if (!apiError.status) break;
        }
      }
    }
  } finally {
    flushing = false;
  }
  return items.length;
}

export async function clearOutbox() {
  items = [];
  await persist();
  emit();
}
