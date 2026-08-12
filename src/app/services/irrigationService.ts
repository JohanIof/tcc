import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { authService } from './authService';
import {
  AppSnapshot,
  AutomationConfig,
  DEFAULT_AUTOMATION,
  Device,
  IrrigationCommand,
  IrrigationEvent,
  Reading,
  Sector,
  ValveState,
} from '../types';

const configuredApiBase = String(import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
const apiBase = configuredApiBase
  ? /\/api\/v1$/i.test(configuredApiBase) ? configuredApiBase : `${configuredApiBase}/api/v1`
  : '';
const DEMO_DATA_KEY = 'irrigacao_demo_data_v2';

type Listener = (snapshot: AppSnapshot) => void;

const now = () => new Date().toISOString();
const initialDeviceId = 'demo-device-001';

function initialSnapshot(): AppSnapshot {
  const recordedAt = now();
  return {
    sectors: [{
      id: 'sector-demo',
      name: 'Setor principal',
      crop: 'Horta familiar',
      area: '120 m²',
      deviceId: initialDeviceId,
      automation: { ...DEFAULT_AUTOMATION },
    }],
    devices: [{ id: initialDeviceId, humidity: 42, temperature: 28, valveState: 'CLOSED', lastSeenAt: recordedAt }],
    readings: [{ id: crypto.randomUUID(), deviceId: initialDeviceId, humidity: 42, temperature: 28, valveState: 'CLOSED', recordedAt }],
    commands: [],
    events: [],
  };
}

function loadDemo(): AppSnapshot {
  try {
    const saved = localStorage.getItem(DEMO_DATA_KEY);
    if (saved) return JSON.parse(saved) as AppSnapshot;
  } catch {
    // O modo de demonstração se recupera de dados locais corrompidos.
  }
  return initialSnapshot();
}

let demoState = loadDemo();
const listeners = new Set<Listener>();
let demoTimer: ReturnType<typeof setInterval> | null = null;
const openedAt = new Map<string, number>();

function emit() {
  localStorage.setItem(DEMO_DATA_KEY, JSON.stringify(demoState));
  listeners.forEach(listener => listener(structuredClone(demoState)));
}

function addDemoEvent(deviceId: string, type: IrrigationEvent['type'], message: string) {
  demoState.events = [{ id: crypto.randomUUID(), deviceId, type, message, createdAt: now() }, ...demoState.events].slice(0, 100);
}

function queueDemoCommand(deviceId: string, desiredState: ValveState, source: IrrigationCommand['source']) {
  const existing = demoState.commands.some(command =>
    command.deviceId === deviceId && command.desiredState === desiredState && command.status === 'PENDING',
  );
  if (existing) return demoState.commands.find(command =>
    command.deviceId === deviceId && command.desiredState === desiredState && command.status === 'PENDING',
  )!;

  const command: IrrigationCommand = {
    id: crypto.randomUUID(), deviceId, desiredState, source, status: 'PENDING', createdAt: now(),
  };
  demoState.commands = [command, ...demoState.commands].slice(0, 50);
  emit();

  window.setTimeout(() => {
    const current = demoState.commands.find(item => item.id === command.id);
    if (!current || current.status !== 'PENDING') return;
    current.status = 'ACKNOWLEDGED';
    current.acknowledgedAt = now();
    const device = demoState.devices.find(item => item.id === deviceId);
    if (device) {
      device.valveState = desiredState;
      if (desiredState === 'OPEN') openedAt.set(deviceId, Date.now());
      else openedAt.delete(deviceId);
    }
    addDemoEvent(
      deviceId,
      desiredState === 'OPEN' ? 'IRRIGATION_STARTED' : 'IRRIGATION_STOPPED',
      `Irrigação ${desiredState === 'OPEN' ? 'iniciada' : 'encerrada'} (${source === 'MANUAL' ? 'controle manual' : 'automação'}).`,
    );
    emit();
  }, 900);
  return command;
}

function demoTick() {
  const tickAt = now();
  demoState.devices.forEach(device => {
    const delta = device.valveState === 'OPEN' ? 1.8 : -0.35;
    device.humidity = Math.max(10, Math.min(90, Number((device.humidity + delta).toFixed(1))));
    device.temperature = Number((27.5 + Math.sin(Date.now() / 50_000) * 1.5).toFixed(1));
    device.lastSeenAt = tickAt;
    demoState.readings.unshift({
      id: crypto.randomUUID(), deviceId: device.id, humidity: device.humidity,
      temperature: device.temperature, valveState: device.valveState, recordedAt: tickAt,
    });

    const sector = demoState.sectors.find(item => item.deviceId === device.id && item.automation.enabled);
    if (!sector) return;
    const pending = demoState.commands.some(command => command.deviceId === device.id && command.status === 'PENDING');
    if (pending) return;

    if (device.valveState === 'CLOSED' && device.humidity <= sector.automation.startThreshold) {
      addDemoEvent(device.id, 'LOW_HUMIDITY', `Umidade em ${device.humidity}%, abaixo do limiar configurado.`);
      queueDemoCommand(device.id, 'OPEN', 'AUTOMATIC');
    } else if (device.valveState === 'OPEN') {
      const durationExceeded = Date.now() - (openedAt.get(device.id) ?? Date.now()) >= sector.automation.maxDurationSeconds * 1000;
      if (device.humidity >= sector.automation.stopThreshold || durationExceeded) {
        queueDemoCommand(device.id, 'CLOSED', 'AUTOMATIC');
      }
    }
  });
  demoState.readings = demoState.readings.slice(0, 200);
  emit();
}

function subscribeDemo(listener: Listener) {
  listeners.add(listener);
  listener(structuredClone(demoState));
  if (!demoTimer) demoTimer = setInterval(demoTick, 3000);
  return () => {
    listeners.delete(listener);
    if (!listeners.size && demoTimer) {
      clearInterval(demoTimer);
      demoTimer = null;
    }
  };
}

function subscribeFirestore(uid: string, listener: Listener) {
  if (!db) return subscribeDemo(listener);
  let snapshot: AppSnapshot = { sectors: [], devices: [], readings: [], commands: [], events: [] };
  let deviceUnsubscribers: Array<() => void> = [];
  const notify = () => listener(structuredClone(snapshot));

  const sitesUnsubscribe = onSnapshot(collection(db, 'users', uid, 'sites'), result => {
    snapshot.sectors = result.docs.map(item => {
      const data = item.data();
      const rawAutomation = data.automation ?? {};
      return {
        id: item.id,
        name: data.name ?? 'Setor sem nome',
        crop: data.crop ?? '',
        area: data.area ?? '',
        deviceId: data.deviceId ?? '',
        automation: {
          enabled: Boolean(rawAutomation.enabled),
          startThreshold: rawAutomation.startThreshold ?? rawAutomation.startThresholdPercent ?? 35,
          stopThreshold: rawAutomation.stopThreshold ?? rawAutomation.stopThresholdPercent ?? 45,
          maxDurationSeconds: rawAutomation.maxDurationSeconds ?? rawAutomation.maximumDurationSeconds ?? 120,
        },
      } satisfies Sector;
    });
    notify();
  });

  const devicesUnsubscribe = onSnapshot(collection(db, 'users', uid, 'devices'), result => {
    snapshot.devices = result.docs.map(item => {
      const data = item.data();
      const telemetry = data.latestTelemetry ?? {};
      return {
        id: item.id,
        humidity: telemetry.soilMoisturePercent ?? data.humidity ?? 0,
        temperature: telemetry.temperatureCelsius ?? data.temperature ?? 0,
        valveState: data.confirmedValveState ?? telemetry.valveState ?? data.valveState ?? 'CLOSED',
        lastSeenAt: data.lastSeenAt ?? new Date(0).toISOString(),
      } satisfies Device;
    });
    deviceUnsubscribers.forEach(unsubscribe => unsubscribe());
    deviceUnsubscribers = [];
    snapshot.readings = [];
    snapshot.commands = [];

    result.docs.forEach(deviceDoc => {
      const deviceId = deviceDoc.id;
      deviceUnsubscribers.push(onSnapshot(collection(db!, 'users', uid, 'devices', deviceId, 'readings'), readings => {
        snapshot.readings = [
          ...snapshot.readings.filter(item => item.deviceId !== deviceId),
          ...readings.docs.map(item => {
            const data = item.data();
            return {
              id: data.readingId ?? item.id,
              deviceId,
              humidity: data.soilMoisturePercent ?? data.humidity ?? 0,
              temperature: data.temperatureCelsius ?? data.temperature ?? 0,
              valveState: data.valveState ?? 'CLOSED',
              recordedAt: data.recordedAt,
            } satisfies Reading;
          }),
        ].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt)).slice(0, 200);
        notify();
      }));
      deviceUnsubscribers.push(onSnapshot(collection(db!, 'users', uid, 'devices', deviceId, 'commands'), commands => {
        snapshot.commands = [
          ...snapshot.commands.filter(item => item.deviceId !== deviceId),
          ...commands.docs.map(item => {
            const data = item.data();
            return {
              id: data.commandId ?? item.id,
              deviceId,
              desiredState: data.desiredState,
              source: data.source,
              status: data.status,
              createdAt: data.requestedAt ?? data.createdAt,
              acknowledgedAt: data.acknowledgedAt,
              error: data.error,
            } satisfies IrrigationCommand;
          }),
        ].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50);
        notify();
      }));
    });
    notify();
  });

  const eventsUnsubscribe = onSnapshot(collection(db, 'users', uid, 'events'), result => {
    snapshot.events = result.docs.map(item => {
      const data = item.data();
      const mappedType = data.type === 'LOW_MOISTURE' ? 'LOW_HUMIDITY' : data.type === 'IRRIGATION_FINISHED' ? 'IRRIGATION_STOPPED' : data.type;
      return {
        id: data.eventId ?? item.id,
        deviceId: data.deviceId,
        type: mappedType,
        message: eventMessage(mappedType, data.details),
        createdAt: data.occurredAt ?? data.createdAt ?? now(),
      } as IrrigationEvent;
    })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 100);
    notify();
  });

  return () => {
    sitesUnsubscribe(); devicesUnsubscribe(); eventsUnsubscribe();
    deviceUnsubscribers.forEach(unsubscribe => unsubscribe());
  };
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await authService.token();
  const response = await fetch(`${apiBase}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message ?? body.error ?? 'Não foi possível concluir a operação.');
  return body as T;
}

export const irrigationService = {
  isDemo: !db || !apiBase,

  subscribe(uid: string, listener: Listener) {
    return this.isDemo ? subscribeDemo(listener) : subscribeFirestore(uid, listener);
  },

  async addSector(uid: string, input: Omit<Sector, 'id'>) {
    const id = crypto.randomUUID();
    const sector: Sector = { id, ...input };
    if (this.isDemo) {
      demoState.sectors = [...demoState.sectors, sector];
      if (!demoState.devices.some(device => device.id === input.deviceId)) {
        demoState.devices.push({ id: input.deviceId, humidity: 40, temperature: 28, valveState: 'CLOSED', lastSeenAt: now() });
      }
      emit();
      return sector;
    }
    await setDoc(doc(db!, 'users', uid, 'sites', id), input);
    await setDoc(doc(db!, 'users', uid, 'devices', input.deviceId), {
      deviceId: input.deviceId,
      siteId: id,
      name: input.name,
      automation: toDeviceAutomation(input.automation),
    }, { merge: true });
    return sector;
  },

  async updateAutomation(uid: string, sectorId: string, automation: AutomationConfig) {
    if (this.isDemo) {
      const sector = demoState.sectors.find(item => item.id === sectorId);
      if (sector) sector.automation = automation;
      emit();
      return;
    }
    await updateDoc(doc(db!, 'users', uid, 'sites', sectorId), { automation });
    const sector = await getDoc(doc(db!, 'users', uid, 'sites', sectorId));
    const deviceId = sector.data()?.deviceId;
    if (deviceId) {
      await apiRequest(`/devices/${encodeURIComponent(deviceId)}/automation`, {
        method: 'PATCH', body: JSON.stringify(toDeviceAutomation(automation)),
      });
    }
  },

  async sendCommand(deviceId: string, desiredState: ValveState, source: IrrigationCommand['source'] = 'MANUAL') {
    if (this.isDemo) return queueDemoCommand(deviceId, desiredState, source);
    const response = await apiRequest<{ command?: IrrigationCommand } | IrrigationCommand>(`/devices/${encodeURIComponent(deviceId)}/commands`, {
      method: 'POST', body: JSON.stringify({ type: 'SET_VALVE', desiredState }),
    });
    return 'command' in response && response.command ? response.command : response as IrrigationCommand;
  },
};

function eventMessage(type: IrrigationEvent['type'], details?: Record<string, unknown>) {
  if (type === 'LOW_HUMIDITY') return `Umidade abaixo do limiar (${details?.moisture ?? details?.soilMoisturePercent ?? '—'}%).`;
  if (type === 'IRRIGATION_STARTED') return 'Irrigação iniciada após confirmação do dispositivo.';
  if (type === 'IRRIGATION_STOPPED') return 'Irrigação encerrada após confirmação do dispositivo.';
  if (type === 'COMMAND_FAILED') return `Falha no comando${details?.error ? `: ${details.error}` : '.'}`;
  return 'Dispositivo marcado como offline.';
}

function toDeviceAutomation(automation: AutomationConfig) {
  return {
    enabled: automation.enabled,
    startThresholdPercent: automation.startThreshold,
    stopThresholdPercent: automation.stopThreshold,
    maximumDurationSeconds: automation.maxDurationSeconds,
  };
}
