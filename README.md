# glass-ts

TypeScript client for Glass: PRISM CRUD + mint, **TUS** uploads (`/files/`), CDN-aware downloads, browser session resume/replace.

Server guides: Glass `doc/flutter_client.md`, `doc/blob_client.md`. Details: **[docs.md](./docs.md)**.

## Install

```bash
npm install glass-ts
```

Node 18+ (or browsers with `fetch` + Web Crypto).

## Quick start

```ts
import { Glass, parseObjectHeaders, objectMediaUrl } from "glass-ts";

const glass = new Glass({
  baseUrl: "http://localhost:8000",
  apiKey: process.env.GLASS_API_KEY!, // or prismToken: jwt
});

const prism = await glass.prisms.create({ label: "app", is_public: false });

const uploaded = await glass.objects.upload({
  prismId: prism.id,
  file: bytes,
  filename: "artifact.bin",
  clientKey: "artifact-1", // localStorage resume/replace in browsers
});

await glass.objects.putBytes({
  prismId: prism.id,
  objectId: uploaded.object_id,
  file: bytes,
});

const { token } = await glass.prisms.mintToken(prism.id, {
  ttlSeconds: 3600,
  access: "download",
  objectIds: [uploaded.object_id],
});

const res = await glass.objects.download(uploaded.object_id);
console.log(parseObjectHeaders(res));
const url = objectMediaUrl(glass.http.baseUrl, uploaded.object_id, token);
```

### Auth

```ts
new Glass({ baseUrl, apiKey: "prefix.secret" });
new Glass({ baseUrl, prismToken: jwt }); // also sends X-PRISM-Token
glass.withAuth({ prismToken: jwt });
```

If both are set, only **`X-API-Key`** is sent.

## Cursor skill (for agents)

This repo ships a Cursor Agent Skill at [`.cursor/skills/glass-ts/`](./.cursor/skills/glass-ts/) so agents know what Glass is and how to use `glass-ts`.

### Project (this repo)

No install step. Open the repo in Cursor; the skill under `.cursor/skills/glass-ts/` is available automatically. Mention `/glass-ts` or ask about Glass uploads / PRISM / TUS to load it.

### Personal (any project)

Copy or symlink the skill into your personal skills directory:

```bash
# from this repo root
mkdir -p ~/.cursor/skills
cp -R .cursor/skills/glass-ts ~/.cursor/skills/glass-ts

# or symlink so updates track the clone
ln -s "$(pwd)/.cursor/skills/glass-ts" ~/.cursor/skills/glass-ts
```

Restart Cursor (or reload the window) if the skill does not appear. Do **not** install into `~/.cursor/skills-cursor/` — that path is reserved for Cursor built-ins.

### Verify

In Agent chat, ask something like “upload a file with glass-ts using a clientKey” or invoke `/glass-ts`. The agent should follow the skill’s auth, TUS upload, and download patterns.

## Develop

```bash
npm install
npm test
npm run build
```
