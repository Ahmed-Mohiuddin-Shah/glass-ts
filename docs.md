# Glass client uploads (TUS)

Glass accepts **only** resumable uploads at `/files/` ([TUS](https://tus.io/protocols/resumable-upload)).  
Downloads: `GET`/`HEAD /objects/{id}` (+ Range, ETag, Last-Modified).

## Auth

| Header | Use |
|--------|-----|
| `X-API-Key: prefix.secret` | Service key (preferred if both set) |
| `Authorization: Bearer <jwt>` and `X-PRISM-Token` | PRISM JWT (`upload` / `all` for writes) |

Uploads require TUS metadata **`prism_id`**.

## glass-ts

```ts
import {
  Glass,
  parseObjectHeaders,
  objectMediaUrl,
  clearSession,
} from "glass-ts";

const glass = new Glass({ baseUrl, apiKey }); // or { prismToken: jwt }

// Create or replace via stable clientKey (localStorage in browsers)
const created = await glass.objects.upload({
  prismId,
  file,
  filename: file.name,
  clientKey: "avatar",
  onProgress: (sent, total) => console.log(sent / total),
});

// Abortable
const handle = glass.objects.uploadHandle({ prismId, file, clientKey: "doc-1" });
// await handle.abort();

// Replace explicit id
await glass.objects.putBytes({ prismId, objectId: created.object_id, file: next });

const res = await glass.objects.download(created.object_id);
const headers = parseObjectHeaders(res); // etag, lastModified, cacheControl, …

const share = glass.objects.signedDownloadUrl(id, jwt);
const mediaSrc = objectMediaUrl(baseUrl, id, jwt);
```

Session helpers: `resolveUploadTarget`, `getSession`, `clearSession`, `clearAllSessions`.

## Flutter / Blob

- Flutter implementation guide: Glass repo [`doc/flutter_client.md`](../glass/doc/flutter_client.md)
- Updating Blob: [`doc/blob_client.md`](../glass/doc/blob_client.md)

## Upload-Metadata

| Key | Required | Notes |
|-----|----------|-------|
| `prism_id` | yes | |
| `object_id` | no | Create-with-id or replace target |
| `replace` | no | `1` overwrite ready object |
| `filename`, `filetype`, `title`, `checksum`, `storage_class` | no | checksum verified on finish |

**409** = concurrent replace/upload — backoff and retry.
