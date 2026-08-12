import { z } from "zod";
import type { SimulatorModel } from "./model.js";

const commandSchema = z.object({
  command: z.object({
    commandId: z.string().uuid(),
    type: z.literal("SET_VALVE"),
    desiredState: z.enum(["OPEN", "CLOSED"]),
  }).nullable(),
});

export class SimulatorApiClient {
  private readingSequence = 0;

  constructor(
    private readonly options: {
      baseUrl: string;
      deviceId: string;
      deviceKey: string;
      runId: string;
      fetcher?: typeof fetch;
    },
  ) {}

  async cycle(model: SimulatorModel) {
    model.evolve();
    if (!model.state.running || model.state.scenario === "offline") return;
    try {
      await this.sendTelemetry(model);
      const command = await this.nextCommand();
      if (command) {
        if (model.state.scenario === "ack-failure") {
          await this.ack(command.commandId, {
            result: "FAILED",
            error: "Falha simulada no acionamento da válvula",
          });
        } else {
          model.setValve(command.desiredState);
          await this.ack(command.commandId, {
            result: "ACKNOWLEDGED",
            appliedState: command.desiredState,
          });
        }
        model.state.commandsHandled += 1;
      }
      model.state.lastError = null;
    } catch (error) {
      model.state.lastError = error instanceof Error ? error.message : String(error);
    }
  }

  private async sendTelemetry(model: SimulatorModel) {
    this.readingSequence += 1;
    await this.request(`/api/v1/devices/${encodeURIComponent(this.options.deviceId)}/telemetry`, {
      method: "POST",
      body: JSON.stringify({
        schemaVersion: "1.0",
        readingId: `${this.options.runId}-${String(this.readingSequence).padStart(6, "0")}`,
        recordedAt: new Date().toISOString(),
        soilMoisturePercent: model.state.soilMoisturePercent,
        temperatureCelsius: model.state.temperatureCelsius,
        valveState: model.state.valveState,
      }),
    });
    model.state.readingsSent += 1;
  }

  private async nextCommand() {
    const response = await this.request(
      `/api/v1/devices/${encodeURIComponent(this.options.deviceId)}/commands/next`,
    );
    return commandSchema.parse(response).command;
  }

  private async ack(
    commandId: string,
    result:
      | { result: "ACKNOWLEDGED"; appliedState: "OPEN" | "CLOSED" }
      | { result: "FAILED"; error: string },
  ) {
    await this.request(
      `/api/v1/devices/${encodeURIComponent(this.options.deviceId)}/commands/${commandId}/ack`,
      {
        method: "POST",
        body: JSON.stringify({ ...result, acknowledgedAt: new Date().toISOString() }),
      },
    );
  }

  private async request(path: string, init: RequestInit = {}) {
    const fetcher = this.options.fetcher ?? fetch;
    const response = await fetcher(`${this.options.baseUrl.replace(/\/$/, "")}${path}`, {
      ...init,
      headers: {
        "content-type": "application/json",
        "x-device-key": this.options.deviceKey,
        ...init.headers,
      },
    });
    const data = await response.json().catch(() => null);
    if (!response.ok) throw new Error(`API ${response.status}: ${JSON.stringify(data)}`);
    return data;
  }
}
