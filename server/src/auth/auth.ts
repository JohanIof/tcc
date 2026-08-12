import type { RequestHandler } from "express";
import type { Auth } from "firebase-admin/auth";
import type { Repository } from "../persistence/repository.js";
import { deviceKeyMatches } from "./hash.js";

declare global {
  namespace Express {
    interface Request {
      authUser?: { uid: string };
      authenticatedDeviceId?: string;
    }
  }
}

function bearerToken(header: string | undefined): string | undefined {
  const match = header?.match(/^Bearer\s+(.+)$/i);
  return match?.[1];
}

export function createAppAuth(options: {
  mode: "demo" | "firebase";
  firebaseAuth?: Auth;
}): RequestHandler {
  return async (request, response, next) => {
    try {
      const token = bearerToken(request.header("authorization"));
      if (!token) {
        response.status(401).json({ error: "missing_bearer_token" });
        return;
      }
      if (options.mode === "demo") {
        if (process.env.NODE_ENV === "production") {
          response.status(503).json({ error: "demo_auth_disabled_in_production" });
          return;
        }
        const uid = token.startsWith("demo:") ? token.slice(5) : "";
        if (!uid) {
          response.status(401).json({ error: "invalid_demo_token" });
          return;
        }
        request.authUser = { uid };
      } else {
        if (!options.firebaseAuth) throw new Error("Firebase Auth is not configured");
        const decoded = await options.firebaseAuth.verifyIdToken(token);
        request.authUser = { uid: decoded.uid };
      }
      next();
    } catch {
      response.status(401).json({ error: "invalid_bearer_token" });
    }
  };
}

export function createDeviceAuth(repository: Repository): RequestHandler {
  return async (request, response, next) => {
    const rawDeviceId = request.params.deviceId;
    const deviceId = Array.isArray(rawDeviceId) ? rawDeviceId[0] : rawDeviceId;
    const suppliedKey = request.header("x-device-key");
    if (!deviceId || !suppliedKey) {
      response.status(401).json({ error: "missing_device_credentials" });
      return;
    }
    const device = await repository.getDevice(deviceId);
    if (!device || !deviceKeyMatches(suppliedKey, device.deviceKeyHash)) {
      response.status(401).json({ error: "invalid_device_credentials" });
      return;
    }
    request.authenticatedDeviceId = deviceId;
    next();
  };
}
