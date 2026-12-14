import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import { formatByteRange, sha256Hex } from "./checksum.ts";

describe("sha256Hex", () => {
  it("hashes Uint8Array to lowercase hex matching node:crypto", async () => {
    const bytes = new Uint8Array([1, 2, 3, 4, 5]);
    const expected = createHash("sha256").update(bytes).digest("hex");
    const got = await sha256Hex(bytes);
    assert.equal(got, expected);
    assert.match(got, /^[0-9a-f]{64}$/);
  });

  it("hashes Buffer", async () => {
    const buf = Buffer.from("glass-ts");
    const expected = createHash("sha256").update(buf).digest("hex");
    assert.equal(await sha256Hex(buf), expected);
  });

  it("hashes async iterable chunks", async () => {
    async function* chunks() {
      yield new Uint8Array([0xaa]);
      yield new Uint8Array([0xbb, 0xcc]);
    }
    const expected = createHash("sha256")
      .update(Buffer.from([0xaa, 0xbb, 0xcc]))
      .digest("hex");
    assert.equal(await sha256Hex(chunks()), expected);
  });
});

describe("formatByteRange", () => {
  it("formats start-only, closed, and suffix ranges", () => {
    assert.equal(formatByteRange({ start: 0 }), "bytes=0-");
    assert.equal(formatByteRange({ start: 10, end: 20 }), "bytes=10-20");
    assert.equal(formatByteRange({ suffix: 5 }), "bytes=-5");
  });

  it("rejects invalid ranges", () => {
    assert.throws(() => formatByteRange({ start: -1 }), RangeError);
    assert.throws(() => formatByteRange({ start: 5, end: 4 }), RangeError);
    assert.throws(() => formatByteRange({ suffix: 0 }), RangeError);
  });
});
