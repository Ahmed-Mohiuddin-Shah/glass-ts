import type { GlassHttp } from "./client.js";
import type {
  MintTokenInput,
  MintTokenResult,
  Prism,
  PrismCreateInput,
} from "./types.js";

export class PrismsApi {
  private readonly http: GlassHttp;

  constructor(http: GlassHttp) {
    this.http = http;
  }

  create(input: PrismCreateInput = {}): Promise<Prism> {
    const body: Record<string, unknown> = {};
    if (input.label !== undefined) body["label"] = input.label;
    if (input.is_public !== undefined) body["is_public"] = input.is_public;
    return this.http.json("/prisms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  list(): Promise<Prism[]> {
    return this.http.json("/prisms");
  }

  get(prismId: string): Promise<Prism> {
    return this.http.json(`/prisms/${encodeURIComponent(prismId)}`);
  }

  delete(prismId: string): Promise<void> {
    return this.http.void(`/prisms/${encodeURIComponent(prismId)}`, {
      method: "DELETE",
    });
  }

  revoke(prismId: string): Promise<Prism> {
    return this.http.json(`/prisms/${encodeURIComponent(prismId)}/revoke`, {
      method: "POST",
    });
  }

  mintToken(prismId: string, input: MintTokenInput): Promise<MintTokenResult> {
    const body: Record<string, unknown> = {
      ttl_seconds: input.ttlSeconds,
      access: input.access,
    };
    if (input.objectIds !== undefined) {
      body["object_ids"] = input.objectIds;
    }
    return this.http.json(`/prisms/${encodeURIComponent(prismId)}/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  linkObject(
    prismId: string,
    objectId: string,
  ): Promise<{ prism_id: string; object_id: string }> {
    return this.http.json(`/prisms/${encodeURIComponent(prismId)}/objects`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ object_id: objectId }),
    });
  }

  unlinkObject(prismId: string, objectId: string): Promise<void> {
    return this.http.void(
      `/prisms/${encodeURIComponent(prismId)}/objects/${encodeURIComponent(objectId)}`,
      { method: "DELETE" },
    );
  }
}
