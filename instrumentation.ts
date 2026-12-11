export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { SeverityNumber } = await import("@opentelemetry/api-logs");
  const { loggerProvider, posthogLogger } = await import("./lib/posthog-logs");

  // Emit and move on: never wait on delivery before the server starts serving.
  posthogLogger?.emit({
    body: "folio server started",
    severityNumber: SeverityNumber.INFO,
    severityText: "INFO",
    attributes: {
      runtime: process.env.NEXT_RUNTIME ?? "nodejs",
      environment: process.env.NODE_ENV ?? "unknown",
    },
  });

  // Flush only at shutdown, best effort.
  if (loggerProvider) {
    process.once("beforeExit", () => {
      loggerProvider.forceFlush().catch(() => {});
    });
  }
}
