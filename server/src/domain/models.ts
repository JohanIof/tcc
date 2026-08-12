import type {
  AutomationSettings,
  CommandSource,
  CommandStatus,
  TelemetryInput,
  ValveState,
} from "./schemas.js";

export interface Device {
  deviceId: string;
  ownerUid: string;
  siteId: string;
  name: string;
  deviceKeyHash: string;
  automation: AutomationSettings;
  confirmedValveState: ValveState;
  requestedValveState?: ValveState;
  valveOpenedAt?: string;
  latestTelemetry?: TelemetryInput;
  lastSeenAt?: string;
  offlineNotifiedForLastSeenAt?: string;
}

export interface IrrigationCommand {
  commandId: string;
  deviceId: string;
  ownerUid: string;
  type: "SET_VALVE";
  desiredState: ValveState;
  source: CommandSource;
  status: CommandStatus;
  requestedAt: string;
  expiresAt: string;
  maximumDurationSeconds?: number;
  acknowledgedAt?: string;
  appliedState?: ValveState;
  error?: string;
}

export type EventType =
  | "LOW_MOISTURE"
  | "IRRIGATION_STARTED"
  | "IRRIGATION_FINISHED"
  | "COMMAND_FAILED"
  | "DEVICE_OFFLINE";

export interface DeviceEvent {
  eventId: string;
  ownerUid: string;
  deviceId: string;
  type: EventType;
  occurredAt: string;
  details?: Record<string, unknown>;
}
