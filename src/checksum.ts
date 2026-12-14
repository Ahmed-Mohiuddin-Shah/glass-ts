/** SHA-256 helpers + Range header builder. */
export type ChecksumSource =
  | Blob
  | File
  | Uint8Array
  | Buffer
  | AsyncIterable<Uint8Array>;

function isAsyncIterable(value: unknown): value is AsyncIterable<Uint8Array> {
  return (
    typeof value === "object" &&
    value !== null &&
    Symbol.asyncIterator in value &&
    typeof (value as AsyncIterable<Uint8Array>)[Symbol.asyncIterator] ===
      "function"
  );
}

function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function sha256Web(data: ArrayBuffer): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error("Web Crypto subtle.digest unavailable");
  }
  return toHex(await subtle.digest("SHA-256", data));
}

/** SHA-256 of the full payload as lowercase 64-hex (Glass checksum contract). */
export async function sha256Hex(source: ChecksumSource): Promise<string> {
  // Browser / Web Crypto path
  if (typeof process === "undefined" || !process.versions?.node) {
    if (source instanceof Uint8Array) {
      const copy = new Uint8Array(source.byteLength);
      copy.set(source);
      return sha256Web(copy.buffer);
    }
    if (typeof Blob !== "undefined" && source instanceof Blob) {
      return sha256Web(await source.arrayBuffer());
    }
    if (isAsyncIterable(source)) {
      const chunks: Uint8Array[] = [];
      let total = 0;
      for await (const chunk of source) {
        chunks.push(chunk);
        total += chunk.byteLength;
      }
      const merged = new Uint8Array(total);
      let offset = 0;
      for (const c of chunks) {
        merged.set(c, offset);
        offset += c.byteLength;
      }
      return sha256Web(merged.buffer);
    }
    throw new TypeError("Unsupported checksum source");
  }

  const { createHash } = await import("node:crypto");
  const hash = createHash("sha256");
  if (source instanceof Uint8Array || Buffer.isBuffer(source)) {
    hash.update(source);
    return hash.digest("hex");
  }
  if (typeof Blob !== "undefined" && source instanceof Blob) {
    const buf = Buffer.from(await source.arrayBuffer());
    hash.update(buf);
    return hash.digest("hex");
  }
  if (isAsyncIterable(source)) {
    for await (const chunk of source) {
      hash.update(chunk);
    }
    return hash.digest("hex");
  }
  throw new TypeError("Unsupported checksum source");
}

/** Build a single `Range: bytes=…` header value (Glass rejects multi-range). */
export function formatByteRange(
  range: { start: number; end?: number } | { suffix: number },
): string {
  if ("suffix" in range) {
    if (!Number.isInteger(range.suffix) || range.suffix <= 0) {
      throw new RangeError("suffix must be a positive integer");
    }
    return `bytes=-${range.suffix}`;
  }
  if (!Number.isInteger(range.start) || range.start < 0) {
    throw new RangeError("start must be a non-negative integer");
  }
  if (range.end === undefined) {
    return `bytes=${range.start}-`;
  }
  if (!Number.isInteger(range.end) || range.end < range.start) {
    throw new RangeError("end must be an integer >= start");
  }
  return `bytes=${range.start}-${range.end}`;
}
