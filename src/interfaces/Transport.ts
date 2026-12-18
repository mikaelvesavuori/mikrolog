import type { LogOutput } from "./MikroLog.js";

export interface Transport {
  flush: (logs: LogOutput[]) => Promise<void>;
}

export type TransportInput = {
  /**
   * The API key that will be used in the Authorization header.
   */
  auth: string;
  /**
   * The dataset to push logs to.
   */
  dataset: string;
  /**
   * Optional timeout in milliseconds for the ingest request.
   * Defaults to `10000` (10 seconds).
   */
  timeoutMs?: number;
};

/**
 * @description Names of supported transports.
 */
export type TransportName = "axiom";
