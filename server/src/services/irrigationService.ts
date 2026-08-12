import { randomUUID } from "node:crypto";
import type { Device, DeviceEvent, IrrigationCommand } from "../domain/models.js";
import type { AutomationSettings, CommandAckInput, TelemetryInput, ValveState } from "../domain/schemas.js";
import type { Repository } from "../persistence/repository.js";
import { ApiError } from "./errors.js";

export type Clock = () => Date;

export class IrrigationService {
  constructor(
    private readonly repository: Repository,
    private readonly clock: Clock = () => new Date(),
    private readonly commandTimeoutSeconds = 20,
    private readonly deviceOfflineSeconds = 20,
  ) {}

  async receiveTelemetry(deviceId: string, telemetry: TelemetryInput) {
    const device = await this.requireDevice(deviceId);
    const previousMoisture = device.latestTelemetry?.soilMoisturePercent;
    const result = await this.repository.saveReading(device, telemetry);
    if (result === "duplicate") return { accepted: true, duplicate: true };

    device.latestTelemetry = telemetry;
    device.lastSeenAt = this.clock().toISOString();
    device.offlineNotifiedForLastSeenAt = undefined;
    // O valor do dispositivo é evidência observada, não uma confirmação implícita de comando.
    await this.repository.saveDevice(device);

    if (
      telemetry.soilMoisturePercent <= device.automation.startThresholdPercent &&
      (previousMoisture === undefined || previousMoisture > device.automation.startThresholdPercent)
    ) {
      await this.event(device, "LOW_MOISTURE", { value: telemetry.soilMoisturePercent });
    }
    await this.evaluateAutomation(device);
    return { accepted: true, duplicate: false };
  }

  async nextCommand(deviceId: string): Promise<IrrigationCommand | null> {
    const device = await this.requireDevice(deviceId);
    await this.expireCommands(device);
    await this.evaluateAutomation(device);
    return (await this.repository.listPendingCommands(deviceId))[0] ?? null;
  }

  async acknowledge(deviceId: string, commandId: string, ack: CommandAckInput) {
    const device = await this.requireDevice(deviceId);
    const command = await this.repository.getCommand(commandId);
    if (!command || command.deviceId !== deviceId) throw new ApiError(404, "command_not_found");
    if (command.status !== "PENDING") {
      if (
        command.status === ack.result &&
        command.acknowledgedAt === ack.acknowledgedAt &&
        command.appliedState === ack.appliedState
      ) return command;
      throw new ApiError(409, "command_already_finalized");
    }
    if (ack.result === "ACKNOWLEDGED" && ack.appliedState !== command.desiredState) {
      throw new ApiError(409, "ack_state_mismatch");
    }

    command.status = ack.result;
    command.acknowledgedAt = ack.acknowledgedAt;
    command.appliedState = ack.appliedState;
    command.error = ack.error;
    await this.repository.saveCommand(command);

    if (ack.result === "ACKNOWLEDGED" && ack.appliedState) {
      device.confirmedValveState = ack.appliedState;
      device.requestedValveState = undefined;
      if (ack.appliedState === "OPEN") {
        device.valveOpenedAt = this.clock().toISOString();
        await this.event(device, "IRRIGATION_STARTED", { commandId, source: command.source });
      } else {
        device.valveOpenedAt = undefined;
        await this.event(device, "IRRIGATION_FINISHED", { commandId, source: command.source });
      }
      await this.repository.saveDevice(device);
    } else {
      device.requestedValveState = undefined;
      await this.repository.saveDevice(device);
      await this.event(device, "COMMAND_FAILED", { commandId, result: ack.result, error: ack.error });
    }
    return command;
  }

  async createManualCommand(ownerUid: string, deviceId: string, desiredState: ValveState, maximumDurationSeconds?: number) {
    const device = await this.requireOwnedDevice(ownerUid, deviceId);
    return this.createCommand(device, desiredState, "MANUAL", maximumDurationSeconds);
  }

  async getCommandForOwner(ownerUid: string, commandId: string) {
    const command = await this.repository.getCommand(commandId);
    if (!command || command.ownerUid !== ownerUid) throw new ApiError(404, "command_not_found");
    const device = await this.requireOwnedDevice(ownerUid, command.deviceId);
    await this.expireCommands(device);
    return this.repository.getCommand(commandId) as Promise<IrrigationCommand>;
  }

  async getDeviceStatus(ownerUid: string, deviceId: string) {
    const device = await this.requireOwnedDevice(ownerUid, deviceId);
    const online = Boolean(
      device.lastSeenAt &&
      this.clock().getTime() - new Date(device.lastSeenAt).getTime() < this.deviceOfflineSeconds * 1000,
    );
    if (!online && device.lastSeenAt && device.offlineNotifiedForLastSeenAt !== device.lastSeenAt) {
      device.offlineNotifiedForLastSeenAt = device.lastSeenAt;
      await this.repository.saveDevice(device);
      await this.event(device, "DEVICE_OFFLINE", { lastSeenAt: device.lastSeenAt });
    }
    return {
      deviceId: device.deviceId,
      name: device.name,
      siteId: device.siteId,
      online,
      lastSeenAt: device.lastSeenAt ?? null,
      latestTelemetry: device.latestTelemetry ?? null,
      confirmedValveState: device.confirmedValveState,
      requestedValveState: device.requestedValveState ?? null,
      automation: device.automation,
    };
  }

  async updateAutomation(ownerUid: string, deviceId: string, automation: AutomationSettings) {
    const device = await this.requireOwnedDevice(ownerUid, deviceId);
    device.automation = automation;
    await this.repository.saveDevice(device);
    await this.evaluateAutomation(device);
    return automation;
  }

  private async evaluateAutomation(device: Device): Promise<void> {
    if (!device.automation.enabled || !device.latestTelemetry) return;
    await this.expireCommands(device);
    const pending = await this.repository.listPendingCommands(device.deviceId);
    if (pending.length > 0) return;

    const moisture = device.latestTelemetry.soilMoisturePercent;
    const openedForSeconds = device.valveOpenedAt
      ? (this.clock().getTime() - new Date(device.valveOpenedAt).getTime()) / 1000
      : 0;
    if (
      device.confirmedValveState === "OPEN" &&
      (moisture >= device.automation.stopThresholdPercent ||
        openedForSeconds >= device.automation.maximumDurationSeconds)
    ) {
      await this.createCommand(device, "CLOSED", "AUTOMATIC");
    } else if (
      device.confirmedValveState === "CLOSED" &&
      moisture <= device.automation.startThresholdPercent
    ) {
      await this.createCommand(
        device,
        "OPEN",
        "AUTOMATIC",
        device.automation.maximumDurationSeconds,
      );
    }
  }

  private async createCommand(
    device: Device,
    desiredState: ValveState,
    source: "MANUAL" | "AUTOMATIC",
    maximumDurationSeconds?: number,
  ) {
    await this.expireCommands(device);
    const pending = await this.repository.listPendingCommands(device.deviceId);
    const duplicate = pending.find((command) => command.desiredState === desiredState);
    if (duplicate) return duplicate;
    if (pending.length > 0) throw new ApiError(409, "device_has_pending_command");

    const now = this.clock();
    const command: IrrigationCommand = {
      commandId: randomUUID(),
      deviceId: device.deviceId,
      ownerUid: device.ownerUid,
      type: "SET_VALVE",
      desiredState,
      source,
      status: "PENDING",
      requestedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + this.commandTimeoutSeconds * 1000).toISOString(),
      maximumDurationSeconds,
    };
    const result = await this.repository.createCommandUnlessPending(command);
    if (result.result === "conflict") throw new ApiError(409, "device_has_pending_command");
    if (result.result === "existing") return result.command;
    device.requestedValveState = desiredState;
    await this.repository.saveDevice(device);
    return command;
  }

  private async expireCommands(device: Device) {
    const now = this.clock().getTime();
    for (const command of await this.repository.listPendingCommands(device.deviceId)) {
      if (new Date(command.expiresAt).getTime() <= now) {
        command.status = "TIMEOUT";
        command.error = "Device did not acknowledge before the deadline";
        await this.repository.saveCommand(command);
        device.requestedValveState = undefined;
        await this.repository.saveDevice(device);
        await this.event(device, "COMMAND_FAILED", {
          commandId: command.commandId,
          result: "TIMEOUT",
        });
      }
    }
  }

  private async event(device: Device, type: DeviceEvent["type"], details?: Record<string, unknown>) {
    await this.repository.saveEvent({
      eventId: randomUUID(),
      ownerUid: device.ownerUid,
      deviceId: device.deviceId,
      type,
      occurredAt: this.clock().toISOString(),
      details,
    });
  }

  private async requireDevice(deviceId: string) {
    const device = await this.repository.getDevice(deviceId);
    if (!device) throw new ApiError(404, "device_not_found");
    return device;
  }

  private async requireOwnedDevice(ownerUid: string, deviceId: string) {
    const device = await this.requireDevice(deviceId);
    if (device.ownerUid !== ownerUid) throw new ApiError(404, "device_not_found");
    return device;
  }
}
