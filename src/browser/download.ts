export type ObjectResponseHeaders = {
  etag: string | null;
  lastModified: string | null;
  cacheControl: string | null;
  contentType: string | null;
  contentDisposition: string | null;
  contentRange: string | null;
  contentLength: number | null;
  objectId: string | null;
};

/** Parse CDN / Range headers from a Glass object GET/HEAD response. */
export function parseObjectHeaders(res: Response): ObjectResponseHeaders {
  const len = res.headers.get("Content-Length");
  return {
    etag: res.headers.get("ETag"),
    lastModified: res.headers.get("Last-Modified"),
    cacheControl: res.headers.get("Cache-Control"),
    contentType: res.headers.get("Content-Type"),
    contentDisposition: res.headers.get("Content-Disposition"),
    contentRange: res.headers.get("Content-Range"),
    contentLength: len ? Number(len) : null,
    objectId: res.headers.get("X-Object-Id"),
  };
}

export async function downloadToBlob(res: Response): Promise<Blob> {
  return res.blob();
}

/** Trigger a browser file download from a Blob. */
export function saveAs(blob: Blob, filename: string): void {
  if (typeof document === "undefined" || typeof URL === "undefined") {
    throw new Error("saveAs requires a browser DOM");
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Path-JWT (or public) URL suitable for <video>/<audio>/<img> src. */
export function objectMediaUrl(
  baseUrl: string,
  objectId: string,
  pathToken?: string,
): string {
  const root = baseUrl.replace(/\/+$/, "");
  if (pathToken) {
    return `${root}/objects/${encodeURIComponent(objectId)}/${encodeURIComponent(pathToken)}`;
  }
  return `${root}/objects/${encodeURIComponent(objectId)}`;
}

export type MediaObjectURL = {
  url: string;
  revoke: () => void;
  headers: ObjectResponseHeaders;
};

/**
 * Authenticated fetch → blob: ObjectURL for private media elements.
 * Caller must revoke() when done.
 */
export async function fetchMediaObjectURL(
  res: Response,
): Promise<MediaObjectURL> {
  const headers = parseObjectHeaders(res);
  const blob = await res.blob();
  if (typeof URL === "undefined") {
    throw new Error("fetchMediaObjectURL requires URL.createObjectURL");
  }
  const url = URL.createObjectURL(blob);
  return {
    url,
    headers,
    revoke: () => URL.revokeObjectURL(url),
  };
}
