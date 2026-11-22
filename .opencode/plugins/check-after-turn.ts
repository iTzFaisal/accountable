import { Plugin } from "@opencode/plugin";
import { spawn } from "node:child_process";

const CHECK_COMMAND = "npm";
const CHECK_ARGS = ["run", "check:quick"];
const MAX_REPORT_LENGTH = 12_000;

type CheckResult = { ok: true } | { ok: false; output: string };

function tail(text: string, limit: number): string {
  return text.length <= limit ? text : `…\n${text.slice(-limit)}`;
}

function runCheck(cwd: string): Promise<CheckResult> {
  return new Promise((resolve) => {
    const child = spawn(CHECK_COMMAND, CHECK_ARGS, {
      cwd,
      shell: process.platform === "win32",
      env: { ...process.env, CI: "1" },
    });

    let output = "";
    const collect = (chunk: Buffer) => {
      output += chunk.toString();
      if (output.length > MAX_REPORT_LENGTH * 2) output = output.slice(-MAX_REPORT_LENGTH);
    };
    child.stdout.on("data", collect);
    child.stderr.on("data", collect);

    child.on("error", (error) => {
      resolve({ ok: false, output: `Could not start npm run check:quick: ${error.message}` });
    });
    child.on("close", (code) => {
      resolve(
        code === 0 ? { ok: true } : { ok: false, output: tail(output.trim(), MAX_REPORT_LENGTH) },
      );
    });
  });
}

export default Plugin.define({
  id: "accountable.check-after-turn",
  async setup(ctx) {
    const blockedThisTurn = new Set<string>();
    const checksInFlight = new Set<string>();

    await ctx.session.hook("prompt", ({ sessionID }) => {
      blockedThisTurn.delete(sessionID);
    });

    const controller = new AbortController();

    void (async () => {
      for await (const event of ctx.event.subscribe({
        types: ["session.execution.succeeded"],
        signal: controller.signal,
      })) {
        const sessionID = event.data.sessionID;
        if (blockedThisTurn.has(sessionID) || checksInFlight.has(sessionID)) continue;

        let session;
        try {
          session = await ctx.session.get({ sessionID });
        } catch (error) {
          console.error("[accountable] could not read session for check-after-turn", error);
          continue;
        }

        if (session.parentID) continue;
        if (session.location.directory !== ctx.location.directory) continue;

        checksInFlight.add(sessionID);
        console.log(`[accountable] running npm run check:quick in ${ctx.location.directory}`);
        void runCheck(ctx.location.directory)
          .then(async (result) => {
            if (result.ok) {
              console.log("[accountable] npm run check:quick passed");
              return;
            }

            blockedThisTurn.add(sessionID);
            console.error("[accountable] npm run check:quick failed; sending the failure back");
            await ctx.session.synthetic({
              sessionID,
              description: "npm run check:quick failed",
              text:
                "The turn ended with a failing `npm run check:quick`. Fix every failure below, " +
                "then finish again. This check blocks at most once per user message, so a second " +
                "failure will not interrupt you.\n\n" +
                "```text\n" +
                result.output +
                "\n```",
            });
          })
          .catch((error) => console.error("[accountable] check-after-turn failed", error))
          .finally(() => checksInFlight.delete(sessionID));
      }
    })().catch((error) => {
      if (!controller.signal.aborted) {
        console.error("[accountable] check-after-turn event stream stopped", error);
      }
    });

    return () => controller.abort();
  },
});
