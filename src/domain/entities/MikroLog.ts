import { randomUUID } from "node:crypto";

import { JsonFormatter } from "../../application/formatters/JsonFormatter.js";

import type { Formatter } from "../../interfaces/Formatter.js";
import type {
  DynamicMetadataOutput,
  StaticMetadataConfigInput,
} from "../../interfaces/Metadata.js";
import type { MetadataProvider } from "../../interfaces/MetadataProvider.js";
import type {
  HttpStatusCode,
  LogInput,
  LogOutput,
  Message,
  MikroLogInput,
} from "../../interfaces/MikroLog.js";
import type { Transport } from "../../interfaces/Transport.js";

/**
 * @description MikroLog is a minimal, structured JSON logger for Node.
 * It is transport-agnostic and runtime-agnostic. Use a metadata provider
 * (such as `AwsLambdaMetadataProvider`) to enrich logs with environment-specific
 * dynamic metadata.
 *
 * @example
 * ```
// ES5 format
const { MikroLog } = require('mikrolog');
// ES6 format
import { MikroLog } from 'mikrolog';

const logger = MikroLog.start();

// String message
logger.log('Hello World!');

// Object message
logger.log({
  Hello: 'World!',
  statement: 'Objects work just as well!'
});
```
 */
export class MikroLog {
  private static instance: MikroLog;

  private static metadataConfig: StaticMetadataConfigInput | Record<string, any> = {};
  private static event: any = {};
  private static context: any = {};
  private static correlationId: string;
  private static debugSamplingLevel: number;
  private static isDebugLogSampled: boolean;
  private static metadataProvider: MetadataProvider | null;
  private nextLogEnrichment: Record<string, any>;

  private transport: Transport | null;
  private formatter: Formatter;
  static logBuffer: LogOutput[] = [];

  private constructor() {
    MikroLog.metadataConfig = {};
    MikroLog.event = {};
    MikroLog.context = {};
    MikroLog.correlationId = "";
    MikroLog.debugSamplingLevel = this.initDebugSampleLevel();
    MikroLog.isDebugLogSampled = true;
    MikroLog.metadataProvider = null;
    MikroLog.logBuffer = [];
    this.nextLogEnrichment = {};
    this.transport = null;
    this.formatter = new JsonFormatter();
  }

  /**
   * @description Deep-clone (plain JSON-ish) input so caller-held objects
   * are never stored or mutated by reference. Returns a shallow clone as a
   * fallback if the value is not JSON-serializable.
   */
  private static clone<T>(value: T): T {
    try {
      return JSON.parse(JSON.stringify(value));
    } catch {
      return (value && typeof value === "object" ? { ...value } : value) as T;
    }
  }

  /**
   * @description This instantiates `MikroLog`. In order to be able
   * to "remember" event and context we use a singleton pattern to
   * reuse the same logical instance.
   *
   * If the `start` method receives any input, that input will
   * overwrite any existing metadata, event, and context.
   *
   * If you want to "add" to these, you should instead call
   * `enrich()` and pass in your additional data there.
   */
  public static start(input?: MikroLogInput): MikroLog {
    if (!MikroLog.instance) MikroLog.instance = new MikroLog();

    MikroLog.metadataConfig = input?.metadataConfig
      ? MikroLog.clone(input.metadataConfig)
      : MikroLog.metadataConfig;
    MikroLog.event = input?.event || MikroLog.event;
    MikroLog.context = input?.context || MikroLog.context;
    if (input?.metadataProvider) MikroLog.metadataProvider = input.metadataProvider;
    MikroLog.correlationId =
      input?.correlationId || MikroLog.correlationId || process.env.CORRELATION_ID || "";

    return MikroLog.instance;
  }

  /**
   * @description An emergency mechanism if you absolutely need to
   * reset the instance to its empty default state.
   */
  public static reset() {
    MikroLog.instance = new MikroLog();
  }

  /**
   * @description Enrich MikroLog with metadata, event and/or context.
   * The `event` and `context` values are forwarded to the configured
   * metadata provider (if any) for dynamic metadata extraction.
   */
  public static enrich(input: MikroLogInput) {
    MikroLog.metadataConfig = {
      ...MikroLog.metadataConfig,
      ...(input.metadataConfig ? MikroLog.clone(input.metadataConfig) : {}),
    };
    MikroLog.event = Object.assign(MikroLog.event, input.event || {});
    MikroLog.context = Object.assign(MikroLog.context, input.context || {});
    if (input.metadataProvider) MikroLog.metadataProvider = input.metadataProvider;
    MikroLog.correlationId =
      input?.correlationId || MikroLog.correlationId || process.env.CORRELATION_ID || "";
  }

  /**
   * @description If you want a one-time root-level enrichment, you can do:
   *
   * ```
   * const logger = MikroLog.start();
   * logger.enrichNext({ someId: '123456789abcdefghi' });
   * logger.info('Ping!'); // Enrichment is present on log
   * logger.info('Ping!'); // Enrichment is no longer present
   * ```
   *
   * You can also use nested objects:
   * ```
   * logger.enrichNext({ myObject: { myValue: 'Something here', otherValue: 'Something else' } });
   * ```
   */
  public enrichNext(input: Record<string, any>) {
    this.nextLogEnrichment = input;
  }

  /**
   * @description Set correlation ID manually, for example for use in cross-boundary calls.
   *
   * This value will be propagated to all future logs.
   */
  public setCorrelationId(correlationId: string): void {
    MikroLog.correlationId = correlationId;
  }

  /**
   * @description Set the metadata provider used to extract dynamic metadata.
   * Pass an `AwsLambdaMetadataProvider` for AWS Lambda environments, or
   * implement your own `MetadataProvider` for other runtimes.
   */
  public setMetadataProvider(provider: MetadataProvider): void {
    MikroLog.metadataProvider = provider;
  }

  /**
   * @description Set the formatter used to serialize log records before
   * writing them to stdout. The default formatter outputs newline-delimited
   * JSON. Use `PrettyFormatter` for human-readable console output.
   */
  public setFormatter(formatter: Formatter): void {
    this.formatter = formatter;
  }

  /**
   * @description Set sampling rate of `DEBUG` logs.
   */
  public setDebugSamplingRate(samplingPercent: number): number {
    if (typeof samplingPercent !== "number" || !Number.isFinite(samplingPercent))
      return MikroLog.debugSamplingLevel;

    const fixedValue = Math.min(100, Math.max(0, samplingPercent));
    MikroLog.debugSamplingLevel = fixedValue;

    return fixedValue;
  }

  /**
   * @description Check if MikroLog has sampled the last log.
   * Will only return true value _after_ having output an actual `DEBUG` log.
   */
  public isDebugLogSampled() {
    return MikroLog.isDebugLogSampled;
  }

  /**
   * @description Set a custom transport.
   * @example
   * const transport = new AxiomTransport({
   *   auth: process.env.AXIOM_API_KEY,
   *   dataset: 'my_dataset'
   * });
   * logger.setTransport(transport);
   */
  public setTransport(transport: Transport) {
    this.transport = transport;
  }

  /**
   * @description Flush ("send") logs to the external transport.
   * Nothing happens if you don't have a transport or logs.
   *
   * To avoid doing this all the time and adding latency, simply
   * run this at the end of your function invocation to send
   * all buffered logs at once.
   */
  public async flushLogs() {
    if (this.transport && MikroLog.logBuffer.length > 0)
      await this.transport.flush(MikroLog.logBuffer);

    MikroLog.logBuffer = [];
  }

  /**
   * @description Output a `DEBUG` log. Message may be string or object.
   * This will respect whatever sampling rate is currently set.
   * @example logger.debug('My message!');
   */
  public debug(message: Message, httpStatusCode?: HttpStatusCode): LogOutput {
    const createdLog = this.createLog({
      message,
      level: "DEBUG",
      httpStatusCode: httpStatusCode || 200,
    });

    if (this.shouldSampleLog()) this.writeLog(createdLog);

    return createdLog;
  }

  /**
   * @description Alias for `Logger.log()`. Message may be string or object.
   * @example logger.info('My message!');
   */
  public info(message: Message, httpStatusCode?: HttpStatusCode): LogOutput {
    return this.log(message, httpStatusCode);
  }

  /**
   * @description Output an informational-level log. Message may be string or object.
   * @example logger.log('My message!');
   */
  public log(message: Message, httpStatusCode?: HttpStatusCode): LogOutput {
    const createdLog = this.createLog({
      message,
      level: "INFO",
      httpStatusCode: httpStatusCode || 200,
    });

    this.writeLog(createdLog);

    return createdLog;
  }

  /**
   * @description Output a warning-level log. Message may be string or object.
   * @example logger.warn('My message!');
   */
  public warn(message: Message, httpStatusCode?: HttpStatusCode): LogOutput {
    const createdLog = this.createLog({
      message,
      level: "WARN",
      httpStatusCode: httpStatusCode || 200,
    });

    this.writeLog(createdLog);

    return createdLog;
  }

  /**
   * @description Output an error-level log. Message may be string or object.
   * @example logger.error('My message!');
   */
  public error(message: Message, httpStatusCode?: HttpStatusCode): LogOutput {
    const createdLog = this.createLog({
      message,
      level: "ERROR",
      httpStatusCode: httpStatusCode || 400,
    });

    this.writeLog(createdLog);

    return createdLog;
  }

  /**
   * @description Initialize the debug sample rate.
   * Only accepts numbers or strings that can convert to numbers.
   * The default is to use all `DEBUG` logs (i.e. `100` percent).
   */
  private initDebugSampleLevel(): number {
    const envValue = process.env.MIKROLOG_SAMPLE_RATE;
    if (envValue) {
      const parsed = Number.parseFloat(envValue);
      if (Number.isFinite(parsed)) return Math.min(100, Math.max(0, parsed));
    }

    return 100;
  }

  /**
   * @description Get dynamic metadata.
   */
  private produceDynamicMetadata(): Partial<DynamicMetadataOutput> {
    const dynamicMetadata = this.getDynamicMetadata();

    const timeNow = Date.now();

    const metadata = {
      ...dynamicMetadata,
      id: randomUUID(),
      timestamp: new Date(timeNow).toISOString(),
      timestampEpoch: `${timeNow}`,
    };

    return this.filterMetadata(metadata);
  }

  /**
   * @description Use the configured metadata provider to get dynamic metadata.
   * If no provider is set, returns an empty object (correlation ID is still
   * applied from manual setting or environment variable).
   */
  private getDynamicMetadata(): Record<string, unknown> {
    const providerMetadata = MikroLog.metadataProvider
      ? MikroLog.metadataProvider.getMetadata({
          event: MikroLog.event,
          context: MikroLog.context,
        })
      : {};

    return {
      ...providerMetadata,
      correlationId: MikroLog.correlationId || providerMetadata.correlationId,
    };
  }

  /**
   * @description Filter metadata from empties.
   */
  private filterMetadata(metadata: Record<string, any>) {
    const filteredMetadata: any = {};

    Object.entries(metadata).forEach((entry: any) => {
      const [key, value] = entry;
      if (value || value === false || value === 0) filteredMetadata[key] = value;
    });

    return filteredMetadata;
  }

  /**
   * @description Utility to check if a log should be sampled (written) based
   * on the currently set `debugSamplingLevel`. This uses a 0-100 scale.
   *
   * If the random number is lower than (or equal to) the sampling level,
   * then we may sample the log.
   */
  private shouldSampleLog(): boolean {
    const logWillBeSampled = Math.random() * 100 <= MikroLog.debugSamplingLevel;
    MikroLog.isDebugLogSampled = logWillBeSampled;

    return logWillBeSampled;
  }

  /**
   * @description Write the log to stdout using the configured formatter
   * and push it into the log buffer for any transport.
   */
  private writeLog(createdLog: LogOutput) {
    process.stdout.write(this.formatter.format(createdLog));

    MikroLog.logBuffer.push(createdLog);
  }

  /**
   * @description Create the log envelope.
   */
  private createLog(log: LogInput): LogOutput {
    // Deep-clone the static metadata so dynamic fields never leak back into it.
    // A logger must never crash the surrounding app, so non-serializable
    // config (cyclic refs, BigInt...) is dropped rather than thrown.
    let staticMetadata: any;
    try {
      staticMetadata = JSON.parse(JSON.stringify(MikroLog.metadataConfig));
    } catch {
      staticMetadata = {};
    }
    if (!staticMetadata || typeof staticMetadata !== "object" || Array.isArray(staticMetadata))
      staticMetadata = {};
    const isStringArray = (value: unknown): value is string[] =>
      Array.isArray(value) && value.every((item) => typeof item === "string");
    const redactedKeys = isStringArray(staticMetadata.redactedKeys)
      ? staticMetadata.redactedKeys
      : undefined;
    const maskedValues = isStringArray(staticMetadata.maskedValues)
      ? staticMetadata.maskedValues
      : undefined;
    delete staticMetadata.redactedKeys;
    delete staticMetadata.maskedValues;

    const dynamicMetadata = this.produceDynamicMetadata();

    const logOutput = (() => {
      const output = {
        ...dynamicMetadata,
        ...staticMetadata,
        message: log.message,
        error: log.level === "ERROR",
        level: log.level,
        httpStatusCode: log.httpStatusCode,
      };

      if (this.nextLogEnrichment && Object.keys(this.nextLogEnrichment).length > 0)
        return { ...output, ...this.nextLogEnrichment };

      return output;
    })();

    this.nextLogEnrichment = {};

    const filteredOutput = this.filterOutput(logOutput, redactedKeys, maskedValues);

    return this.sortOutput(filteredOutput);
  }

  /**
   * @description This filters, redacts, and masks the log prior to actual output.
   */
  private filterOutput(
    logOutput: LogOutput,
    redactedKeys?: string[],
    maskedValues?: string[],
  ): any {
    const filteredOutput: any = {};

    /**
     * Recursively transform a value: redact, mask, drop empties and rebuild
     * objects and arrays into fresh containers. Returns `undefined` when the
     * key should be omitted from its parent (redacted, or empty).
     *
     * Note that array elements become part of the dot-separated path using
     * their index, so `users.0.password` redacts `password` of the first
     * array element. Redacting an array element removes it entirely.
     *
     * `seen` tracks the ancestor chain so cyclic references are dropped
     * instead of causing a stack overflow.
     */
    const transformValue = (
      key: string,
      value: any,
      path: string[],
      seen: any[] = [],
      arrayElement = false,
    ): any => {
      const fullPath = [...path, key].join("."); // Construct the full path of the key

      // Check for redaction
      if (redactedKeys?.includes(fullPath)) return undefined;

      // Check for masking
      if (maskedValues?.includes(fullPath)) return "MASKED";

      // Handle arrays (the index becomes part of the path)
      if (Array.isArray(value)) {
        if (seen.includes(value)) return undefined;
        return value
          .map((item, index) =>
            transformValue(String(index), item, [...path, key], [...seen, value], true),
          )
          .filter((item) => item !== undefined);
      }

      // Handle nested objects
      if (typeof value === "object" && value !== null) {
        if (seen.includes(value)) return undefined;
        const nested: any = {};
        Object.entries(value).forEach(([nestedKey, nestedValue]) => {
          if (MikroLog.PROTECTED_KEYS.has(nestedKey)) return;
          const result = transformValue(nestedKey, nestedValue, [...path, key], [...seen, value]);
          if (result !== undefined) nested[nestedKey] = result;
        });

        return Object.keys(nested).length > 0 ? nested : undefined;
      }

      // Only add non-empty values (empties, undefined and null are dropped).
      // Elements of arrays are kept verbatim (except when redacted).
      if (arrayElement || value || value === 0 || value === false) return value;

      return undefined;
    };

    Object.entries(logOutput).forEach(([key, value]) => {
      if (MikroLog.PROTECTED_KEYS.has(key)) return;
      const result = transformValue(key, value, []);
      if (result !== undefined) filteredOutput[key] = result;
    });

    return filteredOutput;
  }

  private static readonly PROTECTED_KEYS = new Set(["__proto__", "prototype", "constructor"]);

  /**
   * @description Alphabetically sort the fields in the log object.
   */
  private sortOutput(input: LogOutput) {
    const sortedOutput: any = {};

    Object.entries(input)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .forEach(([key, value]) => {
        sortedOutput[key] = value;
      });

    return sortedOutput;
  }
}
