/**
 * Runs once as the server starts, before it takes a request.
 */
export async function register() {
  // The build runs this too, and a build carries no secrets: one build
  // serves any environment, and is checked where it starts.
  if (
    process.env.NEXT_RUNTIME === "nodejs" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    const { refuseToStartWithoutSettings } = await import("@/lib/start-check");
    refuseToStartWithoutSettings();
  }
}
