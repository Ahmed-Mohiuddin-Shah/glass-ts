import { GlassHttp } from "./client.js";
import { ObjectsApi } from "./objects.js";
import { PrismsApi } from "./prisms.js";
import type { GlassAuthConfig, GlassConfig } from "./types.js";
import { UploadsApi } from "./uploads.js";

export class Glass {
  readonly http: GlassHttp;
  readonly prisms: PrismsApi;
  readonly objects: ObjectsApi;
  readonly uploads: UploadsApi;

  constructor(config: GlassConfig) {
    this.http = new GlassHttp(config);
    this.prisms = new PrismsApi(this.http);
    this.objects = new ObjectsApi(this.http);
    this.uploads = new UploadsApi(this.http);
  }

  /** Replace auth (apiKey and/or prismToken). Prefer apiKey when both are set. */
  withAuth(auth: GlassAuthConfig): this {
    this.http.setAuth(auth);
    return this;
  }

  getAuth(): GlassAuthConfig {
    return this.http.getAuth();
  }
}

export { GlassError } from "./errors.js";
export { formatByteRange, sha256Hex } from "./checksum.js";
export type { ChecksumSource } from "./checksum.js";
export { tusUpload, tusUploadHandle, objectIdFromLocation } from "./tus.js";
export type {
  TusUploadOptions,
  TusUploadResult,
  TusUploadHandle,
} from "./tus.js";
export {
  resolveUploadTarget,
  getSession,
  setSession,
  clearSession,
  clearAllSessions,
  fingerprintKey,
  rememberSuccess,
  rememberInFlight,
} from "./browser/uploadSession.js";
export type { UploadSessionEntry } from "./browser/uploadSession.js";
export {
  parseObjectHeaders,
  downloadToBlob,
  saveAs,
  objectMediaUrl,
  fetchMediaObjectURL,
} from "./browser/download.js";
export type {
  ObjectResponseHeaders,
  MediaObjectURL,
} from "./browser/download.js";
export type * from "./types.js";
