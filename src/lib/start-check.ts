import "server-only";

import { settingProblems } from "@/lib/demo-login-settings";

/**
 * Outside development the server does not start without a demo
 * credential, a service credential and a session secret of its own: a
 * demo open to anyone, or signed with a key everyone can read, is worse
 * than one that is down.
 *
 * Node only: imported by `src/instrumentation.ts` on that runtime.
 */
export function refuseToStartWithoutSettings(): void {
  const problems = settingProblems();
  if (problems.length > 0) {
    console.error(
      `The server cannot start. Set these (see .env.example):\n${problems.join("\n")}`
    );
    // A thrown error only fails each request with a 500 and leaves the
    // server up, looking healthy to whatever started it.
    process.exit(1);
  }
}
