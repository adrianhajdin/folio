import posthog from "posthog-js"
import { browserBaseProperties } from "@/lib/analytics/client"
import { browserSwarm } from "@/lib/analytics/swarm"

// Leave missing tokens unset and leave the client uninitialized rather than passing an empty or placeholder key.
const rawToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
const token = rawToken?.trim()

if (token) {
  posthog.init(token, {
    api_host: "/ingest",
    ui_host: process.env.NEXT_PUBLIC_POSTHOG_HOST?.includes("eu.") ? "https://eu.posthog.com" : "https://us.posthog.com", // The PostHog app for your region
    // Include the defaults option as required by PostHog
    defaults: "2026-08-30",
    // Enables capturing unhandled exceptions via Error Tracking
    capture_exceptions: true,
    // PostHog drops every event from a browser that looks automated, which AI test users' browsers do.
    opt_out_useragent_filter: browserSwarm() !== null,
    // PostHog sends some events while starting up, before register() below. Mark those too.
    before_send: (event) => {
      if (!event || event.event === "$snapshot") return event // Replay data, not an event.
      const { simulated } = event.properties
      return { ...event, properties: { ...event.properties, ...browserBaseProperties({ simulated }) } }
    },
    // Turn on debug in development mode
    debug: process.env.NODE_ENV === "development",
  })
  // environment, simulated and the AI test user go on every event, including $pageview and $exception.
  posthog.register(browserBaseProperties())
} else if (process.env.NODE_ENV === "development") {
  console.error("NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured")
}
