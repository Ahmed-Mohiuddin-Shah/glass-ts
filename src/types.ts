/** Prism access levels for minted JWTs. */
export type PrismAccess = "download" | "upload" | "update" | "all";

export type GlassAuthConfig = {
  /** Service API key (`prefix.secret`). Prefer over prismToken when both are set. */
  apiKey?: string;
  /** PRISM JWT; sent as Authorization Bearer and X-PRISM-Token. */
  prismToken?: string;
};

export type GlassConfig = GlassAuthConfig & {
  /** Base URL without trailing slash, e.g. `https://glass.example`. */
  baseUrl: string;
  /** Optional custom fetch (defaults to global fetch). */
  fetch?: typeof fetch;
};

export type Prism = {
  id: string;
  label: string | null;
  is_public: boolean;
  revoked_at: string | null;
};

export type PrismCreateInput = {
  label?: string;
  is_public?: boolean;
};

export type MintTokenInput = {
  ttlSeconds: number;
  access: PrismAccess;
  objectIds?: string[];
};

export type MintTokenResult = {
  token: string;
};

export type ObjectUploadResult = {
  object_id: string;
  file_extension: string | null;
  size: number;
  created: boolean;
};

export type ObjectPutBytesInput = {
  objectId: string;
  /** Required: PRISM for TUS Upload-Metadata. */
  prismId: string;
  file: Blob | File | Uint8Array | Buffer;
  /** Optional; server verifies on finish when provided. */
  checksum?: string;
  filename?: string;
  clientKey?: string;
  onProgress?: (bytesSent: number, bytesTotal: number) => void;
  useSessionStore?: boolean;
};

export type ObjectUploadInput = {
  prismId: string;
  file: Blob | File | Uint8Array | Buffer;
  title?: string;
  metadata?: Record<string, unknown>;
  storageClass?: string;
  fileExtension?: string;
  filename?: string;
  /** Optional fixed UUID (create with known id). */
  id?: string;
  /** Stable app identity for resume/replace across renames. */
  clientKey?: string;
  checksum?: string;
  onProgress?: (bytesSent: number, bytesTotal: number) => void;
  useSessionStore?: boolean;
};

export type ByteRange =
  | {
      start: number;
      end?: number;
    }
  | {
      suffix: number;
    };

export type DownloadOptions = {
  range?: ByteRange;
  /** Use path JWT instead of header auth. */
  pathToken?: string;
  /** Conditional GET (CDN revalidation). */
  ifNoneMatch?: string;
  ifModifiedSince?: string;
};

export type ObjectPatchInput = {
  title?: string | null;
  /** When present (including null), replaces metadata. */
  metadata?: Record<string, unknown> | null;
};

export type ObjectIndexEntry = {
  object_id: string;
  checksum: string | null;
  size: number;
};

export type ObjectIndexResult = {
  objects: ObjectIndexEntry[];
  next_after_id: string | null;
};

/** @deprecated Legacy multipart types — uploads are TUS-only. */
export type MultipartUploadInput = {
  prismId: string;
  file: Blob | File | Uint8Array | Buffer;
  chunkSize?: number;
  storageClass?: string;
  title?: string;
  metadata?: Record<string, unknown>;
  clientDeclaredChecksum?: string;
};

/** @deprecated */
export type MultipartCompleteResult = {
  object_id: string;
  size: number;
  checksum: string;
  prism_id: string;
};
