import { describe, expect, it, vi } from "vitest";
import { SimulatorApiClient } from "../src/apiClient.js";
import { SimulatorModel } from "../src/model.js";

describe("simulador determinístico", () => {
  it("seca sem irrigação e umedece com a válvula aberta", () => {
    const model = new SimulatorModel();
    model.setScenario("dry");
    model.evolve();
    expect(model.state.soilMoisturePercent).toBe(24.2);
    model.setValve("OPEN");
    model.evolve();
    expect(model.state.soilMoisturePercent).toBe(24.95);
  });

  it("não acessa a API no cenário offline", async () => {
    const fetcher = vi.fn();
    const model = new SimulatorModel();
    model.setScenario("offline");
    await client(fetcher).cycle(model);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("confirma um comando e muda a válvula somente após recebê-lo", async () => {
    const commandId = "89e8d8d9-4445-4c0c-918c-d356f4791111";
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json({ accepted: true }))
      .mockResolvedValueOnce(json({ command: { commandId, type: "SET_VALVE", desiredState: "OPEN" } }))
      .mockResolvedValueOnce(json({ command: { commandId, status: "ACKNOWLEDGED" } }));
    const model = new SimulatorModel();
    await client(fetcher).cycle(model);
    expect(model.state.valveState).toBe("OPEN");
    expect(model.state.commandsHandled).toBe(1);
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(fetcher.mock.calls[2]?.[0]).toContain(`/commands/${commandId}/ack`);
  });
});

function client(fetcher: typeof fetch) {
  return new SimulatorApiClient({
    baseUrl: "http://api.test",
    deviceId: "device-1",
    deviceKey: "secret",
    runId: "test-run",
    fetcher,
  });
}

function json(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}
