import { spawn, ChildProcess } from "child_process";
import { describe, it, expect, afterEach } from "vitest";
import * as path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TIMEOUT_MS = 10000;

// Needs a running MySQL server, configured through the MYSQL_* variables.
describe("stdio mode — client closes stdin", () => {
  let serverProcess: ChildProcess | undefined;

  afterEach(() => {
    serverProcess?.kill("SIGKILL");
  });

  it("exits cleanly once the pool has an open connection", async () => {
    const serverPath = path.resolve(__dirname, "../../dist/index.js");
    const child = spawn("node", [serverPath], {
      env: { ...process.env, IS_REMOTE_MCP: "false" },
      stdio: ["pipe", "pipe", "ignore"],
    });
    serverProcess = child;

    const exit = new Promise<number | null>((resolve) =>
      child.once("exit", (code) => resolve(code)),
    );

    let stdout = "";
    const reply = new Promise<void>((resolve) => {
      child.stdout!.on("data", (chunk: Buffer) => {
        stdout += chunk.toString();
        if (stdout.includes('"id":1')) resolve();
      });
    });

    child.stdin!.write(
      JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "mysql_query", arguments: { sql: "SELECT 1" } },
      }) + "\n",
    );
    await reply;

    child.stdin!.end();

    expect(await exit).toBe(0);
  }, TIMEOUT_MS);
});
