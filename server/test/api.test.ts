import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createAppAuth, createDeviceAuth } from "../src/auth/auth.js";
import { hashDeviceKey } from "../src/auth/hash.js";
import { MemoryRepository } from "../src/persistence/memoryRepository.js";
import { IrrigationService } from "../src/services/irrigationService.js";

const deviceId = "device-01";
const deviceKey = "test-device-key";
let now: Date;
let repository: MemoryRepository;
let service: IrrigationService;
let app: ReturnType<typeof createApp>;

beforeEach(async () => {
  process.env.NODE_ENV = "test";
  now = new Date("2026-08-12T12:00:00.000Z");
  repository = new MemoryRepository();
  await repository.saveDevice({
    deviceId,
    ownerUid: "owner-01",
    siteId: "site-01",
    name: "Canteiro 1",
    deviceKeyHash: hashDeviceKey(deviceKey),
    confirmedValveState: "CLOSED",
    automation: {
      enabled: true,
      startThresholdPercent: 35,
      stopThresholdPercent: 45,
      maximumDurationSeconds: 120,
    },
  });
  service = new IrrigationService(repository, () => now, 20, 20);
  app = createApp({
    service,
    appAuth: createAppAuth({ mode: "demo" }),
    deviceAuth: createDeviceAuth(repository),
  });
});

describe("API v1", () => {
  it("rejeita credenciais e telemetria inválidas", async () => {
    await request(app)
      .post(`/api/v1/devices/${deviceId}/telemetry`)
      .set("x-device-key", "wrong")
      .send(telemetry("r-1", 30))
      .expect(401);

    const response = await request(app)
      .post(`/api/v1/devices/${deviceId}/telemetry`)
      .set("x-device-key", deviceKey)
      .send({ ...telemetry("r-2", 30), soilMoisturePercent: 101 })
      .expect(400);
    expect(response.body.error).toBe("validation_error");
  });

  it("executa irrigação automática com histerese e sem comandos duplicados", async () => {
    await devicePost("telemetry", telemetry("dry-1", 30)).expect(202);
    await devicePost("telemetry", telemetry("dry-2", 29)).expect(202);

    const open = await deviceGet("commands/next").expect(200);
    expect(open.body.command).toMatchObject({ desiredState: "OPEN", source: "AUTOMATIC" });
    expect([...repository.commands.values()]).toHaveLength(1);

    await devicePost(`commands/${open.body.command.commandId}/ack`, {
      result: "ACKNOWLEDGED",
      appliedState: "OPEN",
      acknowledgedAt: now.toISOString(),
    }).expect(200);

    now = new Date("2026-08-12T12:00:05.000Z");
    await devicePost("telemetry", telemetry("wet-1", 46, "OPEN")).expect(202);
    const close = await deviceGet("commands/next").expect(200);
    expect(close.body.command).toMatchObject({ desiredState: "CLOSED", source: "AUTOMATIC" });
    expect([...repository.commands.values()]).toHaveLength(2);
  });

  it("fecha por duração máxima mesmo sem nova leitura", async () => {
    await devicePost("telemetry", telemetry("dry-1", 30)).expect(202);
    const open = (await deviceGet("commands/next")).body.command;
    await devicePost(`commands/${open.commandId}/ack`, {
      result: "ACKNOWLEDGED",
      appliedState: "OPEN",
      acknowledgedAt: now.toISOString(),
    }).expect(200);

    now = new Date("2026-08-12T12:02:01.000Z");
    const close = await deviceGet("commands/next").expect(200);
    expect(close.body.command.desiredState).toBe("CLOSED");
  });

  it("rejeita confirmação cujo estado não corresponde ao comando", async () => {
    const created = await request(app)
      .post(`/api/v1/devices/${deviceId}/commands`)
      .set("authorization", "Bearer demo:owner-01")
      .send({ type: "SET_VALVE", desiredState: "OPEN" })
      .expect(202);
    const response = await devicePost(`commands/${created.body.command.commandId}/ack`, {
      result: "ACKNOWLEDGED",
      appliedState: "CLOSED",
      acknowledgedAt: now.toISOString(),
    }).expect(409);
    expect(response.body.error).toBe("ack_state_mismatch");
    expect((await repository.getDevice(deviceId))?.confirmedValveState).toBe("CLOSED");
  });

  it("mantém estado solicitado separado do confirmado e protege o proprietário", async () => {
    const created = await request(app)
      .post(`/api/v1/devices/${deviceId}/commands`)
      .set("authorization", "Bearer demo:owner-01")
      .send({ type: "SET_VALVE", desiredState: "OPEN" })
      .expect(202);
    const status = await request(app)
      .get(`/api/v1/devices/${deviceId}`)
      .set("authorization", "Bearer demo:owner-01")
      .expect(200);
    expect(status.body.device).toMatchObject({
      confirmedValveState: "CLOSED",
      requestedValveState: "OPEN",
    });

    await request(app)
      .get(`/api/v1/commands/${created.body.command.commandId}`)
      .set("authorization", "Bearer demo:other-user")
      .expect(404);
  });

  it("valida e atualiza os limiares de automação", async () => {
    await request(app)
      .patch(`/api/v1/devices/${deviceId}/automation`)
      .set("authorization", "Bearer demo:owner-01")
      .send({
        enabled: true,
        startThresholdPercent: 40,
        stopThresholdPercent: 40,
        maximumDurationSeconds: 90,
      })
      .expect(400);
    const changed = await request(app)
      .patch(`/api/v1/devices/${deviceId}/automation`)
      .set("authorization", "Bearer demo:owner-01")
      .send({
        enabled: true,
        startThresholdPercent: 32,
        stopThresholdPercent: 48,
        maximumDurationSeconds: 90,
      })
      .expect(200);
    expect(changed.body.automation.stopThresholdPercent).toBe(48);
    expect((await repository.getDevice(deviceId))?.automation.maximumDurationSeconds).toBe(90);
  });

  it("marca timeout e registra offline uma única vez por última leitura", async () => {
    await devicePost("telemetry", telemetry("r-1", 50)).expect(202);
    await request(app)
      .post(`/api/v1/devices/${deviceId}/commands`)
      .set("authorization", "Bearer demo:owner-01")
      .send({ type: "SET_VALVE", desiredState: "OPEN" })
      .expect(202);
    now = new Date("2026-08-12T12:00:21.000Z");
    const state = await request(app)
      .get(`/api/v1/devices/${deviceId}`)
      .set("authorization", "Bearer demo:owner-01")
      .expect(200);
    expect(state.body.device.online).toBe(false);
    await request(app)
      .get(`/api/v1/devices/${deviceId}`)
      .set("authorization", "Bearer demo:owner-01")
      .expect(200);
    expect([...repository.events.values()].filter((event) => event.type === "DEVICE_OFFLINE")).toHaveLength(1);

    const command = [...repository.commands.values()][0]!;
    await service.getCommandForOwner("owner-01", command.commandId);
    expect(repository.commands.get(command.commandId)?.status).toBe("TIMEOUT");
  });
});

function telemetry(readingId: string, moisture: number, valveState: "OPEN" | "CLOSED" = "CLOSED") {
  return {
    schemaVersion: "1.0",
    readingId,
    recordedAt: now.toISOString(),
    soilMoisturePercent: moisture,
    temperatureCelsius: 29,
    valveState,
  };
}

function devicePost(path: string, body: unknown) {
  return request(app)
    .post(`/api/v1/devices/${deviceId}/${path}`)
    .set("x-device-key", deviceKey)
    .send(body);
}

function deviceGet(path: string) {
  return request(app)
    .get(`/api/v1/devices/${deviceId}/${path}`)
    .set("x-device-key", deviceKey);
}
