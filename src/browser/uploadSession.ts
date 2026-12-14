/** Browser localStorage helpers for resumable uploads + stable object identity. */
const PREFIX = "glass:upload:";

export type UploadSessionEntry = {
  clientKey: string;
  prismId: string;
  objectId?: string;
  tusUrl?: string;
  filename: string;
  size: number;
  lastModified?: number;
  updatedAt: number;
};

function storage(): Storage | null {
  try {
    if (typeof globalThis === "undefined" || !("localStorage" in globalThis)) {
      return null;
    }
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function fingerprintKey(
  prismId: string,
  filename: string,
  size: number,
  lastModified?: number,
): string {
  return `fp:${prismId}|${filename}|${size}|${lastModified ?? 0}`;
}

export function sessionStorageKey(clientKey: string): string {
  return PREFIX + clientKey;
}

export function fileMeta(file: Blob | File): {
  filename: string;
  size: number;
  lastModified?: number;
} {
  const filename =
    typeof File !== "undefined" && file instanceof File && file.name
      ? file.name
      : "blob";
  const lastModified =
    typeof File !== "undefined" && file instanceof File
      ? file.lastModified
      : undefined;
  return {
    filename,
    size: file.size,
    ...(lastModified !== undefined ? { lastModified } : {}),
  };
}

export function getSession(clientKey: string): UploadSessionEntry | null {
  const s = storage();
  if (!s) return null;
  const raw = s.getItem(sessionStorageKey(clientKey));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as UploadSessionEntry;
  } catch {
    return null;
  }
}

export function setSession(entry: UploadSessionEntry): void {
  const s = storage();
  if (!s) return;
  s.setItem(sessionStorageKey(entry.clientKey), JSON.stringify(entry));
}

export function clearSession(clientKey: string): void {
  const s = storage();
  if (!s) return;
  s.removeItem(sessionStorageKey(clientKey));
}

export function clearAllSessions(): void {
  const s = storage();
  if (!s) return;
  const keys: string[] = [];
  for (let i = 0; i < s.length; i++) {
    const k = s.key(i);
    if (k?.startsWith(PREFIX)) keys.push(k);
  }
  for (const k of keys) s.removeItem(k);
}

/**
 * Resolve whether to create or replace based on clientKey / fingerprint.
 * - With clientKey: reuse stored objectId → replace (even if filename changed).
 * - Without: fingerprint from file meta for same-file resume only.
 */
export function resolveUploadTarget(input: {
  prismId: string;
  file: Blob | File;
  clientKey?: string;
  objectId?: string;
  replace?: boolean;
}): {
  clientKey: string;
  objectId?: string;
  replace: boolean;
  session: UploadSessionEntry | null;
} {
  const meta = fileMeta(input.file);
  const clientKey =
    input.clientKey?.trim() ||
    fingerprintKey(input.prismId, meta.filename, meta.size, meta.lastModified);
  if (input.objectId) {
    return {
      clientKey,
      objectId: input.objectId,
      replace: input.replace ?? true,
      session: getSession(clientKey),
    };
  }
  const session = getSession(clientKey);
  if (session?.objectId && session.prismId === input.prismId) {
    return {
      clientKey,
      objectId: session.objectId,
      replace: true,
      session,
    };
  }
  return { clientKey, replace: false, session };
}

export function rememberInFlight(
  clientKey: string,
  prismId: string,
  file: Blob | File,
  objectId?: string,
  tusUrl?: string,
): void {
  const meta = fileMeta(file);
  setSession({
    clientKey,
    prismId,
    ...(objectId !== undefined ? { objectId } : {}),
    ...(tusUrl !== undefined ? { tusUrl } : {}),
    filename: meta.filename,
    size: meta.size,
    ...(meta.lastModified !== undefined
      ? { lastModified: meta.lastModified }
      : {}),
    updatedAt: Date.now(),
  });
}

export function rememberSuccess(
  clientKey: string,
  prismId: string,
  file: Blob | File,
  objectId: string,
): void {
  const meta = fileMeta(file);
  setSession({
    clientKey,
    prismId,
    objectId,
    filename: meta.filename,
    size: meta.size,
    ...(meta.lastModified !== undefined
      ? { lastModified: meta.lastModified }
      : {}),
    updatedAt: Date.now(),
  });
}
