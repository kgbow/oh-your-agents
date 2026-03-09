import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { registerMockAgents } from "../../agents/adapters/mock.js";
import { createAgentRegistry } from "../../agents/registry.js";
import { createArtifactStore } from "../../artifacts/artifact-store.js";
import { createOrchestrator } from "../../core/orchestrator.js";
import { createPolicyEngine } from "../../core/policy.js";
import type { CliEnvironment } from "../index.js";

export async function runVerifyCommand(environment: Pick<CliEnvironment, "write">): Promise<void> {
  const storageRoot = await mkdtemp(join(tmpdir(), "agent-orchestration-verify-"));
  const { createDatabase } = await import("../../store/sqlite/db.js");
  const database = createDatabase(":memory:");

  try {
    const registry = createAgentRegistry();
    registerMockAgents(registry);

    const orchestrator = createOrchestrator({
      database,
      registry,
      policy: createPolicyEngine({
        maxDepth: 6,
        maxConcurrency: 1,
        requireManualApproval: false
      }),
      artifactStore: createArtifactStore(join(storageRoot, "artifacts")),
      createRunId() {
        return "verify-run";
      }
    });

    const state = await orchestrator.start({ goal: "Verify mock workflow" });
    const succeededNodes = state.nodes.filter((node) => node.status === "succeeded").length;
    const failedNodes = state.nodes.filter((node) => node.status === "failed").length;

    if (state.status !== "succeeded" || failedNodes > 0) {
      environment.write(
        `Verification failed: run=${state.run.id} status=${state.status} nodes=${succeededNodes}/${state.nodes.length} failed=${failedNodes}`
      );
      process.exitCode = 1;
      return;
    }

    environment.write(
      `Verification passed: run=${state.run.id} status=${state.status} nodes=${succeededNodes}/${state.nodes.length} events=${state.events.length} artifacts=${state.artifacts.length}`
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    environment.write(`Verification failed: ${message}`);
    process.exitCode = 1;
  } finally {
    database.close();
    await rm(storageRoot, { recursive: true, force: true });
  }
}
