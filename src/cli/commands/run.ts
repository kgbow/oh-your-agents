import { join } from "node:path";
import { createAgentRegistry } from "../../agents/registry.js";
import { registerMockAgents } from "../../agents/adapters/mock.js";
import { createArtifactStore } from "../../artifacts/artifact-store.js";
import { createOrchestrator } from "../../core/orchestrator.js";
import { createPolicyEngine } from "../../core/policy.js";
import type { CliEnvironment } from "../index.js";

export async function runRunCommand(args: string[], environment: CliEnvironment): Promise<void> {
  const goal = readGoalArgument(args);
  const registry = createAgentRegistry();
  registerMockAgents(registry);

  const orchestrator = createOrchestrator({
    database: environment.database,
    registry,
    policy: createPolicyEngine({
      maxDepth: 6,
      maxConcurrency: 1,
      requireManualApproval: true
    }),
    artifactStore: createArtifactStore(join(environment.storageRoot, "artifacts")),
    createRunId: environment.createRunId
  });

  const state = await orchestrator.start({ goal });
  environment.write(`Created run ${state.run.id} (${state.run.status}) for goal: ${state.run.goal}`);
}

function readGoalArgument(args: string[]): string {
  const goalFlagIndex = args.indexOf("--goal");
  const goal = goalFlagIndex >= 0 ? args[goalFlagIndex + 1] : undefined;

  if (!goal) {
    throw new Error("Missing required --goal argument");
  }

  return goal;
}
