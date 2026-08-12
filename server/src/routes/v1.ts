import { Router } from "express";
import { z } from "zod";
import type { RequestHandler } from "express";
import {
  automationSettingsSchema,
  commandAckSchema,
  createCommandSchema,
  telemetrySchema,
} from "../domain/schemas.js";
import type { IrrigationService } from "../services/irrigationService.js";

export function createV1Router(options: {
  service: IrrigationService;
  appAuth: RequestHandler;
  deviceAuth: RequestHandler;
}) {
  const router = Router();
  const deviceIdParam = z.string().min(1).max(128);
  const commandIdParam = z.string().uuid();

  router.post("/devices/:deviceId/telemetry", options.deviceAuth, async (request, response) => {
    const deviceId = deviceIdParam.parse(request.params.deviceId);
    const telemetry = telemetrySchema.parse(request.body);
    const result = await options.service.receiveTelemetry(deviceId, telemetry);
    response.status(result.duplicate ? 200 : 202).json(result);
  });

  router.get("/devices/:deviceId/commands/next", options.deviceAuth, async (request, response) => {
    const deviceId = deviceIdParam.parse(request.params.deviceId);
    const command = await options.service.nextCommand(deviceId);
    response.json({ command });
  });

  router.post(
    "/devices/:deviceId/commands/:commandId/ack",
    options.deviceAuth,
    async (request, response) => {
      const deviceId = deviceIdParam.parse(request.params.deviceId);
      const commandId = commandIdParam.parse(request.params.commandId);
      const ack = commandAckSchema.parse(request.body);
      const command = await options.service.acknowledge(deviceId, commandId, ack);
      response.json({ command });
    },
  );

  router.post("/devices/:deviceId/commands", options.appAuth, async (request, response) => {
    const deviceId = deviceIdParam.parse(request.params.deviceId);
    const input = createCommandSchema.parse(request.body);
    const command = await options.service.createManualCommand(
      request.authUser!.uid,
      deviceId,
      input.desiredState,
      input.maximumDurationSeconds,
    );
    response.status(202).json({ command });
  });

  router.get("/commands/:commandId", options.appAuth, async (request, response) => {
    const commandId = commandIdParam.parse(request.params.commandId);
    const command = await options.service.getCommandForOwner(request.authUser!.uid, commandId);
    response.json({ command });
  });

  router.get("/devices/:deviceId", options.appAuth, async (request, response) => {
    const deviceId = deviceIdParam.parse(request.params.deviceId);
    const device = await options.service.getDeviceStatus(request.authUser!.uid, deviceId);
    response.json({ device });
  });

  router.patch("/devices/:deviceId/automation", options.appAuth, async (request, response) => {
    const deviceId = deviceIdParam.parse(request.params.deviceId);
    const automation = automationSettingsSchema.parse(request.body);
    const result = await options.service.updateAutomation(request.authUser!.uid, deviceId, automation);
    response.json({ automation: result });
  });

  return router;
}
