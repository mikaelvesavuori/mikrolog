import type { LogOutput } from "../../interfaces/MikroLog.js";
import type { Transport, TransportInput } from "../../interfaces/Transport.js";

import { TransportError } from "../errors/TransportError.js";

const DEFAULT_TIMEOUT_MS = 10_000;

/**
 * @description The Axiom transport for MikroLog allows you to
 * send MikroLog-formatted logs directly to Axiom via their Ingest API.
 * @see https://axiom.co/docs/restapi/ingest
 */
export class AxiomTransport implements Transport {
  private readonly auth: string;
  private readonly dataset: string;
  private readonly timeoutMs: number;

  constructor(input: TransportInput) {
    if (!input?.auth || !input?.dataset)
      throw new TransportError("Missing one or more required inputs: 'auth' and 'dataset'");

    this.auth = input.auth;
    this.dataset = input.dataset;
    this.timeoutMs =
      typeof input.timeoutMs === "number" && Number.isFinite(input.timeoutMs) && input.timeoutMs > 0
        ? input.timeoutMs
        : DEFAULT_TIMEOUT_MS;
  }

  /**
   * @description Flush ("send") logs to Axiom.
   * @throws {TransportError} on non-success responses, network failures, or timeouts.
   */
  public async flush(logs: LogOutput[]) {
    const url = process.env.TRANSPORT_ENDPOINT
      ? process.env.TRANSPORT_ENDPOINT
      : `https://api.axiom.co/v1/datasets/${encodeURIComponent(this.dataset)}/ingest`;

    let response: Response;
    try {
      response = await fetch(url, {
        headers: {
          Authorization: `Bearer ${this.auth}`,
          "Content-Type": "application/json",
        },
        method: "POST",
        body: JSON.stringify(logs),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new TransportError(`Failed to flush logs: request failed - ${detail}`);
    }

    if (!response.ok) {
      const errorDetails = await response.text().catch(() => "<failed to read response body>");
      throw new TransportError(
        `Failed to flush logs: ${response.status} ${response.statusText} - ${errorDetails}`,
        response.status,
      );
    }
  }
}
