import type { ArtifactStore } from "../artifacts/artifact-store.js";
import type { AgentRegistry } from "../agents/registry.js";
import type {
  ArtifactRef,
  EventRecord,
  NodeExecutionOutput,
  TaskNode,
  WorkflowRun
} from "../domain/types.js";
import { createExecutor, type Executor } from "./executor.js";
import { getReadyNodes, getWorkflowStatus } from "./dag.js";
import type { PolicyEngine } from "./policy.js";

export type SchedulerDependencies = {
  registry: AgentRegistry;
  policy: PolicyEngine;
  artifactStore: ArtifactStore;
};

export type SchedulerResult = {
  run: WorkflowRun;
  nodes: TaskNode[];
  events: EventRecord[];
  artifacts: ArtifactRef[];
  status: WorkflowRun["status"];
};

export type Scheduler = {
  runToCompletion(input: RunToCompletionInput): Promise<SchedulerResult>;
};

export type RunToCompletionInput = {
  run: WorkflowRun;
  nodes: TaskNode[];
};

export function createScheduler(dependencies: SchedulerDependencies): Scheduler {
  const executor = createExecutor({ registry: dependencies.registry });

  return {
    async runToCompletion(input) {
      let run: WorkflowRun = {
        ...input.run,
        status: "running",
        updatedAt: new Date().toISOString()
      };
      const nodes = input.nodes.map((node) => ({ ...node }));
      const events: EventRecord[] = [];
      const artifacts: ArtifactRef[] = [];

      while (true) {
        const workflowStatus = getWorkflowStatus(nodes);

        if (workflowStatus === "succeeded" || workflowStatus === "failed") {
          run = {
            ...run,
            status: workflowStatus,
            updatedAt: new Date().toISOString()
          };

          return {
            run,
            nodes,
            events,
            artifacts,
            status: workflowStatus
          };
        }

        const readyNodes = getReadyNodes(nodes);

        if (readyNodes.length === 0) {
          run = {
            ...run,
            status: "failed",
            updatedAt: new Date().toISOString()
          };

          return {
            run,
            nodes,
            events,
            artifacts,
            status: run.status
          };
        }

        const concurrencyDecision = dependencies.policy.evaluateConcurrency({
          runningNodeCount: nodes.filter((node) => node.status === "running").length
        });

        if (!concurrencyDecision.allowed) {
          run = {
            ...run,
            status: "failed",
            updatedAt: new Date().toISOString()
          };

          return {
            run,
            nodes,
            events,
            artifacts,
            status: run.status
          };
        }

        const nextNode = readyNodes[0];

        if (!nextNode) {
          throw new Error("Expected at least one ready node");
        }

        const nodeIndex = nodes.findIndex((node) => node.id === nextNode.id);

        if (nodeIndex === -1) {
          throw new Error(`Node ${nextNode.id} not found`);
        }

        nodes[nodeIndex] = {
          ...nodes[nodeIndex],
          status: "running",
          attemptCount: nodes[nodeIndex]!.attemptCount + 1
        };

        events.push(createNodeEvent(run.id, nextNode.id, "node-started", `${nextNode.agentType} started`));

        let output: NodeExecutionOutput;

        try {
          output = await executeNode(executor, {
            run,
            node: nodes[nodeIndex]!,
            artifacts,
            artifactStore: dependencies.artifactStore
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          nodes[nodeIndex] = {
            ...nodes[nodeIndex]!,
            status: "failed"
          };
          events.push(createNodeEvent(run.id, nextNode.id, "node-failed", message));
          run = {
            ...run,
            status: "failed",
            updatedAt: new Date().toISOString()
          };

          return {
            run,
            nodes,
            events,
            artifacts,
            status: run.status
          };
        }

        nodes[nodeIndex] = {
          ...nodes[nodeIndex]!,
          status: output.status
        };
        events.push(...output.events);
        artifacts.push(...output.artifacts);
        run = {
          ...run,
          updatedAt: new Date().toISOString()
        };
      }
    }
  };
}

async function executeNode(
  executor: Executor,
  input: {
    run: WorkflowRun;
    node: TaskNode;
    artifacts: ArtifactRef[];
    artifactStore: ArtifactStore;
  }
): Promise<NodeExecutionOutput> {
  const output = await executor.executeNode({
    run: input.run,
    node: input.node,
    availableArtifacts: input.artifacts
  });

  const summaryArtifact = await input.artifactStore.writeNodeText(input.node.id, "summary", output.summary);
  const artifactRef: ArtifactRef = {
    id: summaryArtifact.id,
    runId: input.run.id,
    nodeId: input.node.id,
    kind: summaryArtifact.kind,
    path: summaryArtifact.path,
    createdAt: summaryArtifact.createdAt
  };

  return {
    ...output,
    artifacts: [...output.artifacts, artifactRef],
    events: [
      ...output.events,
      createNodeEvent(input.run.id, input.node.id, "artifact-created", `Created ${artifactRef.kind} artifact`)
    ]
  };
}

function createNodeEvent(
  runId: string,
  nodeId: string,
  type: EventRecord["type"],
  detail: string
): EventRecord {
  return {
    id: `${nodeId}:${type}:${Date.now()}`,
    runId,
    nodeId,
    type,
    timestamp: new Date().toISOString(),
    detail
  };
}
