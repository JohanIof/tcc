import type { Device, DeviceEvent, IrrigationCommand } from "../domain/models.js";
import type { TelemetryInput } from "../domain/schemas.js";

export interface Repository {
  getDevice(deviceId: string): Promise<Device | undefined>;
  saveDevice(device: Device): Promise<void>;
  saveReading(device: Device, reading: TelemetryInput): Promise<"created" | "duplicate">;
  createCommandUnlessPending(
    command: IrrigationCommand,
  ): Promise<{ result: "created" | "existing"; command: IrrigationCommand } | { result: "conflict" }>;
  saveCommand(command: IrrigationCommand): Promise<void>;
  getCommand(commandId: string): Promise<IrrigationCommand | undefined>;
  listPendingCommands(deviceId: string): Promise<IrrigationCommand[]>;
  saveEvent(event: DeviceEvent): Promise<void>;
}
