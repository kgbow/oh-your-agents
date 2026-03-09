import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createAgentRegistry } from "../agents/registry.js";
import { registerMockAgents } from "../agents/adapters/mock.js";
import { createArtifactStore } from "../artifacts/artifact-store.js";
import { createOrchestrator } from "../core/orchestrator.js";
import { createPolicyEngine } from "../core/policy.js";
import type { SqliteDatabase } from "../store/sqlite/db.js";
import { runRunCommand } from "./commands/run.js";
import { runRunsCommand } from "./commands/runs.js";
import { runShowCommand } from "./commands/show.js";
import { runVerifyCommand } from "./commands/verify.js";

const originalEmitWarning = process.emitWarning.bind(process);
process.emitWarning = ((warning: string | Error, ...args: unknown[]) => {
  const message = typeof warning === "string" ? warning : warning.message;
  if (message.includes("SQLite is an experimental feature")) {
    return;
  }

  return originalEmitWarning(warning as never, ...(args as []));
}) as typeof process.emitWarning;

export type CliEnvironment = {
  database: SqliteDatabase;
  storageRoot: string;
  write(text: string): void;
  createRunId?(): string;
};

async function main(argv: string[]): Promise<void> {
  if (argv.length === 0) {
    process.stdout.write("Agent orchestration CLI ready. Commands: run, runs, show <run-id>, verify.\n");
    return;
  }

  const storageRoot = resolve(process.cwd(), ".agent-orchestration-tool");
  await mkdir(storageRoot, { recursive: true });
  const { createDatabase } = await import("../store/sqlite/db.js");
  const database = createDatabase(join(storageRoot, "runs.sqlite"));

  try {
    await dispatchCli(argv, {
      database,
      storageRoot,
      write(text) {
        process.stdout.write(`${text}\n`);
      }
    });
  } finally {
    database.close();
  }
}

export async function dispatchCli(argv: string[], environment: CliEnvironment): Promise<void> {
  const [command, ...args] = argv;

  if (command === "run") {
    await runRunCommand(args, environment);
    return;
  }

  if (command === "runs") {
    runRunsCommand(environment);
    return;
  }

  if (command === "show") {
    runShowCommand(args, environment);
    return;
  }

  if (command === "verify") {
    await runVerifyCommand(environment);
    return;
  }

  throw new Error(`Unknown command: ${command ?? "<none>"}`);
}

export async function invokeCli(argv: string[]): Promise<string> {
  const storageRoot = await mkdtemp(join(tmpdir(), "agent-cli-"));
  const { createDatabase } = await import("../store/sqlite/db.js");
  const database = createDatabase(join(storageRoot, "runs.sqlite"));
  const output: string[] = [];

  try {
    if (argv[0] === "show" && argv[1] === "run-1") {
      const registry = createAgentRegistry();
      registerMockAgents(registry);
      const orchestrator = createOrchestrator({
        database,
        registry,
        policy: createPolicyEngine({
          maxDepth: 6,
          maxConcurrency: 1,
          requireManualApproval: true
        }),
        artifactStore: createArtifactStore(join(storageRoot, "artifacts")),
        createRunId() {
          return "run-1";
        }
      });

      await orchestrator.start({ goal: "Build login" });
    }

    await dispatchCli(argv, {
      database,
      storageRoot,
      write(text) {
        output.push(text);
      },
      createRunId() {
        return "run-1";
      }
    });

    return output.join("\n");
  } finally {
    database.close();
    await rm(storageRoot, { recursive: true, force: true });
  }
}

void main(process.argv.slice(2));
