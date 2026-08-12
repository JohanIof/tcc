export type ValveState = 'OPEN' | 'CLOSED';
export type CommandStatus = 'PENDING' | 'ACKNOWLEDGED' | 'REJECTED' | 'FAILED' | 'TIMEOUT';

export interface AutomationConfig {
  enabled: boolean;
  startThreshold: number;
  stopThreshold: number;
  maxDurationSeconds: number;
}

export interface Sector {
  id: string;
  name: string;
  crop: string;
  area: string;
  deviceId: string;
  automation: AutomationConfig;
}

export interface Device {
  id: string;
  humidity: number;
  temperature: number;
  valveState: ValveState;
  lastSeenAt: string;
}

export interface Reading {
  id: string;
  deviceId: string;
  humidity: number;
  temperature: number;
  valveState: ValveState;
  recordedAt: string;
}

export interface IrrigationCommand {
  id: string;
  deviceId: string;
  desiredState: ValveState;
  source: 'MANUAL' | 'AUTOMATIC';
  status: CommandStatus;
  createdAt: string;
  acknowledgedAt?: string;
  error?: string;
}

export interface IrrigationEvent {
  id: string;
  deviceId: string;
  type: 'LOW_HUMIDITY' | 'IRRIGATION_STARTED' | 'IRRIGATION_STOPPED' | 'COMMAND_FAILED' | 'DEVICE_OFFLINE';
  message: string;
  createdAt: string;
}

export interface AppSnapshot {
  sectors: Sector[];
  devices: Device[];
  readings: Reading[];
  commands: IrrigationCommand[];
  events: IrrigationEvent[];
}

export interface SessionUser {
  uid: string;
  email: string;
}

export const DEFAULT_AUTOMATION: AutomationConfig = {
  enabled: false,
  startThreshold: 35,
  stopThreshold: 45,
  maxDurationSeconds: 120,
};

export function isDeviceOnline(device: Device, now = Date.now()): boolean {
  return now - new Date(device.lastSeenAt).getTime() <= 20_000;
}

export function validateAutomation(config: AutomationConfig): string | null {
  if (config.startThreshold < 0 || config.stopThreshold > 100) return 'Os limiares devem ficar entre 0% e 100%.';
  if (config.stopThreshold <= config.startThreshold) return 'O limiar de parada deve ser maior que o de início.';
  if (config.maxDurationSeconds < 10 || config.maxDurationSeconds > 3600) return 'A duração máxima deve ficar entre 10 e 3600 segundos.';
  return null;
}
