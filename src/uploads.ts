import type { GlassHttp } from "./client.js";
import { tusUpload } from "./tus.js";
import type { MultipartCompleteResult, MultipartUploadInput } from "./types.js";

/**
 * Large-file upload via TUS (replaces legacy multipart /uploads/*).
 * Kept as UploadsApi for call-site compatibility; implementation is TUS-only.
 */
export class UploadsApi {
  private readonly http: GlassHttp;

  constructor(http: GlassHttp) {
    this.http = http;
  }

  /** @deprecated Use objects.upload — same TUS path. */
  async uploadMultipart(
    input: MultipartUploadInput,
  ): Promise<MultipartCompleteResult> {
    const result = await tusUpload(this.http, {
      prismId: input.prismId,
      file: input.file,
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.metadata !== undefined ? { metadata: input.metadata } : {}),
      ...(input.storageClass !== undefined
        ? { storageClass: input.storageClass }
        : {}),
      ...(input.clientDeclaredChecksum !== undefined
        ? { checksum: input.clientDeclaredChecksum }
        : {}),
    });
    return {
      object_id: result.object_id,
      size: result.size,
      checksum: input.clientDeclaredChecksum?.toLowerCase() ?? "",
      prism_id: input.prismId,
    };
  }
}
