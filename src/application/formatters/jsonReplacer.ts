/**
 * @description JSON replacer that serializes BigInt values as strings,
 * since `JSON.stringify` throws on BigInt out of the box.
 */
export const bigintReplacer = (_key: string, value: unknown): unknown =>
  typeof value === "bigint" ? value.toString() : value;
