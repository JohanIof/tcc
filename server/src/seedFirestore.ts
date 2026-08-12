import { createRuntime } from "./runtime.js";
import { hashDeviceKey } from "./auth/hash.js";

process.env.AUTH_MODE = "firebase";
process.env.PERSISTENCE_MODE = "firestore";
const deviceKey = process.env.DEMO_DEVICE_KEY;
if (!deviceKey || deviceKey === "replace-this-local-key") {
  throw new Error("Set DEMO_DEVICE_KEY to a strong, non-default key before seeding Firestore");
}

const deviceId = process.env.DEMO_DEVICE_ID ?? "demo-device-001";
const { repository } = await createRuntime();
if (await repository.getDevice(deviceId)) {
  console.log(`Device ${deviceId} already exists; no credential was changed.`);
} else {
  await repository.saveDevice({
    deviceId,
    ownerUid: process.env.DEMO_USER_ID ?? "demo-user",
    siteId: process.env.DEMO_SITE_ID ?? "demo-site",
    name: "Setor demonstrativo",
    deviceKeyHash: hashDeviceKey(deviceKey),
    confirmedValveState: "CLOSED",
    automation: {
      enabled: true,
      startThresholdPercent: 35,
      stopThresholdPercent: 45,
      maximumDurationSeconds: 120,
    },
  });
  console.log(`Device ${deviceId} created; its plaintext key was not stored or printed.`);
}
