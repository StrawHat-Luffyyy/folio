import "server-only";
import { SeverityNumber, type Logger } from "@opentelemetry/api-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import {
  BatchLogRecordProcessor,
  LoggerProvider,
} from "@opentelemetry/sdk-logs";
import { missingConfigMessage, posthogHost, posthogToken } from "./config";

let provider: LoggerProvider | null = null;
let logger: Logger | null = null;

/**
 * A dedicated logger that sends to PostHog Logs. Only lines written through
 * `logInfo` / `logError` are exported; the app's other logs are untouched.
 * Returns null when PostHog isn't configured.
 */
function getLogger(): Logger | null {
  if (!posthogToken || !posthogHost || missingConfigMessage()) return null;
  if (!logger) {
    provider = new LoggerProvider({
      resource: resourceFromAttributes({ "service.name": "folio" }),
      processors: [
        new BatchLogRecordProcessor({
          exporter: new OTLPLogExporter({
            url: `${posthogHost.replace(/\/+$/, "")}/i/v1/logs`,
            headers: {
              Authorization: `Bearer ${posthogToken}`,
              "Content-Type": "application/json",
            },
          }),
        }),
      ],
    });
    // Take the logger from our own provider, not the global `logs` API.
    logger = provider.getLogger("folio");
  }
  return logger;
}

function emit(
  severityNumber: SeverityNumber,
  severityText: string,
  body: string,
  attributes?: Record<string, string | number | boolean>,
) {
  try {
    getLogger()?.emit({ body, severityNumber, severityText, attributes });
  } catch {
    // Logging must never break the app.
  }
}

export function logInfo(
  body: string,
  attributes?: Record<string, string | number | boolean>,
) {
  emit(SeverityNumber.INFO, "INFO", body, attributes);
}

export function logError(
  body: string,
  attributes?: Record<string, string | number | boolean>,
) {
  emit(SeverityNumber.ERROR, "ERROR", body, attributes);
}

/** Sends anything still queued. Called only when the process is shutting down. */
export async function flushLogs() {
  try {
    await provider?.forceFlush();
  } catch {
    // Ignore delivery failures at shutdown.
  }
}
