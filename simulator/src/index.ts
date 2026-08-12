import express from "express";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { existsSync } from "node:fs";
import { z } from "zod";
import { SimulatorApiClient } from "./apiClient.js";
import { SimulatorModel } from "./model.js";

const configuration = {
  baseUrl: process.env.API_BASE_URL ?? "http://localhost:3001",
  deviceId: process.env.DEVICE_ID ?? "demo-device-001",
  deviceKey: process.env.DEVICE_KEY ?? "replace-this-local-key",
  runId: process.env.SIMULATOR_RUN_ID ?? `run-${Date.now()}`,
  panelPort: positiveInteger("PANEL_PORT", 4173),
  tickMilliseconds: positiveInteger("TICK_MILLISECONDS", 2000),
};
const model = new SimulatorModel();
const client = new SimulatorApiClient(configuration);
const app = express();
const here = dirname(fileURLToPath(import.meta.url));
const sourcePublicDirectory = join(here, "../public");
const publicDirectory = existsSync(sourcePublicDirectory)
  ? sourcePublicDirectory
  : join(here, "../../public");

app.use(express.json({ limit: "8kb" }));
app.use(express.static(publicDirectory));
app.get("/api/state", (_request, response) => response.json(model.state));
app.post("/api/scenario", (request, response) => {
  const scenario = z.enum(["normal", "dry", "offline", "ack-failure"]).parse(request.body.scenario);
  model.setScenario(scenario);
  response.json(model.state);
});
app.post("/api/moisture", (request, response) => {
  const value = z.number().min(0).max(100).parse(request.body.value);
  model.setMoisture(value);
  response.json(model.state);
});
app.post("/api/running", (request, response) => {
  model.state.running = z.boolean().parse(request.body.running);
  response.json(model.state);
});

let cycling = false;
setInterval(async () => {
  if (cycling) return;
  cycling = true;
  await client.cycle(model);
  cycling = false;
}, configuration.tickMilliseconds);

app.listen(configuration.panelPort, () => {
  console.log(`Simulator panel: http://localhost:${configuration.panelPort}`);
  console.log(`Target API: ${configuration.baseUrl}; device: ${configuration.deviceId}`);
});

function positiveInteger(name: string, fallback: number) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < 1) throw new Error(`${name} must be a positive integer`);
  return value;
}
