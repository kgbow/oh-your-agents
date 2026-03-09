import type { EventRecord } from "../../domain/types.js";
import type { CliEnvironment } from "../index.js";

export function runShowCommand(args: string[], environment: CliEnvironment): void {
  const runId = args[0];

  if (!runId) {
    throw new Error("Missing required run ID");
  }

  const run = environment.database.runs.getById(runId);
  if (!run) {
    throw new Error(`Run ${runId} not found`);
  }

  const nodes = environment.database.nodes.listByRunId(runId);
  const events = environment.database.events.listByRunId(runId);
  const artifacts = environment.database.artifacts.listByRunId(runId);

  environment.write(`Run ${run.id}`);
  environment.write(`Status: ${run.status}`);
  environment.write(`Template: ${run.templateName}`);
  environment.write(`Goal: ${run.goal}`);
  environment.write("Nodes:");

  for (const node of nodes) {
    const latestEvent = getLatestNodeEvent(events, node.id);
    const nodeArtifacts = artifacts.filter((artifact) => artifact.nodeId === node.id);
    const dependencyLabel = node.dependsOnNodeIds.length > 0 ? node.dependsOnNodeIds.join(", ") : "none";
    environment.write(
      `- ${node.agentType} | ${node.status} | depends on ${dependencyLabel} | latest: ${latestEvent?.type ?? "none"}`
    );

    if (nodeArtifacts.length === 0) {
      environment.write("  artifact: none");
      continue;
    }

    for (const artifact of nodeArtifacts) {
      environment.write(`  artifact: ${artifact.kind} -> ${artifact.path}`);
    }
  }

  environment.write("Timeline:");
  for (const event of events) {
    const scope = event.nodeId ? `${event.nodeId} ` : "";
    environment.write(`- ${event.timestamp} | ${scope}${event.type} | ${event.detail}`);
  }
}

function getLatestNodeEvent(events: EventRecord[], nodeId: string): EventRecord | undefined {
  return [...events].reverse().find((event) => event.nodeId === nodeId);
}
