import { GlassError } from "./errors.js";
import type { GlassAuthConfig, GlassConfig } from "./types.js";

export type RequestOptions = {
  method?: string;
  headers?: Record<string, string>;
  body?: BodyInit | null;
  /** Skip auth headers (e.g. anonymous public download). */
  anonymous?: boolean;
  /** Prefer path token; still allow header auth when false. */
  authOverride?: GlassAuthConfig;
};

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

export class GlassHttp {
  readonly baseUrl: string;
  private auth: GlassAuthConfig;
  private readonly fetchImpl: typeof fetch;

  constructor(config: GlassConfig) {
    this.baseUrl = stripTrailingSlash(config.baseUrl);
    this.auth = {
      ...(config.apiKey !== undefined ? { apiKey: config.apiKey } : {}),
      ...(config.prismToken !== undefined
        ? { prismToken: config.prismToken }
        : {}),
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch.bind(globalThis);
  }

  getAuth(): GlassAuthConfig {
    return { ...this.auth };
  }

  setAuth(auth: GlassAuthConfig): void {
    this.auth = {
      ...(auth.apiKey !== undefined ? { apiKey: auth.apiKey } : {}),
      ...(auth.prismToken !== undefined ? { prismToken: auth.prismToken } : {}),
    };
  }

  /** Auth headers: API key wins when both are present (server prefers X-API-Key). */
  authHeaders(override?: GlassAuthConfig): Record<string, string> {
    const a = override ?? this.auth;
    if (a.apiKey) {
      return { "X-API-Key": a.apiKey };
    }
    if (a.prismToken) {
      return {
        Authorization: `Bearer ${a.prismToken}`,
        "X-PRISM-Token": a.prismToken,
      };
    }
    return {};
  }

  url(path: string): string {
    const p = path.startsWith("/") ? path : `/${path}`;
    return `${this.baseUrl}${p}`;
  }

  async request(path: string, options: RequestOptions = {}): Promise<Response> {
    const headers: Record<string, string> = { ...(options.headers ?? {}) };
    if (!options.anonymous) {
      Object.assign(headers, this.authHeaders(options.authOverride));
    }
    const res = await this.fetchImpl(this.url(path), {
      method: options.method ?? "GET",
      headers,
      body: options.body ?? null,
    });
    // 304 Not Modified is success for conditional GET
    if (!res.ok && res.status !== 304) {
      const body = await res.text();
      let detail: unknown = body;
      try {
        detail = JSON.parse(body);
        if (
          typeof detail === "object" &&
          detail !== null &&
          "detail" in detail
        ) {
          detail = (detail as { detail: unknown }).detail;
        }
      } catch {
        /* keep raw body */
      }
      throw new GlassError(res.status, body, detail);
    }
    return res;
  }

  async json<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const res = await this.request(path, options);
    if (res.status === 204) {
      return undefined as T;
    }
    return (await res.json()) as T;
  }

  async void(path: string, options: RequestOptions = {}): Promise<void> {
    await this.request(path, options);
  }
}
