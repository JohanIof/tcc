import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";

describe("contrato OpenAPI", () => {
  it("é YAML válido e documenta os endpoints implementados", () => {
    const document = parse(
      readFileSync(resolve(process.cwd(), "../docs/api/openapi.yaml"), "utf8"),
    ) as { openapi: string; paths: Record<string, unknown> };
    expect(document.openapi).toBe("3.1.0");
    expect(Object.keys(document.paths)).toEqual(expect.arrayContaining([
      "/api/v1/devices/{deviceId}/telemetry",
      "/api/v1/devices/{deviceId}/commands/next",
      "/api/v1/devices/{deviceId}/commands/{commandId}/ack",
      "/api/v1/devices/{deviceId}/commands",
      "/api/v1/commands/{commandId}",
      "/api/v1/devices/{deviceId}/automation",
    ]));
  });
});
