/**
 * @description Used when something was malformed or wrong with a Transport.
 */
export class TransportError extends Error {
  /**
   * @description HTTP status code that caused this error, if any.
   */
  readonly statusCode?: number;

  constructor(message: string, statusCode?: number) {
    super(message);
    this.name = "TransportError";
    this.statusCode = statusCode;
    this.cause = statusCode === undefined ? undefined : { statusCode };
  }
}
