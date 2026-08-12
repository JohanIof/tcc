import type { Device, DeviceEvent, IrrigationCommand } from "../domain/models.js";
import type { TelemetryInput } from "../domain/schemas.js";
import type { Repository } from "./repository.js";

export class MemoryRepository implements Repository {
  readonly devices = new Map<string, Device>();
  readonly commands = new Map<string, IrrigationCommand>();
  readonly readings = new Map<string, TelemetryInput>();
  readonly events = new Map<string, DeviceEvent>();

  async getDevice(deviceId: string): Promise<Device | undefined> {
    return this.devices.get(deviceId);
  }

  async saveDevice(device: Device): Promise<void> {
    this.devices.set(device.deviceId, structuredClone(device));
  }

  async saveReading(device: Device, reading: TelemetryInput): Promise<"created" | "duplicate"> {
    const key = `${device.deviceId}:${reading.readingId}`;
    if (this.readings.has(key)) return "duplicate";
    this.readings.set(key, structuredClone(reading));
    return "created";
  }

  async createCommandUnlessPending(command: IrrigationCommand) {
    const pending = await this.listPendingCommands(command.deviceId);
    const existing = pending.find((item) => item.desiredState === command.desiredState);
    if (existing) return { result: "existing" as const, command: existing };
    if (pending.length > 0) return { result: "conflict" as const };
    if (this.commands.has(command.commandId)) throw new Error("duplicate command id");
    this.commands.set(command.commandId, structuredClone(command));
    return { result: "created" as const, command };
  }

  async saveCommand(command: IrrigationCommand): Promise<void> {
    this.commands.set(command.commandId, structuredClone(command));
  }

  async getCommand(commandId: string): Promise<IrrigationCommand | undefined> {
    return this.commands.get(commandId);
  }

  async listPendingCommands(deviceId: string): Promise<IrrigationCommand[]> {
    return [...this.commands.values()]
      .filter((command) => command.deviceId === deviceId && command.status === "PENDING")
      .sort((left, right) => left.requestedAt.localeCompare(right.requestedAt));
  }

  async saveEvent(event: DeviceEvent): Promise<void> {
    this.events.set(event.eventId, structuredClone(event));
  }
}
