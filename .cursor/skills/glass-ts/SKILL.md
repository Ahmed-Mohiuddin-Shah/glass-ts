---
name: glass-ts
description: >
  Use the glass-ts TypeScript client for Glass object storage: PRISM CRUD/mint,
  TUS resumable uploads at /files/, CDN-aware downloads, browser session
  resume/replace. Use when integrating Glass, uploading/downloading objects,
  minting PRISM JWTs, wiring TUS, or when the user mentions glass-ts, Glass,
  PRISM tokens, or /files/ uploads.
---

# glass-ts

Strict TypeScript client for the Glass object-storage API. Node 18+ or browsers with `fetch` + Web Crypto.

Package: `glass-ts`. Human docs: repo `README.md`, `docs.md`.

## Install (in the consuming app)

```bash
npm install glass-ts
```

## Client setup

```ts
import {
  Glass,
  parseObjectHeaders,
  objectMediaUrl,
  clearSession,
} from "glass-ts";

const glass = new Glass({
  baseUrl: "https://glass.example", // no trailing slash
  apiKey: process.env.GLASS_API_KEY!, // or prismToken: jwt
});

// Swap auth later
glass.withAuth({ prismToken: jwt });
```

### Auth rules

| Config | Headers sent |
|--------|----------------|
| `apiKey` | `X-API-Key: prefix.secret` |
| `prismToken` | `Authorization: Bearer <jwt>` + `X-PRISM-Token` |
| both | **API key only** (server prefers it) |

Uploads need TUS metadata `prism_id`. JWT writes need access `upload` or `all`.

## PRISMs

```ts
const prism = await glass.prisms.create({ label: "app", is_public: false });
await glass.prisms.list();
await glass.prisms.get(prism.id);
await glass.prisms.revoke(prism.id);
await glass.prisms.delete(prism.id);

const { token } = await glass.prisms.mintToken(prism.id, {
  ttlSeconds: 3600,
  access: "download", // "download" | "upload" | "update" | "all"
  objectIds: [objectId], // optional scope
});

await glass.prisms.linkObject(prism.id, objectId);
await glass.prisms.unlinkObject(prism.id, objectId);
```

## Uploads (TUS only)

Glass accepts **only** resumable uploads at `/files/`. Prefer `objects.upload` / `putBytes`; do not invent multipart/raw PUT upload paths.

```ts
// Create or replace via stable clientKey (localStorage resume in browsers)
const created = await glass.objects.upload({
  prismId: prism.id,
  file, // Blob | File | Uint8Array | Buffer
  filename: file.name,
  clientKey: "avatar",
  onProgress: (sent, total) => {},
});

// Abortable
const handle = glass.objects.uploadHandle({
  prismId: prism.id,
  file,
  clientKey: "doc-1",
});
// await handle.abort();

// Replace bytes of an existing object id
await glass.objects.putBytes({
  prismId: prism.id,
  objectId: created.object_id,
  file: nextBytes,
});
```

Optional upload fields: `title`, `metadata`, `storageClass`, `fileExtension`, `id` (fixed UUID), `checksum` (verified on finish), `useSessionStore`.

**409** = concurrent replace/upload — backoff and retry.

Session helpers: `resolveUploadTarget`, `getSession`, `clearSession`, `clearAllSessions`.

## Downloads

```ts
const res = await glass.objects.download(objectId);
// Range / conditional: { range: { start, end? } | { suffix }, ifNoneMatch, ifModifiedSince }
// Path JWT: { pathToken: jwt }

const headers = parseObjectHeaders(res); // etag, lastModified, cacheControl, …

const share = glass.objects.signedDownloadUrl(objectId, jwt);
const mediaSrc = objectMediaUrl(glass.http.baseUrl, objectId, jwt);

await glass.objects.head(objectId);
await glass.objects.patch(objectId, { title, metadata });
await glass.objects.delete(objectId);
await glass.objects.index({ limit: 100, afterId });
```

Browser helpers: `downloadToBlob`, `saveAs`, `fetchMediaObjectURL`.

## Agent rules

1. Use `glass-ts` APIs — do not hand-roll TUS against `/files/` unless the user asks for raw protocol work.
2. Always pass `prismId` on uploads; use `clientKey` when the app needs resume/replace across renames.
3. Prefer `apiKey` for service code; mint scoped `prismToken` for clients/browsers.
4. On upload 409, retry with backoff — do not treat as a hard failure on first try.
5. For protocol/metadata detail beyond this skill, read repo `docs.md`.
