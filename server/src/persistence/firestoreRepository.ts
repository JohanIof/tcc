import type { Firestore } from "firebase-admin/firestore";
import type { Device, DeviceEvent, IrrigationCommand } from "../domain/models.js";
import type { TelemetryInput } from "../domain/schemas.js";
import type { Repository } from "./repository.js";

export class FirestoreRepository implements Repository {
  constructor(private readonly db: Firestore) {}

  async getDevice(deviceId: string): Promise<Device | undefined> {
    const credential = await this.db.doc(`deviceCredentials/${deviceId}`).get();
    if (!credential.exists) return undefined;
    const { ownerUid, deviceKeyHash } = credential.data() as {
      ownerUid: string;
      deviceKeyHash: string;
    };
    const snapshot = await this.db.doc(`users/${ownerUid}/devices/${deviceId}`).get();
    if (!snapshot.exists) return undefined;
    return { ...(snapshot.data() as Omit<Device, "deviceKeyHash">), deviceKeyHash };
  }

  async saveDevice(device: Device): Promise<void> {
    const { deviceKeyHash, ...publicDevice } = device;
    const batch = this.db.batch();
    batch.set(this.db.doc(`users/${device.ownerUid}/devices/${device.deviceId}`), publicDevice);
    batch.set(this.db.doc(`deviceCredentials/${device.deviceId}`), {
      ownerUid: device.ownerUid,
      deviceKeyHash,
    });
    await batch.commit();
  }

  async saveReading(device: Device, reading: TelemetryInput): Promise<"created" | "duplicate"> {
    const ref = this.db.doc(
      `users/${device.ownerUid}/devices/${device.deviceId}/readings/${reading.readingId}`,
    );
    return this.db.runTransaction(async (transaction) => {
      const existing = await transaction.get(ref);
      if (existing.exists) return "duplicate" as const;
      transaction.create(ref, reading);
      return "created" as const;
    });
  }

  async createCommandUnlessPending(command: IrrigationCommand) {
    const collection = this.db.collection(
      `users/${command.ownerUid}/devices/${command.deviceId}/commands`,
    );
    return this.db.runTransaction(async (transaction) => {
      const pending = await transaction.get(collection.where("status", "==", "PENDING"));
      const commands = pending.docs.map((document) => document.data() as IrrigationCommand);
      const existing = commands.find((item) => item.desiredState === command.desiredState);
      if (existing) return { result: "existing" as const, command: existing };
      if (commands.length > 0) return { result: "conflict" as const };
      transaction.create(this.commandRef(command), command);
      return { result: "created" as const, command };
    });
  }

  async saveCommand(command: IrrigationCommand): Promise<void> {
    await this.commandRef(command).set(command);
  }

  async getCommand(commandId: string): Promise<IrrigationCommand | undefined> {
    const snapshot = await this.db
      .collectionGroup("commands")
      .where("commandId", "==", commandId)
      .limit(1)
      .get();
    return snapshot.empty ? undefined : (snapshot.docs[0]?.data() as IrrigationCommand);
  }

  async listPendingCommands(deviceId: string): Promise<IrrigationCommand[]> {
    const snapshot = await this.db
      .collectionGroup("commands")
      .where("deviceId", "==", deviceId)
      .where("status", "==", "PENDING")
      .get();
    return snapshot.docs
      .map((document) => document.data() as IrrigationCommand)
      .sort((left, right) => left.requestedAt.localeCompare(right.requestedAt));
  }

  async saveEvent(event: DeviceEvent): Promise<void> {
    await this.db.doc(`users/${event.ownerUid}/events/${event.eventId}`).set(event);
  }

  private commandRef(command: IrrigationCommand) {
    return this.db.doc(
      `users/${command.ownerUid}/devices/${command.deviceId}/commands/${command.commandId}`,
    );
  }
}
