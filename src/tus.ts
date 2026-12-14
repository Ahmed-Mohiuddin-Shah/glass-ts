import * as tus from "tus-js-client";
import { GlassError } from "./errors.js";
import type { GlassHttp } from "./client.js";
import {
  rememberInFlight,
  rememberSuccess,
  resolveUploadTarget,
  type UploadSessionEntry,
} from "./browser/uploadSession.js";

export type TusUploadOptions = {
  prismId: string;
  file: Blob | File | Uint8Array | Buffer;
  title?: string;
  metadata?: Record<string, unknown>;
  storageClass?: string;
  filename?: string;
  fileExtension?: string;
  /** When set, upload targets this object id. */
  objectId?: string;
  /** Overwrite a ready object (requires objectId). */
  replace?: boolean;
  /** Optional SHA-256 hex; server verifies on finish when provided. */
  checksum?: string;
  /**
   * Stable app key (e.g. "avatar"). Same key + new file → replace stored objectId.
   * Also used as localStorage session key.
   */
  clientKey?: string;
  /** Persist/resume via browser localStorage (default true in browsers). */
  useSessionStore?: boolean;
  onProgress?: (bytesSent: number, bytesTotal: number) => void;
};

export type TusUploadResult = {
  object_id: string;
  size: number;
  file_extension: string | null;
  created: boolean;
};

export type TusUploadHandle = {
  promise: Promise<TusUploadResult>;
  abort: (shouldTerminate?: boolean) => Promise<void>;
};

/** tus-js-client accepts Blob/File in browsers; Node needs Buffer/Readable. */
function isNodeRuntime(): boolean {
  return typeof window === "undefined" && typeof Buffer !== "undefined";
}

function toUploadSource(
  file: Blob | File | Uint8Array | Buffer,
  filename?: string,
): Blob | File | Buffer {
  if (typeof Blob !== "undefined" && file instanceof Blob) {
    if (isNodeRuntime()) {
      throw new TypeError(
        "Blob uploads in Node are unsupported; pass Uint8Array or Buffer",
      );
    }
    return file;
  }
  let bytes: Uint8Array;
  if (typeof Buffer !== "undefined" && Buffer.isBuffer(file)) {
    bytes = file;
  } else if (file instanceof Uint8Array) {
    bytes = file;
  } else {
    throw new TypeError("unsupported upload source");
  }
  if (isNodeRuntime()) {
    return Buffer.from(bytes);
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy]);
  if (filename !== undefined && typeof File !== "undefined") {
    return new File([blob], filename);
  }
  return blob;
}

function uploadSize(source: Blob | File | Buffer): number {
  if (typeof Blob !== "undefined" && source instanceof Blob) return source.size;
  return (source as Buffer).length;
}

/** Extract object UUID from TUS Location (`…/files/{uuid}`). */
export function objectIdFromLocation(location: string): string {
  const cleaned = location.replace(/\/+$/, "");
  const parts = cleaned.split("/");
  const id = parts[parts.length - 1] ?? "";
  if (!id) {
    throw new GlassError(
      500,
      "missing upload location",
      "missing upload location",
    );
  }
  return id;
}

/**
 * Upload via TUS at `{baseUrl}/files/`.
 * Resumes prior uploads when possible; optional clientKey ties replace to localStorage.
 */
export function tusUpload(
  http: GlassHttp,
  input: TusUploadOptions,
): Promise<TusUploadResult> {
  return tusUploadHandle(http, input).promise;
}

/** Same as tusUpload but exposes abort(). */
export function tusUploadHandle(
  http: GlassHttp,
  input: TusUploadOptions,
): TusUploadHandle {
  const source = toUploadSource(input.file, input.filename);
  const useStore =
    input.useSessionStore !== false &&
    typeof globalThis !== "undefined" &&
    "localStorage" in globalThis;
  let objectId = input.objectId;
  let replace = Boolean(input.replace);
  let clientKey = input.clientKey?.trim() || "";
  let session: UploadSessionEntry | null = null;
  if (useStore && typeof Blob !== "undefined" && source instanceof Blob) {
    const resolved = resolveUploadTarget({
      prismId: input.prismId,
      file: source,
      ...(input.clientKey !== undefined ? { clientKey: input.clientKey } : {}),
      ...(input.objectId !== undefined ? { objectId: input.objectId } : {}),
      ...(input.replace !== undefined ? { replace: input.replace } : {}),
    });
    clientKey = resolved.clientKey;
    session = resolved.session;
    if (!objectId && resolved.objectId) {
      objectId = resolved.objectId;
      replace = resolved.replace;
    } else if (objectId && input.replace === undefined && resolved.replace) {
      replace = true;
    }
  }
  const meta: Record<string, string> = {
    prism_id: input.prismId,
  };
  if (input.title !== undefined) meta["title"] = input.title;
  if (input.metadata !== undefined)
    meta["metadata"] = JSON.stringify(input.metadata);
  if (input.storageClass !== undefined)
    meta["storage_class"] = input.storageClass;
  const filename =
    input.filename ??
    (typeof File !== "undefined" && source instanceof File
      ? source.name
      : undefined);
  if (filename) meta["filename"] = filename;
  if (input.fileExtension !== undefined) meta["filetype"] = input.fileExtension;
  if (input.checksum !== undefined)
    meta["checksum"] = input.checksum.toLowerCase();
  if (objectId !== undefined) meta["object_id"] = objectId;
  if (replace) meta["replace"] = "1";
  const endpoint = http.url("/files/");
  const headers = http.authHeaders();
  const size = uploadSize(source);
  let upload!: tus.Upload;
  const promise = new Promise<TusUploadResult>((resolve, reject) => {
    let resolvedId = objectId ?? "";
    upload = new tus.Upload(source, {
      endpoint,
      headers,
      metadata: meta,
      retryDelays: [0, 1000, 3000, 5000],
      removeFingerprintOnSuccess: true,
      onProgress(bytesSent, bytesTotal) {
        input.onProgress?.(bytesSent, bytesTotal);
      },
      onError(error) {
        const status = (
          error as { originalResponse?: { getStatus?: () => number } }
        ).originalResponse?.getStatus?.();
        if (status === 409) {
          reject(
            new GlassError(
              409,
              error.message,
              "concurrent upload or object exists",
            ),
          );
          return;
        }
        if (status === 507) {
          reject(new GlassError(507, error.message, "insufficient storage"));
          return;
        }
        if (status === 503) {
          reject(new GlassError(503, error.message, "standby read-only"));
          return;
        }
        reject(error);
      },
      onAfterResponse(_req, res) {
        const loc = res.getHeader("Location");
        if (loc) {
          try {
            resolvedId = objectIdFromLocation(loc);
            if (useStore && clientKey && source instanceof Blob) {
              rememberInFlight(
                clientKey,
                input.prismId,
                source,
                resolvedId,
                upload.url ?? loc,
              );
            }
          } catch {
            /* ignore */
          }
        }
      },
      onSuccess() {
        if (!resolvedId && upload.url) {
          resolvedId = objectIdFromLocation(upload.url);
        }
        if (useStore && clientKey && resolvedId && source instanceof Blob) {
          rememberSuccess(clientKey, input.prismId, source, resolvedId);
        }
        const ext =
          input.fileExtension ??
          (filename?.includes(".") ? (filename.split(".").pop() ?? null) : null);
        resolve({
          object_id: resolvedId,
          size,
          file_extension: ext ?? null,
          created: !replace,
        });
      },
    });
    const start = () => {
      if (useStore && clientKey && source instanceof Blob) {
        rememberInFlight(
          clientKey,
          input.prismId,
          source,
          resolvedId || objectId,
          session?.tusUrl ?? upload.url ?? undefined,
        );
      }
      upload.start();
    };
    upload
      .findPreviousUploads()
      .then((prev) => {
        if (prev.length > 0) {
          upload.resumeFromPreviousUpload(prev[0]!);
        }
        start();
      })
      .catch(() => start());
  });
  return {
    promise,
    abort: async (shouldTerminate = true) => {
      await upload.abort(shouldTerminate);
    },
  };
}
