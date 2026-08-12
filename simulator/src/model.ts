export type Scenario = "normal" | "dry" | "offline" | "ack-failure";
export type ValveState = "OPEN" | "CLOSED";

export interface SimulatorSnapshot {
  scenario: Scenario;
  soilMoisturePercent: number;
  temperatureCelsius: number;
  valveState: ValveState;
  running: boolean;
  readingsSent: number;
  commandsHandled: number;
  lastError: string | null;
}

export class SimulatorModel {
  readonly state: SimulatorSnapshot = {
    scenario: "normal",
    soilMoisturePercent: 42,
    temperatureCelsius: 29,
    valveState: "CLOSED",
    running: true,
    readingsSent: 0,
    commandsHandled: 0,
    lastError: null,
  };

  setScenario(scenario: Scenario) {
    this.state.scenario = scenario;
    if (scenario === "dry") this.state.soilMoisturePercent = 25;
  }

  setMoisture(value: number) {
    this.state.soilMoisturePercent = clamp(round(value), 0, 100);
  }

  setValve(value: ValveState) {
    this.state.valveState = value;
  }

  evolve() {
    const delta = this.state.valveState === "OPEN"
      ? this.state.scenario === "dry" ? 0.75 : 1.25
      : this.state.scenario === "dry" ? -0.8 : -0.15;
    this.state.soilMoisturePercent = clamp(round(this.state.soilMoisturePercent + delta), 0, 100);
  }
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

function round(value: number) {
  return Math.round(value * 100) / 100;
}
