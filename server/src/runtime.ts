import { applicationDefault, cert, getApps, initializeApp, type AppOptions } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { createApp } from "./app.js";
import { createAppAuth, createDeviceAuth } from "./auth/auth.js";
import { hashDeviceKey } from "./auth/hash.js";
import type { Repository } from "./persistence/repository.js";
import { FirestoreRepository } from "./persistence/firestoreRepository.js";
import { MemoryRepository } from "./persistence/memoryRepository.js";
import { IrrigationService } from "./services/irrigationService.js";

export async function createRuntime() {
  const authMode = environmentChoice("AUTH_MODE", ["demo", "firebase"] as const, "demo");
  const persistenceMode = environmentChoice(
    "PERSISTENCE_MODE",
    ["memory", "firestore"] as const,
    "memory",
  );
  if (process.env.NODE_ENV === "production" && authMode === "demo") {
    throw new Error("AUTH_MODE=demo is forbidden in production");
  }

  let firebaseAuth: Auth | undefined;
  let repository: Repository;
  if (authMode === "firebase" || persistenceMode === "firestore") {
    const firebaseApp = getApps()[0] ?? initializeApp(firebaseOptions());
    firebaseAuth = getAuth(firebaseApp);
    const db = getFirestore(firebaseApp);
    db.settings({ ignoreUndefinedProperties: true });
    repository = persistenceMode === "firestore"
      ? new FirestoreRepository(db)
      : new MemoryRepository();
  } else {
    repository = new MemoryRepository();
  }

  if (persistenceMode === "memory") await seedDemoDevice(repository);
  const service = new IrrigationService(
    repository,
    () => new Date(),
    positiveInteger("COMMAND_TIMEOUT_SECONDS", 20),
    positiveInteger("DEVICE_OFFLINE_SECONDS", 20),
  );
  const app = createApp({
    service,
    appAuth: createAppAuth({ mode: authMode, firebaseAuth }),
    deviceAuth: createDeviceAuth(repository),
  });
  return { app, repository, service };
}

function firebaseOptions(): AppOptions {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (serviceAccountJson) {
    let value: unknown;
    try {
      value = JSON.parse(serviceAccountJson);
    } catch {
      throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON");
    }
    if (!value || typeof value !== "object") throw new Error("Invalid Firebase service account");
    const account = value as Record<string, unknown>;
    if (
      typeof account.project_id !== "string" ||
      typeof account.client_email !== "string" ||
      typeof account.private_key !== "string"
    ) throw new Error("Firebase service account is missing project_id, client_email, or private_key");
    return {
      projectId: projectId ?? account.project_id,
      credential: cert({
        projectId: account.project_id,
        clientEmail: account.client_email,
        privateKey: account.private_key,
      }),
    };
  }
  if (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    return { projectId: projectId ?? "irrigacao-local" };
  }
  return { projectId, credential: applicationDefault() };
}

async function seedDemoDevice(repository: Repository) {
  const deviceId = process.env.DEMO_DEVICE_ID ?? "demo-device-001";
  if (await repository.getDevice(deviceId)) return;
  const key = process.env.DEMO_DEVICE_KEY ?? "replace-this-local-key";
  await repository.saveDevice({
    deviceId,
    ownerUid: process.env.DEMO_USER_ID ?? "demo-user",
    siteId: "demo-site",
    name: "Setor demonstrativo",
    deviceKeyHash: hashDeviceKey(key),
    confirmedValveState: "CLOSED",
    automation: {
      enabled: true,
      startThresholdPercent: 35,
      stopThresholdPercent: 45,
      maximumDurationSeconds: 120,
    },
  });
}

function positiveInteger(name: string, fallback: number) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < 1) throw new Error(`${name} must be a positive integer`);
  return value;
}

function environmentChoice<const T extends readonly string[]>(
  name: string,
  choices: T,
  fallback: T[number],
): T[number] {
  const value = process.env[name] ?? fallback;
  if (!choices.includes(value)) throw new Error(`${name} must be one of: ${choices.join(", ")}`);
  return value;
}
