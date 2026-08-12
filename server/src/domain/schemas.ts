import { z } from "zod";

export const valveStateSchema = z.enum(["OPEN", "CLOSED"]);
export const commandStatusSchema = z.enum([
  "PENDING",
  "ACKNOWLEDGED",
  "REJECTED",
  "FAILED",
  "TIMEOUT",
]);
export const commandSourceSchema = z.enum(["MANUAL", "AUTOMATIC"]);

export const telemetrySchema = z.object({
  schemaVersion: z.literal("1.0"),
  readingId: z.string().min(1).max(128),
  recordedAt: z.string().datetime({ offset: true }),
  soilMoisturePercent: z.number().min(0).max(100),
  temperatureCelsius: z.number().min(-30).max(80),
  valveState: valveStateSchema,
}).strict();

export const createCommandSchema = z.object({
  type: z.literal("SET_VALVE"),
  desiredState: valveStateSchema,
  maximumDurationSeconds: z.number().int().min(1).max(86_400).optional(),
}).strict();

export const commandAckSchema = z.object({
  result: z.enum(["ACKNOWLEDGED", "REJECTED", "FAILED"]),
  appliedState: valveStateSchema.optional(),
  acknowledgedAt: z.string().datetime({ offset: true }),
  error: z.string().min(1).max(500).optional(),
}).strict().superRefine((ack, context) => {
  if (ack.result === "ACKNOWLEDGED" && !ack.appliedState) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["appliedState"],
      message: "appliedState is required for an acknowledged command",
    });
  }
  if (ack.result !== "ACKNOWLEDGED" && !ack.error) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["error"],
      message: "error is required for a rejected or failed command",
    });
  }
});

export const automationSettingsSchema = z.object({
  enabled: z.boolean(),
  startThresholdPercent: z.number().min(0).max(99),
  stopThresholdPercent: z.number().min(1).max(100),
  maximumDurationSeconds: z.number().int().min(1).max(86_400),
}).strict().superRefine((settings, context) => {
  if (settings.stopThresholdPercent <= settings.startThresholdPercent) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["stopThresholdPercent"],
      message: "stopThresholdPercent must be greater than startThresholdPercent",
    });
  }
});

export type TelemetryInput = z.infer<typeof telemetrySchema>;
export type CommandAckInput = z.infer<typeof commandAckSchema>;
export type AutomationSettings = z.infer<typeof automationSettingsSchema>;
export type ValveState = z.infer<typeof valveStateSchema>;
export type CommandStatus = z.infer<typeof commandStatusSchema>;
export type CommandSource = z.infer<typeof commandSourceSchema>;
