/** HTTP error from the Glass API. */
export class GlassError extends Error {
  readonly status: number;
  readonly detail: unknown;
  readonly body: string;

  constructor(status: number, body: string, detail: unknown) {
    const message =
      typeof detail === "string"
        ? detail
        : detail !== undefined && detail !== null
          ? JSON.stringify(detail)
          : body || `Glass API error ${status}`;
    super(message);
    this.name = "GlassError";
    this.status = status;
    this.body = body;
    this.detail = detail;
  }
}
