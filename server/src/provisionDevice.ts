import { createRuntime } from "./runtime.js";
import { hashDeviceKey } from "./auth/hash.js";

const required = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
};

const deviceId = required("DEVICE_ID");
const { repository } = await createRuntime();
if (await repository.getDevice(deviceId)) throw new Error(`Device ${deviceId} already exists`);
await repository.saveDevice({
  deviceId,
  ownerUid: required("OWNER_UID"),
  siteId: required("SITE_ID"),
  name: process.env.DEVICE_NAME ?? deviceId,
  deviceKeyHash: hashDeviceKey(required("DEVICE_KEY")),
  confirmedValveState: "CLOSED",
  automation: {
    enabled: true,
    startThresholdPercent: 35,
    stopThresholdPercent: 45,
    maximumDurationSeconds: 120,
  },
});
console.log(`Device ${deviceId} provisioned; the key itself was not stored or printed.`);
