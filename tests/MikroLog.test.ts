import { afterEach, describe, expect, test, vi } from "vitest";

import { MikroLog } from "../src/domain/entities/MikroLog.js";

import { TransportError } from "../src/application/errors/TransportError.js";

import { JsonFormatter } from "../src/application/formatters/JsonFormatter.js";
import { PrettyFormatter } from "../src/application/formatters/PrettyFormatter.js";
import { AxiomTransport } from "../src/application/transports/Axiom.js";
import { metadataConfig } from "../testdata/config.js";
// @ts-expect-error
import fullLog from "../testdata/fullLog.json";

const axiomConfig = {
  auth: "abc123",
  dataset: "test",
};

function cleanObject(object: Record<string, any>) {
  delete object.id;
  delete object.timestamp;
  delete object.timestampEpoch;

  return object;
}

afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.TRANSPORT_ENDPOINT;
});

function stubFetch(handler: (url: string, init: RequestInit) => Promise<Response> | Response) {
  const fetchMock = vi.fn((input: unknown, init?: RequestInit) =>
    Promise.resolve(handler(String(input), init ?? {})),
  );
  vi.stubGlobal("fetch", fetchMock);

  return fetchMock;
}

/**
 * POSITIVE TESTS
 */
describe("Instantiation", () => {
  test("Starting MikroLog will set the instance to a new one", () => {
    const expected = true;
    const logger = MikroLog.start();

    const isInstance = logger instanceof MikroLog;

    expect(isInstance).toBe(expected);
  });

  test("It should empty the log buffer when resetting", async () => {
    MikroLog.reset();

    const logger = MikroLog.start();
    logger.log("Hello World");
    logger.log("Hello World");
    logger.log("Hello World");

    expect(MikroLog.logBuffer.length).toBe(3);

    MikroLog.reset();
    expect(MikroLog.logBuffer.length).toBe(0);
  });
});

describe("Logs output", () => {
  test("It should return (print out) a structured log when given a string message but having no custom static metadata or process environment", () => {
    MikroLog.reset();
    const message = "Hello World";

    const logger = MikroLog.start();
    const response = logger.log(message);

    const expected = {
      message: "Hello World",
      error: false,
      httpStatusCode: 200,
      level: "INFO",
      id: "1256767f-c875-4d82-813d-bc260bd0ba07",
      timestamp: "2022-07-25T08:52:21.121Z",
      timestampEpoch: "1656438566041",
    };

    // Ensure exactness of message field
    expect(response.message).toBe(message);

    // Check presence of dynamic fields
    expect(response.id).toBeDefined();
    expect(response.timestamp).toBeDefined();
    expect(response.timestampEpoch).toBeDefined();

    // Drop dynamic fields for test validation
    const cleanedResponse = cleanObject(response);
    const cleanedExpected = cleanObject(expected);

    expect(cleanedResponse).toEqual(cleanedExpected);
  });

  test("It should return (print out) a structured log when given a string message", () => {
    MikroLog.reset();
    const message = "Hello World";

    const logger = MikroLog.start({ metadataConfig });
    const response = logger.log(message);

    const expected = JSON.parse(JSON.stringify(fullLog));

    // Ensure exactness of message field
    expect(response.message).toBe(message);

    // Check presence of dynamic fields
    expect(response.id).toBeDefined();
    expect(response.timestamp).toBeDefined();
    expect(response.timestampEpoch).toBeDefined();

    // Drop dynamic fields for test validation
    const cleanedResponse = cleanObject(response);
    const cleanedExpected = cleanObject(expected);

    expect(cleanedResponse).toEqual(cleanedExpected);
  });

  test("It should return (print out) a structured informational log when given a string message", () => {
    MikroLog.reset();
    const message = "Hello World";

    const logger = MikroLog.start({ metadataConfig });
    const response = logger.info(message);

    const expected = JSON.parse(JSON.stringify(fullLog));

    // Ensure exactness of message field
    expect(response.message).toBe(message);

    // Check presence of dynamic fields
    expect(response.id).toBeDefined();
    expect(response.timestamp).toBeDefined();
    expect(response.timestampEpoch).toBeDefined();

    // Drop dynamic fields for test validation
    const cleanedResponse = cleanObject(response);
    const cleanedExpected = cleanObject(expected);

    expect(cleanedResponse).toEqual(cleanedExpected);
  });

  test("It should return (print out) a structured debug log when given a string message", () => {
    MikroLog.reset();
    const message = "Hello World";

    const logger = MikroLog.start({ metadataConfig });
    const response = logger.debug(message);

    const expected = JSON.parse(JSON.stringify(fullLog));
    expected.level = "DEBUG";

    // Ensure exactness of message field
    expect(response.message).toBe(message);

    // Check presence of dynamic fields
    expect(response.id).toBeDefined();
    expect(response.timestamp).toBeDefined();
    expect(response.timestampEpoch).toBeDefined();

    // Drop dynamic fields for test validation
    const cleanedResponse = cleanObject(response);
    const cleanedExpected = cleanObject(expected);

    expect(cleanedResponse).toEqual(cleanedExpected);
  });

  test("It should return (print out) a structured warning log when given a string message", () => {
    MikroLog.reset();
    const message = "Hello World";

    const logger = MikroLog.start({ metadataConfig });
    const response = logger.warn(message);

    const expected = JSON.parse(JSON.stringify(fullLog));
    expected.level = "WARN";

    // Ensure exactness of message field
    expect(response.message).toBe(message);

    // Check presence of dynamic fields
    expect(response.id).toBeDefined();
    expect(response.timestamp).toBeDefined();
    expect(response.timestampEpoch).toBeDefined();

    // Drop dynamic fields for test validation
    const cleanedResponse = cleanObject(response);
    const cleanedExpected = cleanObject(expected);

    expect(cleanedResponse).toEqual(cleanedExpected);
  });

  test("It should return (print out) a structured error log when given a string message", () => {
    MikroLog.reset();
    const message = "Hello World";

    const logger = MikroLog.start({ metadataConfig });
    const response = logger.error(message);

    const expected = JSON.parse(JSON.stringify(fullLog));
    expected.level = "ERROR";
    expected.error = true;
    expected.httpStatusCode = 400;

    // Ensure exactness of message field
    expect(response.message).toBe(message);

    // Check presence of dynamic fields
    expect(response.id).toBeDefined();
    expect(response.timestamp).toBeDefined();
    expect(response.timestampEpoch).toBeDefined();

    // Drop dynamic fields for test validation
    const cleanedResponse = cleanObject(response);
    const cleanedExpected = cleanObject(expected);

    expect(cleanedResponse).toEqual(cleanedExpected);
  });

  test("It should retain falsy but defined values in logs", () => {
    MikroLog.reset();
    const message = "Hello World";

    const logger = MikroLog.start({
      metadataConfig: {
        falsyTest1: false,
        falsyTest2: 0,
      },
    });
    const response = logger.info(message);

    const expected = {
      error: false,
      httpStatusCode: 200,
      falsyTest1: false,
      falsyTest2: 0,
      level: "INFO",
      message: "Hello World",
    };

    // Ensure exactness of message field
    expect(response.message).toBe(message);

    // Check presence of dynamic fields
    expect(response.id).toBeDefined();
    expect(response.timestamp).toBeDefined();
    expect(response.timestampEpoch).toBeDefined();

    // Drop dynamic fields for test validation
    const cleanedResponse = cleanObject(response);
    const cleanedExpected = cleanObject(expected);

    expect(cleanedResponse).toEqual(cleanedExpected);
  });
});

describe("Configure correlation IDs", () => {
  test("It should be configurable with a correlation ID at init time", () => {
    const expected = "abc123";
    const logger = MikroLog.start({ correlationId: expected });
    const log = logger.log("");
    const result = log.correlationId;
    expect(result).toBe(expected);
  });

  test("It should be configurable with a correlation ID", () => {
    const expected = "abc123";
    const logger = MikroLog.start();
    logger.setCorrelationId(expected);
    const log = logger.log("");
    const result = log.correlationId;
    expect(result).toBe(expected);
  });

  test("It should retain the correlation ID across multiple logs", () => {
    const expected = "abc123";
    const logger = MikroLog.start();
    logger.setCorrelationId(expected);
    logger.log("");
    logger.log("");
    logger.log("");
    const log = logger.log("");
    const result = log.correlationId;
    expect(result).toBe(expected);
  });

  test("It should pick the correlation ID from the environment", () => {
    const expected = "abc123";
    process.env.CORRELATION_ID = expected;
    const logger = MikroLog.start();
    const log = logger.log("");
    const result = log.correlationId;
    expect(result).toBe(expected);
    process.env.CORRELATION_ID = "";
  });

  test("It should pick the correlation ID from the environment and keep it across multiple instances", () => {
    const expected = "abc123";
    process.env.CORRELATION_ID = expected;
    const logger1 = MikroLog.start();
    const log1 = logger1.log("");
    process.env.CORRELATION_ID = "";
    const logger2 = MikroLog.start();
    const log2 = logger2.log("");
    expect(log1.correlationId).toBe(expected);
    expect(log2.correlationId).toBe(expected);
  });
});

describe("Sampling", () => {
  test("It should set the debug sampling rate through an environment variable", () => {
    const expected = 0.5;
    process.env.MIKROLOG_SAMPLE_RATE = `${expected}`;

    MikroLog.reset(); // Needed as `initDebugSampleLevel()` is only run at init-time
    const logger = MikroLog.start();
    // @ts-expect-error
    const result = logger.setDebugSamplingRate();
    expect(result).toBe(expected);

    // Reset
    logger.setDebugSamplingRate(100);
    process.env.MIKROLOG_SAMPLE_RATE = undefined;
  });

  test("It should return the current DEBUG sampling rate when given a string value", () => {
    const logger = MikroLog.start();
    const expected = 100;
    // @ts-expect-error
    const newSamplingRate = logger.setDebugSamplingRate("10273124");
    expect(newSamplingRate).toBe(expected);
  });

  test("It should return the current DEBUG sampling rate when given an object value", () => {
    const logger = MikroLog.start();
    const expected = 100;
    // @ts-expect-error
    const newSamplingRate = logger.setDebugSamplingRate({ asdf: 123 });
    expect(newSamplingRate).toBe(expected);
  });

  test("It should set a new DEBUG sampling rate when given a number between 0 and 100", () => {
    const logger = MikroLog.start();
    const expected = 5;
    const newSamplingRate = logger.setDebugSamplingRate(expected);
    expect(newSamplingRate).toBe(expected);
  });

  test("It should set the DEBUG sampling rate to 0 when given a number lower than 0", () => {
    const logger = MikroLog.start();
    const expected = 0;
    const newSamplingRate = logger.setDebugSamplingRate(-4);
    expect(newSamplingRate).toBe(expected);
  });

  test("It should set the DEBUG sampling rate to 100 when given a number higher than than 100", () => {
    const logger = MikroLog.start();
    const expected = 100;
    const newSamplingRate = logger.setDebugSamplingRate(10273124);
    expect(newSamplingRate).toBe(expected);
  });

  test("It should have all logs being sampled at init time", () => {
    const logger = MikroLog.start();
    const expected = true;
    const sampling = logger.isDebugLogSampled();
    expect(sampling).toBe(expected);
  });

  test("It should not sample logs when setting the sampling rate to 0", () => {
    const logger = MikroLog.start();
    const expected = false;
    logger.setDebugSamplingRate(0);
    logger.debug("");
    const sampling = logger.isDebugLogSampled();
    expect(sampling).toBe(expected);
  });
});

describe("HTTP status codes", () => {
  test("It should set a custom HTTP status code for informational logs", () => {
    const logger = MikroLog.start();
    const expected = 201;
    const message = logger.info("Ny message!", 201);
    expect(message.httpStatusCode).toBe(expected);
  });

  test("It should set a custom HTTP status code for debug logs", () => {
    const logger = MikroLog.start();
    const expected = 201;
    const message = logger.debug("Ny message!", 201);
    expect(message.httpStatusCode).toBe(expected);
  });

  test("It should set a custom HTTP status code for warning logs", () => {
    const logger = MikroLog.start();
    const expected = 201;
    const message = logger.warn("Ny message!", 201);
    expect(message.httpStatusCode).toBe(expected);
  });

  test("It should set a custom HTTP status code for error logs", () => {
    const logger = MikroLog.start();
    const expected = 201;
    const message = logger.error("Ny message!", 201);
    expect(message.httpStatusCode).toBe(expected);
  });
});

describe("Redact data", () => {
  test('It should redact keys when given a "redactedKeys" list', () => {
    MikroLog.reset();
    const message = "Hello World";

    const _metadataConfig = JSON.parse(JSON.stringify(metadataConfig));
    _metadataConfig.redactedKeys = ["team", "id"];

    const logger = MikroLog.start({ metadataConfig: _metadataConfig });
    const response = logger.error(message);

    const expected = {
      version: 1,
      owner: "MyCompany",
      hostPlatform: "node",
      domain: "CustomerAcquisition",
      system: "ShowroomActivities",
      service: "UserSignUp",
      tags: [""],
      dataSensitivity: "public",
      message: "Hello World",
      error: true,
      httpStatusCode: 400,
      level: "ERROR",
      id: "1256767f-c875-4d82-813d-bc260bd0ba07",
      timestamp: "2022-07-25T08:52:21.121Z",
      timestampEpoch: "1656438566041",
      jurisdiction: "EU",
    };

    // Ensure exactness of message field
    expect(response.message).toBe(message);

    // Check presence of dynamic fields
    //expect(response.id).toBeDefined(); // For some reason breaks after migrating to Vitest
    expect(response.timestamp).toBeDefined();
    expect(response.timestampEpoch).toBeDefined();

    // Drop dynamic fields for test validation
    const cleanedResponse = cleanObject(response);
    const cleanedExpected = cleanObject(expected);

    expect(cleanedResponse).toEqual(cleanedExpected);
  });

  test('It should redact nested keys when given a "redactedKeys" list', () => {
    MikroLog.reset();
    const message = "Hello World";

    const _metadataConfig = JSON.parse(JSON.stringify(metadataConfig));
    _metadataConfig.auth = { token: "abc123" };
    _metadataConfig.redactedKeys = ["auth.token"];

    const logger = MikroLog.start({ metadataConfig: _metadataConfig });
    const response = logger.error(message);

    const expected = {
      version: 1,
      owner: "MyCompany",
      hostPlatform: "node",
      domain: "CustomerAcquisition",
      system: "ShowroomActivities",
      service: "UserSignUp",
      tags: [""],
      dataSensitivity: "public",
      message: "Hello World",
      error: true,
      httpStatusCode: 400,
      level: "ERROR",
      id: "1256767f-c875-4d82-813d-bc260bd0ba07",
      timestamp: "2022-07-25T08:52:21.121Z",
      timestampEpoch: "1656438566041",
      team: "MyDemoTeam",
      jurisdiction: "EU",
    };

    // Ensure exactness of message field
    expect(response.message).toBe(message);

    // Check presence of dynamic fields
    //expect(response.id).toBeDefined(); // For some reason breaks after migrating to Vitest
    expect(response.timestamp).toBeDefined();
    expect(response.timestampEpoch).toBeDefined();

    // Drop dynamic fields for test validation
    const cleanedResponse = cleanObject(response);
    const cleanedExpected = cleanObject(expected);

    expect(cleanedResponse).toEqual(cleanedExpected);
  });
});

describe("Mask data", () => {
  test('It should mask values when given a "maskedValues" list', () => {
    MikroLog.reset();
    const message = "Hello World";

    const _metadataConfig = JSON.parse(JSON.stringify(metadataConfig));
    _metadataConfig.maskedValues = ["team", "id"];

    const logger = MikroLog.start({ metadataConfig: _metadataConfig });
    const response = logger.error(message);

    const expected = {
      dataSensitivity: "public",
      domain: "CustomerAcquisition",
      error: true,
      hostPlatform: "node",
      httpStatusCode: 400,
      level: "ERROR",
      message: "Hello World",
      owner: "MyCompany",
      service: "UserSignUp",
      system: "ShowroomActivities",
      tags: [""],
      team: "MASKED",
      version: 1,
      jurisdiction: "EU",
    };

    // Ensure exactness of message field
    expect(response.message).toBe(message);

    // Check presence of dynamic fields
    expect(response.id).toBeDefined();
    expect(response.timestamp).toBeDefined();
    expect(response.timestampEpoch).toBeDefined();

    // Drop dynamic fields for test validation
    const cleanedResponse = cleanObject(response);
    const cleanedExpected = cleanObject(expected);

    expect(cleanedResponse).toEqual(cleanedExpected);
  });

  test("It should persist masking settings values across multiple logs", () => {
    MikroLog.reset();
    const expected = "MASKED";
    const message = "Hello World";

    const _metadataConfig = JSON.parse(JSON.stringify(metadataConfig));
    _metadataConfig.auth = { token: "abc123" };
    _metadataConfig.maskedValues = ["auth.token"];

    const logger = MikroLog.start({ metadataConfig: _metadataConfig });
    const response = logger.error(message);
    const response2 = logger.error(message);

    // @ts-expect-error
    expect(response.auth.token).toBe(expected);
    // @ts-expect-error
    expect(response2.auth.token).toBe(expected);
  });

  test('It should mask nested values when given a "maskedValues" list', () => {
    MikroLog.reset();
    const message = "Hello World";

    const _metadataConfig = JSON.parse(JSON.stringify(metadataConfig));
    _metadataConfig.auth = { token: "abc123" };
    _metadataConfig.maskedValues = ["auth.token"];

    const logger = MikroLog.start({ metadataConfig: _metadataConfig });
    const response = logger.error(message);

    const expected = {
      auth: { token: "MASKED" },
      dataSensitivity: "public",
      domain: "CustomerAcquisition",
      error: true,
      hostPlatform: "node",
      httpStatusCode: 400,
      level: "ERROR",
      message: "Hello World",
      owner: "MyCompany",
      service: "UserSignUp",
      system: "ShowroomActivities",
      tags: [""],
      team: "MyDemoTeam",
      version: 1,
      jurisdiction: "EU",
    };

    // Ensure exactness of message field
    expect(response.message).toBe(message);

    // Check presence of dynamic fields
    expect(response.id).toBeDefined();
    expect(response.timestamp).toBeDefined();
    expect(response.timestampEpoch).toBeDefined();

    // Drop dynamic fields for test validation
    const cleanedResponse = cleanObject(response);
    const cleanedExpected = cleanObject(expected);

    expect(cleanedResponse).toEqual(cleanedExpected);
  });
});

describe("Prototype pollution protection", () => {
  test('It should not pollute Object.prototype when logging nested "__proto__" keys', () => {
    MikroLog.reset();

    const payload = JSON.parse('{"user": {"name": "Ada", "__proto__": {"testValue": "123"}}}');

    const logger = MikroLog.start();
    logger.log(payload);

    //@ts-expect-error
    expect(Object.prototype.testValue).toBeUndefined();
    expect(({} as Record<string, any>).polluted).toBeUndefined();
  });

  test('It should not pollute Object.prototype when logging "constructor" or "prototype" keys', () => {
    MikroLog.reset();

    const payload = JSON.parse('{"user": {"constructor": {"prototype": {"polluted": true}}}}');

    const logger = MikroLog.start();
    logger.log(payload);

    //@ts-expect-error
    expect(Object.prototype.polluted).toBeUndefined();
    expect(({} as Record<string, any>).polluted).toBeUndefined();
  });

  test('It should drop "__proto__" keys from log output entirely', () => {
    MikroLog.reset();

    const payload = JSON.parse('{"user": {"name": "Ada", "__proto__": {"testValue": "123"}}}');

    const logger = MikroLog.start();
    const response: Record<string, any> = logger.log(payload);

    expect(Object.keys(response.message as Record<string, any>)).toEqual(["user"]);
    expect(Object.keys((response.message as any).user)).toEqual(["name"]);
    //@ts-expect-error
    expect(Object.prototype.testValue).toBeUndefined();
  });

  test('It should not tamper object prototypes when enriching with "__proto__" keys', () => {
    MikroLog.reset();

    const enrichment = JSON.parse('{"__proto__": {"polluted": true}}');

    const logger = MikroLog.start();
    logger.enrichNext(enrichment);
    const response = logger.log("Hello World");

    //@ts-expect-error
    expect(Object.prototype.polluted).toBeUndefined();
    expect(({} as Record<string, any>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(response)).toBe(Object.prototype);
  });

  test('It should drop "constructor" and "prototype" keys from log output entirely', () => {
    MikroLog.reset();

    const payload = JSON.parse(
      '{"user": {"name": "Ada", "constructor": {"prototype": {"polluted": true}}, "prototype": {"polluted": true}}}',
    );

    const logger = MikroLog.start();
    const response: Record<string, any> = logger.log(payload);

    expect(Object.keys((response.message as any).user)).toEqual(["name"]);
    expect(({} as Record<string, any>).polluted).toBeUndefined();
  });
});

describe("Robustness", () => {
  test("It should not throw when static metadata is not JSON-serializable", () => {
    MikroLog.reset();

    const cyclic: any = { service: "UserSignUp" };
    cyclic.self = cyclic;

    expect(() => MikroLog.start({ metadataConfig: cyclic })).not.toThrow();
    const logger = MikroLog.start();
    expect(() => logger.info("Hello World")).not.toThrow();
  });

  test("It should not throw when static metadata is not a plain object", () => {
    MikroLog.reset();

    const logger = MikroLog.start({ metadataConfig: 5 as any });
    expect(() => logger.info("Hello World")).not.toThrow();

    MikroLog.reset();
    const arrayLogger = MikroLog.start({ metadataConfig: [1, 2, 3] as any });
    expect(() => arrayLogger.info("Hello World")).not.toThrow();
  });

  test("It should keep working when redactedKeys/maskedValues are not string arrays", () => {
    MikroLog.reset();

    const logger = MikroLog.start({
      metadataConfig: { redactedKeys: [123] as any, maskedValues: "team" as any, service: "x" },
    });
    const response: Record<string, any> = logger.info("Hello World");

    expect(response.service).toBe("x");
    expect(response.message).toBe("Hello World");
  });

  test("It should ignore non-finite debug sampling rates", () => {
    MikroLog.reset();

    const logger = MikroLog.start();
    expect(logger.setDebugSamplingRate(Number.NaN)).toBe(100);
    expect(logger.setDebugSamplingRate(Number.POSITIVE_INFINITY)).toBe(100);
    expect(logger.setDebugSamplingRate(150)).toBe(100);
    expect(logger.setDebugSamplingRate(-5)).toBe(0);
    expect(logger.setDebugSamplingRate(50)).toBe(50);
  });

  test("It should not throw when the one-time enrichment is cyclic", () => {
    MikroLog.reset();

    const cyclic: any = { a: "b" };
    cyclic.self = cyclic;

    const logger = MikroLog.start();
    logger.enrichNext(cyclic);
    expect(() => logger.info("Hello World")).not.toThrow();
  });

  test("It should accept a custom transport timeout", () => {
    MikroLog.reset();

    expect(() => new AxiomTransport({ ...axiomConfig, timeoutMs: 5000 })).not.toThrow();
    expect(() => new AxiomTransport({ ...axiomConfig, timeoutMs: Number.NaN })).not.toThrow();
    expect(() => new AxiomTransport({ ...axiomConfig, timeoutMs: -1 })).not.toThrow();
  });

  test("It should wrap non-Error failures in a TransportError", async () => {
    MikroLog.reset();

    stubFetch(() => Promise.reject("network gone"));

    const logger = MikroLog.start({ metadataConfig });
    const transport = new AxiomTransport(axiomConfig);
    logger.setTransport(transport);

    logger.log("Hello");

    await expect(logger.flushLogs()).rejects.toThrowError(TransportError);
  });
});

describe("Metadata", () => {
  test("It should accept a custom metadata configuration", () => {
    MikroLog.reset();
    const message = "Hello World";

    const customMetadata = {
      myCustomFields: {
        something: 123,
        custom: "Yep it works",
      },
    };

    const logger = MikroLog.start({ metadataConfig: customMetadata });
    const response = logger.info(message);

    const expected = {
      myCustomFields: {
        something: 123,
        custom: "Yep it works",
      },
      error: false,
      httpStatusCode: 200,
      level: "INFO",
      message: "Hello World",
    };

    // Ensure exactness of message field
    expect(response.message).toBe(message);

    // Check presence of dynamic fields
    expect(response.id).toBeDefined();
    expect(response.timestamp).toBeDefined();
    expect(response.timestampEpoch).toBeDefined();

    // Drop dynamic fields for test validation
    const cleanedResponse = cleanObject(response);
    const cleanedExpected = cleanObject(expected);

    expect(cleanedResponse).toEqual(cleanedExpected);
  });
});

describe("Redaction and masking inside arrays", () => {
  test("It should redact keys of objects inside arrays when given a dot-index path", () => {
    MikroLog.reset();
    const message = "Hello World";

    const _metadataConfig = JSON.parse(JSON.stringify(metadataConfig));
    _metadataConfig.auth = {
      tokens: ["secret-a", "secret-b"],
      users: [
        { name: "Ada", password: "pw-ada" },
        { name: "Grace", password: "pw-grace" },
      ],
    };
    _metadataConfig.redactedKeys = ["auth.users.0.password", "auth.users.1.password"];

    const logger = MikroLog.start({ metadataConfig: _metadataConfig });
    const response: Record<string, any> = logger.error(message);

    expect(response.auth.users[0]).toEqual({ name: "Ada" });
    expect(response.auth.users[1]).toEqual({ name: "Grace" });
    expect(response.auth.tokens).toEqual(["secret-a", "secret-b"]);
  });

  test("It should mask values inside arrays when given a dot-index path", () => {
    MikroLog.reset();
    const message = "Hello World";

    const _metadataConfig = JSON.parse(JSON.stringify(metadataConfig));
    _metadataConfig.auth = { tokens: ["secret-a", "secret-b"] };
    _metadataConfig.maskedValues = ["auth.tokens.0"];

    const logger = MikroLog.start({ metadataConfig: _metadataConfig });
    const response: Record<string, any> = logger.error(message);

    expect(response.auth.tokens).toEqual(["MASKED", "secret-b"]);
  });

  test("It should redact array elements when given a dot-index path", () => {
    MikroLog.reset();
    const message = "Hello World";

    const _metadataConfig = JSON.parse(JSON.stringify(metadataConfig));
    _metadataConfig.auth = { tokens: ["secret-a", "secret-b", "keep-me"] };
    _metadataConfig.redactedKeys = ["auth.tokens.0", "auth.tokens.1"];

    const logger = MikroLog.start({ metadataConfig: _metadataConfig });
    const response: Record<string, any> = logger.error(message);

    expect(response.auth.tokens).toEqual(["keep-me"]);
  });

  test("It should not crash on cyclic message objects", () => {
    MikroLog.reset();
    const message = "Hello World";

    const logger = MikroLog.start({ metadataConfig });
    const cyclic: any = { note: message };
    cyclic.self = cyclic;

    expect(() => logger.info(cyclic)).not.toThrow();
  });

  test("It should not crash on BigInt message values", () => {
    MikroLog.reset();

    const logger = MikroLog.start({ metadataConfig });

    expect(() => logger.info({ big: 10n } as any)).not.toThrow();
  });

  test("It should redact keys at any nesting depth, including inside arrays within objects", () => {
    MikroLog.reset();

    const logger = MikroLog.start({
      metadataConfig: { redactedKeys: ["message.payload.groups.1.secret"] },
    });
    const response: Record<string, any> = logger.info({
      payload: {
        groups: [
          { secret: "keep-redaction-off", name: "a" },
          { secret: "must-be-redacted", name: "b" },
        ],
      },
    });

    expect((response.message as any).payload.groups[0].secret).toBe("keep-redaction-off");
    expect((response.message as any).payload.groups[1]).toEqual({ name: "b" });
  });
});

describe("Enrichment", () => {
  test("It should be able to merge enrichment even if input is essentially empty", () => {
    MikroLog.reset();
    const message = "Hello World";

    const logger = MikroLog.start();
    MikroLog.enrich({});
    const response = logger.info(message);

    const expected = {
      error: false,
      httpStatusCode: 200,
      level: "INFO",
      message: "Hello World",
    };

    // Ensure exactness of message field
    expect(response.message).toBe(message);

    // Check presence of dynamic fields
    expect(response.id).toBeDefined();
    expect(response.timestamp).toBeDefined();
    expect(response.timestampEpoch).toBeDefined();

    // Drop dynamic fields for test validation
    const cleanedResponse = cleanObject(response);
    const cleanedExpected = cleanObject(expected);

    expect(cleanedResponse).toEqual(cleanedExpected);
  });

  test("It should be able to enrich with correlation ID", () => {
    MikroLog.reset();
    const message = "Hello World";

    const logger = MikroLog.start();
    MikroLog.enrich({ correlationId: "abc123" });
    const response = logger.info(message);

    const expected = {
      correlationId: "abc123",
      error: false,
      httpStatusCode: 200,
      level: "INFO",
      message: "Hello World",
    };

    // Ensure exactness of message field
    expect(response.message).toBe(message);

    // Check presence of dynamic fields
    expect(response.id).toBeDefined();
    expect(response.timestamp).toBeDefined();
    expect(response.timestampEpoch).toBeDefined();

    // Drop dynamic fields for test validation
    const cleanedResponse = cleanObject(response);
    const cleanedExpected = cleanObject(expected);

    expect(cleanedResponse).toEqual(cleanedExpected);
  });

  test("It should enrich a single-level log with a one-time root item and ensure it is not present in later calls", () => {
    MikroLog.reset();
    const message = "Hello World";

    const logger = MikroLog.start();
    logger.enrichNext({ myValue: "abc123" });

    const responseFirst: Record<string, any> = logger.info(message);
    const responseSecond: Record<string, any> = logger.info(message);

    expect(Object.hasOwn(responseFirst, "myValue")).toBe(true);
    expect(Object.hasOwn(responseSecond, "myValue")).toBe(false);
  });

  test("It should enrich a multi-level log with a one-time root item and ensure it is not present in later calls", () => {
    MikroLog.reset();
    const message = "Hello World";

    const logger = MikroLog.start();
    logger.enrichNext({ dd: { trace_id: "abc123" } });

    const responseFirst: Record<string, any> = logger.info(message);
    const responseSecond: Record<string, any> = logger.info(message);

    expect(responseFirst.dd.trace_id).toBe("abc123");
    expect(Object.hasOwn(responseSecond, "dd")).toBe(false);
  });

  test("It should enrich a multi-level log and mask fields from it", () => {
    MikroLog.reset();
    const message = "Hello World";

    const logger = MikroLog.start({
      metadataConfig: {
        maskedValues: ["event.requestContext.lambda.authorizer.token"],
      },
    });
    logger.enrichNext({
      event: {
        requestContext: { lambda: { authorizer: { token: "abc123" } } },
      },
    });

    const responseFirst: Record<string, any> = logger.info(message);
    const responseSecond: Record<string, any> = logger.info(message);

    expect(responseFirst.event.requestContext.lambda.authorizer.token).toBe("MASKED");
    expect(Object.hasOwn(responseSecond, "event")).toBe(false);
  });

  test("It should enrich a multi-level log and redact fields from it", () => {
    MikroLog.reset();
    const message = "Hello World";

    const logger = MikroLog.start({
      metadataConfig: {
        redactedKeys: ["event.requestContext.lambda.authorizer.token"],
      },
    });
    logger.enrichNext({
      event: {
        requestContext: { lambda: { authorizer: { token: "abc123" } } },
      },
    });

    const responseFirst: Record<string, any> = logger.info(message);
    const responseSecond: Record<string, any> = logger.info(message);

    expect(responseFirst.event).toBeUndefined();
    expect(Object.hasOwn(responseSecond, "event")).toBe(false);
  });
});

describe("Log buffering", () => {
  test("It should buffer logs if there is a transport", async () => {
    MikroLog.reset();

    const logger = MikroLog.start({ metadataConfig });
    const transport = new AxiomTransport(axiomConfig);
    logger.setTransport(transport);

    logger.log("Hello");
    logger.log("World");

    expect(MikroLog.logBuffer.length).toBe(2);
  });

  test("It should buffer logs and keep them across instantiations", async () => {
    MikroLog.reset();

    const logger = MikroLog.start({ metadataConfig });
    const transport = new AxiomTransport(axiomConfig);
    logger.setTransport(transport);

    logger.log("Hello");

    MikroLog.start();
    logger.log("World");
    MikroLog.start();
    MikroLog.start();
    logger.log("!!!");
    logger.log("Amazing");
    MikroLog.start();
    logger.log("   coool   ");

    expect(MikroLog.logBuffer.length).toBe(5);
  });
});

describe("Transports", () => {
  test("It should not do anything if flushing logs without a transport", async () => {
    MikroLog.reset();

    const logger = MikroLog.start({ metadataConfig });
    logger.log("Hello World");

    await logger.flushLogs();
    expect(MikroLog.logBuffer.length).toBe(0);
  });

  test("It should not do anything if flushing logs and there are no logs", async () => {
    MikroLog.reset();

    const logger = MikroLog.start({ metadataConfig });
    const transport = new AxiomTransport(axiomConfig);
    logger.setTransport(transport);

    await logger.flushLogs();
    expect(MikroLog.logBuffer.length).toBe(0);
  });

  describe("Axiom transport", () => {
    test("It should use the Axiom transport successfully", async () => {
      MikroLog.reset();

      const fetchMock = stubFetch(() => new Response("", { status: 200 }));

      const logger = MikroLog.start({ metadataConfig });
      const transport = new AxiomTransport(axiomConfig);
      logger.setTransport(transport);

      logger.log("Hello");
      logger.log("World");

      expect(MikroLog.logBuffer.length).toBe(2);
      await logger.flushLogs();
      expect(MikroLog.logBuffer.length).toBe(0);

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
      expect(url).toBe("https://api.axiom.co/v1/datasets/test/ingest");
      expect((init.headers as Record<string, string>).Authorization).toBe("Bearer abc123");
      expect((init.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
      expect(JSON.parse(String(init.body))).toHaveLength(2);
    });

    test("It should encode the dataset when building the ingest URL", async () => {
      MikroLog.reset();

      const fetchMock = stubFetch(() => new Response("", { status: 200 }));

      const logger = MikroLog.start({ metadataConfig });
      const transport = new AxiomTransport({ auth: "abc123", dataset: "my/dataset name" });
      logger.setTransport(transport);

      logger.log("Hello");
      await logger.flushLogs();

      const [url] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
      expect(url).toBe("https://api.axiom.co/v1/datasets/my%2Fdataset%20name/ingest");
    });

    test("It should honor the TRANSPORT_ENDPOINT override", async () => {
      MikroLog.reset();
      process.env.TRANSPORT_ENDPOINT = "https://logs.example.com/ingest";

      const fetchMock = stubFetch(() => new Response("", { status: 200 }));

      const logger = MikroLog.start({ metadataConfig });
      const transport = new AxiomTransport(axiomConfig);
      logger.setTransport(transport);

      logger.log("Hello");
      await logger.flushLogs();

      const [url] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
      expect(url).toBe("https://logs.example.com/ingest");
    });

    test("It should use the Axiom transport and throw a TransportError if getting a non-success code", async () => {
      MikroLog.reset();

      stubFetch(() => new Response("nope", { status: 500, statusText: "Internal Server Error" }));

      const logger = MikroLog.start({ metadataConfig });
      const transport = new AxiomTransport(axiomConfig);
      logger.setTransport(transport);

      logger.log("Hello");
      logger.log("World");

      const error = await logger.flushLogs().catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(TransportError);
      expect((error as TransportError).statusCode).toBe(500);
    });

    test("It should throw a TransportError when the request fails (e.g. network or timeout)", async () => {
      MikroLog.reset();

      stubFetch(() => {
        throw new TypeError("fetch failed");
      });

      const logger = MikroLog.start({ metadataConfig });
      const transport = new AxiomTransport(axiomConfig);
      logger.setTransport(transport);

      logger.log("Hello");

      await expect(logger.flushLogs()).rejects.toThrowError(TransportError);
    });

    test("It should throw a TransportError if missing a configuration in the Axiom transports", async () => {
      MikroLog.reset();

      expect(() => {
        // @ts-expect-error
        new AxiomTransport();
      }).toThrowError(TransportError);
    });
  });
});

describe("Metadata providers", () => {
  test("It should use a custom metadata provider", () => {
    MikroLog.reset();

    const customProvider = {
      getMetadata: () => ({
        customField: "customValue",
        resource: "/my-endpoint",
        user: "testuser",
      }),
    };

    const logger = MikroLog.start({ metadataProvider: customProvider });
    const response: any = logger.info("Hello");

    expect(response.customField).toBe("customValue");
    expect(response.resource).toBe("/my-endpoint");
    expect(response.user).toBe("testuser");
  });

  test("It should support setMetadataProvider after start", () => {
    MikroLog.reset();

    const customProvider = {
      getMetadata: () => ({ injected: true }),
    };

    const logger = MikroLog.start();
    logger.setMetadataProvider(customProvider);
    const response: any = logger.info("Hello");

    expect(response.injected).toBe(true);
  });

  test("It should work without any metadata provider", () => {
    MikroLog.reset();

    const logger = MikroLog.start();
    const response: any = logger.info("Hello");

    expect(response.id).toBeDefined();
    expect(response.timestamp).toBeDefined();
    expect(response.timestampEpoch).toBeDefined();
    expect(response.message).toBe("Hello");
    expect(response.level).toBe("INFO");
    expect(response.error).toBe(false);
  });
});

describe("Formatters", () => {
  test("It should use the default JSON formatter", () => {
    MikroLog.reset();

    const logger = MikroLog.start();
    const response = logger.info("Hello");

    expect(response.message).toBe("Hello");
  });

  test("It should use a custom formatter via setFormatter", () => {
    MikroLog.reset();

    const logger = MikroLog.start();
    logger.setFormatter({
      format: (log) => `[${log.level}] ${log.message}\n`,
    });

    const response = logger.info("Hello");
    expect(response.message).toBe("Hello");
  });

  test("It should use PrettyFormatter", () => {
    MikroLog.reset();

    const logger = MikroLog.start();
    logger.setFormatter(new PrettyFormatter({ colorize: false }));

    const response = logger.info("Hello");
    expect(response.message).toBe("Hello");
  });

  test("It should use PrettyFormatter with colorize enabled", () => {
    MikroLog.reset();

    const logger = MikroLog.start();
    logger.setFormatter(new PrettyFormatter({ colorize: true }));

    const response = logger.info("Hello");
    expect(response.message).toBe("Hello");
  });

  test("It should use PrettyFormatter with default options", () => {
    MikroLog.reset();

    const logger = MikroLog.start();
    logger.setFormatter(new PrettyFormatter());

    const response = logger.warn("Warning message");
    expect(response.message).toBe("Warning message");
  });

  test("It should use PrettyFormatter with object message and extra fields", () => {
    MikroLog.reset();

    const logger = MikroLog.start({ metadataConfig: { service: "api" } });
    logger.setFormatter(new PrettyFormatter());

    const response = logger.info({ key: "value" });
    expect(response.message).toEqual({ key: "value" });
  });

  test("It should use JsonFormatter", () => {
    MikroLog.reset();

    const logger = MikroLog.start();
    logger.setFormatter(new JsonFormatter());

    const response = logger.info("Hello");
    expect(response.message).toBe("Hello");
  });

  test("It should enrich with a metadata provider after start", () => {
    MikroLog.reset();

    const customProvider = {
      getMetadata: () => ({ enriched: true }),
    };

    const logger = MikroLog.start();
    MikroLog.enrich({ metadataProvider: customProvider });
    const response: any = logger.info("Hello");

    expect(response.enriched).toBe(true);
  });
});
