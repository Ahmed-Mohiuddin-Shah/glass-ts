import { formatByteRange } from "./checksum.js";
import type { GlassHttp } from "./client.js";
import { tusUpload, tusUploadHandle, type TusUploadHandle } from "./tus.js";
import {
  resolveUploadTarget,
  type UploadSessionEntry,
} from "./browser/uploadSession.js";
import type {
  DownloadOptions,
  ObjectIndexResult,
  ObjectPatchInput,
  ObjectPutBytesInput,
  ObjectUploadInput,
  ObjectUploadResult,
} from "./types.js";

export class ObjectsApi {
  private readonly http: GlassHttp;

  constructor(http: GlassHttp) {
    this.http = http;
  }

  /**
   * Decide create vs replace from clientKey / fingerprint session.
   * Useful before starting an upload UI.
   */
  resolveUploadTarget(input: {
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
    return resolveUploadTarget(input);
  }

  /** TUS upload to `/files/` (new object or replace via clientKey session). */
  async upload(input: ObjectUploadInput): Promise<ObjectUploadResult> {
    return tusUpload(this.http, {
      prismId: input.prismId,
      file: input.file,
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.metadata !== undefined ? { metadata: input.metadata } : {}),
      ...(input.storageClass !== undefined
        ? { storageClass: input.storageClass }
        : {}),
      ...(input.fileExtension !== undefined
        ? { fileExtension: input.fileExtension }
        : {}),
      ...(input.filename !== undefined ? { filename: input.filename } : {}),
      ...(input.id !== undefined ? { objectId: input.id } : {}),
      ...(input.clientKey !== undefined ? { clientKey: input.clientKey } : {}),
      ...(input.checksum !== undefined ? { checksum: input.checksum } : {}),
      ...(input.onProgress !== undefined
        ? { onProgress: input.onProgress }
        : {}),
      ...(input.useSessionStore !== undefined
        ? { useSessionStore: input.useSessionStore }
        : {}),
    });
  }

  /** Same as upload but returns abort handle. */
  uploadHandle(input: ObjectUploadInput): TusUploadHandle {
    return tusUploadHandle(this.http, {
      prismId: input.prismId,
      file: input.file,
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.metadata !== undefined ? { metadata: input.metadata } : {}),
      ...(input.storageClass !== undefined
        ? { storageClass: input.storageClass }
        : {}),
      ...(input.fileExtension !== undefined
        ? { fileExtension: input.fileExtension }
        : {}),
      ...(input.filename !== undefined ? { filename: input.filename } : {}),
      ...(input.id !== undefined ? { objectId: input.id } : {}),
      ...(input.clientKey !== undefined ? { clientKey: input.clientKey } : {}),
      ...(input.checksum !== undefined ? { checksum: input.checksum } : {}),
      ...(input.onProgress !== undefined
        ? { onProgress: input.onProgress }
        : {}),
      ...(input.useSessionStore !== undefined
        ? { useSessionStore: input.useSessionStore }
        : {}),
    });
  }

  /**
   * Replace bytes of an existing object (same UUID) via TUS.
   * Sends `object_id` + `replace=1`. On 409, retry after the other upload finishes.
   */
  async putBytes(input: ObjectPutBytesInput): Promise<ObjectUploadResult> {
    return tusUpload(this.http, {
      prismId: input.prismId,
      objectId: input.objectId,
      replace: true,
      file: input.file,
      ...(input.checksum !== undefined ? { checksum: input.checksum } : {}),
      ...(input.filename !== undefined ? { filename: input.filename } : {}),
      ...(input.clientKey !== undefined ? { clientKey: input.clientKey } : {}),
      ...(input.onProgress !== undefined
        ? { onProgress: input.onProgress }
        : {}),
      ...(input.useSessionStore !== undefined
        ? { useSessionStore: input.useSessionStore }
        : {}),
    });
  }

  putBytesHandle(input: ObjectPutBytesInput): TusUploadHandle {
    return tusUploadHandle(this.http, {
      prismId: input.prismId,
      objectId: input.objectId,
      replace: true,
      file: input.file,
      ...(input.checksum !== undefined ? { checksum: input.checksum } : {}),
      ...(input.filename !== undefined ? { filename: input.filename } : {}),
      ...(input.clientKey !== undefined ? { clientKey: input.clientKey } : {}),
      ...(input.onProgress !== undefined
        ? { onProgress: input.onProgress }
        : {}),
      ...(input.useSessionStore !== undefined
        ? { useSessionStore: input.useSessionStore }
        : {}),
    });
  }

  /** Signed path URL: `/objects/{id}/{jwt}`. */
  signedDownloadUrl(objectId: string, jwt: string): string {
    return this.http.url(
      `/objects/${encodeURIComponent(objectId)}/${encodeURIComponent(jwt)}`,
    );
  }

  download(objectId: string, options: DownloadOptions = {}): Promise<Response> {
    const headers: Record<string, string> = {};
    if (options.range) {
      headers["Range"] = formatByteRange(options.range);
    }
    if (options.ifNoneMatch) {
      headers["If-None-Match"] = options.ifNoneMatch;
    }
    if (options.ifModifiedSince) {
      headers["If-Modified-Since"] = options.ifModifiedSince;
    }
    if (options.pathToken) {
      return this.http.request(
        `/objects/${encodeURIComponent(objectId)}/${encodeURIComponent(options.pathToken)}`,
        { headers, anonymous: true },
      );
    }
    return this.http.request(`/objects/${encodeURIComponent(objectId)}`, {
      headers,
      anonymous: false,
    });
  }

  head(objectId: string, options: DownloadOptions = {}): Promise<Response> {
    const headers: Record<string, string> = {};
    if (options.range) {
      headers["Range"] = formatByteRange(options.range);
    }
    if (options.ifNoneMatch) {
      headers["If-None-Match"] = options.ifNoneMatch;
    }
    if (options.ifModifiedSince) {
      headers["If-Modified-Since"] = options.ifModifiedSince;
    }
    if (options.pathToken) {
      return this.http.request(
        `/objects/${encodeURIComponent(objectId)}/${encodeURIComponent(options.pathToken)}`,
        { method: "HEAD", headers, anonymous: true },
      );
    }
    return this.http.request(`/objects/${encodeURIComponent(objectId)}`, {
      method: "HEAD",
      headers,
    });
  }

  patch(
    objectId: string,
    input: ObjectPatchInput,
  ): Promise<{
    object_id: string;
    title: string | null;
    metadata: Record<string, unknown> | null;
  }> {
    const body: Record<string, unknown> = {};
    if (input.title !== undefined) body["title"] = input.title;
    if ("metadata" in input) body["metadata"] = input.metadata ?? null;
    return this.http.json(`/objects/${encodeURIComponent(objectId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  delete(objectId: string): Promise<void> {
    return this.http.void(`/objects/${encodeURIComponent(objectId)}`, {
      method: "DELETE",
    });
  }

  index(options: {
    limit?: number;
    afterId?: string;
  } = {}): Promise<ObjectIndexResult> {
    const qs = new URLSearchParams();
    if (options.limit !== undefined) qs.set("limit", String(options.limit));
    if (options.afterId !== undefined) qs.set("after_id", options.afterId);
    const q = qs.toString();
    return this.http.json(`/objects/index${q ? `?${q}` : ""}`);
  }
}
