import { createHash, timingSafeEqual } from "node:crypto";

export function hashDeviceKey(key: string): string {
  return createHash("sha256").update(key, "utf8").digest("hex");
}

export function deviceKeyMatches(key: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashDeviceKey(key), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
