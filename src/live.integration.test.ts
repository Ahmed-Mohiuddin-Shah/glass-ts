import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";
import { Glass, GlassError, parseObjectHeaders, sha256Hex } from "../dist/index.js";

const baseUrl = process.env.GLASS_URL?.replace(/\/+$/, "");
const apiKey = process.env.GLASS_API_KEY;
const live = Boolean(baseUrl && apiKey);

describe("live Glass smoke", { skip: !live }, () => {
  it("create prism → TUS upload → mint → download → putBytes → cleanup", async () => {
    const glass = new Glass({ baseUrl: baseUrl!, apiKey: apiKey! });
    const label = `glass-ts-live-${randomUUID().slice(0, 8)}`;
    let prismId: string | undefined;
    let publicPrismId: string | undefined;
    let objectId: string | undefined;
    let publicObjectId: string | undefined;

    try {
      const prism = await glass.prisms.create({
        label,
        is_public: false,
      });
      prismId = prism.id;
      assert.ok(prismId);
      assert.equal(prism.label, label);
      assert.equal(prism.is_public, false);

      const got = await glass.prisms.get(prismId);
      assert.equal(got.id, prismId);

      const listed = await glass.prisms.list();
      assert.ok(listed.some((p) => p.id === prismId));

      const bytes = Buffer.from(`hello-glass-ts-${Date.now()}`);
      const checksum = await sha256Hex(bytes);
      const uploaded = await glass.objects.upload({
        prismId,
        file: bytes,
        filename: "smoke.bin",
        fileExtension: "bin",
        checksum,
        useSessionStore: false,
      });
      objectId = uploaded.object_id;
      assert.ok(objectId);
      assert.equal(uploaded.size, bytes.length);
      assert.equal(uploaded.created, true);

      const { token } = await glass.prisms.mintToken(prismId, {
        ttlSeconds: 600,
        access: "download",
        objectIds: [objectId],
      });
      assert.match(token, /^eyJ/);
      const signed = glass.objects.signedDownloadUrl(objectId, token);
      assert.ok(signed.startsWith(glass.http.baseUrl + "/objects/"));
      assert.ok(signed.includes(objectId));

      const head = await glass.objects.head(objectId);
      assert.equal(head.status, 200);
      const headHeaders = parseObjectHeaders(head);
      assert.ok(headHeaders.etag || headHeaders.contentLength !== null);

      const res = await glass.objects.download(objectId);
      assert.equal(res.status, 200);
      const body = Buffer.from(await res.arrayBuffer());
      assert.deepEqual(body, bytes);
      parseObjectHeaders(res);

      // Path JWT: client builds the correct URL. glass-dev currently 403s PRISM JWT
      // reads (Bearer and path); API-key download above is the verified read path.
      try {
        const pathRes = await glass.objects.download(objectId, {
          pathToken: token,
        });
        assert.equal(pathRes.status, 200);
      } catch (err) {
        assert.ok(err instanceof GlassError);
        assert.equal(err.status, 403);
      }

      const next = Buffer.from(`replaced-${Date.now()}`);
      const nextChecksum = await sha256Hex(next);
      const replaced = await glass.objects.putBytes({
        prismId,
        objectId,
        file: next,
        checksum: nextChecksum,
        filename: "smoke.bin",
        useSessionStore: false,
      });
      assert.equal(replaced.object_id, objectId);
      assert.equal(replaced.created, false);
      assert.equal(replaced.size, next.length);

      const after = await glass.objects.download(objectId);
      assert.deepEqual(Buffer.from(await after.arrayBuffer()), next);

      // Anonymous read via public PRISM (no JWT required).
      const pub = await glass.prisms.create({
        label: `${label}-pub`,
        is_public: true,
      });
      publicPrismId = pub.id;
      const pubBytes = Buffer.from(`public-${Date.now()}`);
      const pubUp = await glass.objects.upload({
        prismId: publicPrismId,
        file: pubBytes,
        filename: "public.bin",
        checksum: await sha256Hex(pubBytes),
        useSessionStore: false,
      });
      publicObjectId = pubUp.object_id;
      const anon = await fetch(
        glass.http.url(`/objects/${encodeURIComponent(publicObjectId)}`),
      );
      assert.equal(anon.status, 200);
      assert.deepEqual(Buffer.from(await anon.arrayBuffer()), pubBytes);
    } finally {
      for (const id of [objectId, publicObjectId]) {
        if (!id) continue;
        try {
          await glass.objects.delete(id);
        } catch {
          /* best-effort */
        }
      }
      for (const id of [prismId, publicPrismId]) {
        if (!id) continue;
        try {
          await glass.prisms.delete(id);
        } catch {
          /* best-effort */
        }
      }
    }
  });
});
