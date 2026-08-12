import express, { type ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import type { RequestHandler } from "express";
import type { IrrigationService } from "./services/irrigationService.js";
import { ApiError } from "./services/errors.js";
import { createV1Router } from "./routes/v1.js";

export function createApp(options: {
  service: IrrigationService;
  appAuth: RequestHandler;
  deviceAuth: RequestHandler;
}) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));

  app.get("/health", (_request, response) => {
    response.json({ status: "ok", service: "irrigacao-iot-api", apiVersion: "v1" });
  });
  app.use("/api/v1", createV1Router(options));
  app.use((_request, response) => {
    response.status(404).json({ error: "route_not_found" });
  });

  const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
    if (error instanceof ZodError) {
      response.status(400).json({ error: "validation_error", issues: error.issues });
      return;
    }
    if (error instanceof ApiError) {
      response.status(error.status).json({ error: error.code, message: error.message });
      return;
    }
    console.error(error);
    response.status(500).json({ error: "internal_error" });
  };
  app.use(errorHandler);
  return app;
}
