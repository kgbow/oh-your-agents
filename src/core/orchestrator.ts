import { randomUUID } from "node:crypto";
import type { ArtifactStore } from "../artifacts/artifact-store.js";
import type { AgentRegistry } from "../agents/registry.js";
import type {
  ArtifactRef,
  EventRecord,
  NodeExecutionOutput,
  SubtaskProposal,
  TaskNode,
  WorkflowRun
} from "../domain/types.js";
import type { SqliteDatabase } from "../store/sqlite/db.js";
import { buildWorkflowRun } from "../workflow/builder.js";
import { createExecutor } from "./executor.js";
import { expandDagWithProposal, getReadyNodes, getWorkflowStatus } from "./dag.js";
import type { PolicyEngine } from "./policy.js";

export type OrchestratorDependencies = {
  database: SqliteDatabase;
  registry: AgentRegistry;
  policy: PolicyEngine;
  artifactStore: ArtifactStore;
  createRunId?: () => string;
};

export type Orchestrator = {
  start(input: StartRunInput): Promise<OrchestratorRunState>;
  resume(runId: string): Promise<OrchestratorRunState>;
};

export type StartRunInput = {
  goal: string;
  templateName?: string;
};

export type OrchestratorRunState = {
  run: WorkflowRun;
  nodes: TaskNode[];
  events: EventRecord[];
  proposals: SubtaskProposal[];
  artifacts: ArtifactRef[];
  status: WorkflowRun["status"];
};

export function createOrchestrator(dependencies: OrchestratorDependencies): Orchestrator {
  const executor = createExecutor({ registry: dependencies.registry });

  return {
    async start(input) {
      const built = buildWorkflowRun({
        runId: dependencies.createRunId ? dependencies.createRunId() : createRunId(),
        goal: input.goal,
        templateName: input.templateName ?? "dev-pipeline"
      });

      const run = dependencies.database.runs.create(built.run);
      for (const node of built.nodes) {
        dependencies.database.nodes.create(node);
      }
      dependencies.database.events.create(
        createRunEvent(run.id, "run-created", `Created run for goal: ${run.goal}`)
      );

      return this.resume(run.id);
    },
    async resume(runId) {
      const storedRun = dependencies.database.runs.getById(runId);

      if (!storedRun) {
        throw new Error(`Run ${runId} not found`);
      }

      let run = dependencies.database.runs.update({
        ...storedRun,
        status: storedRun.status === "pending" ? "running" : storedRun.status,
        updatedAt: new Date().toISOString()
      });
      let nodes = dependencies.database.nodes.listByRunId(runId);
      const artifacts = dependencies.database.artifacts.listByRunId(runId);
      const events = dependencies.database.events.listByRunId(runId);
      let proposals = dependencies.database.proposals.listByRunId(runId);

      while (true) {
        const workflowStatus = getWorkflowStatus(nodes);
        if (workflowStatus === "succeeded" || workflowStatus === "failed") {
          run = dependencies.database.runs.update({
            ...run,
            status: workflowStatus,
            updatedAt: new Date().toISOString()
          });

          return {
            run,
            nodes,
            events,
            proposals,
            artifacts,
            status: workflowStatus
          };
        }

        const readyNodes = getReadyNodes(nodes);
        if (readyNodes.length === 0) {
          run = dependencies.database.runs.update({
            ...run,
            status: "failed",
            updatedAt: new Date().toISOString()
          });

          return {
            run,
            nodes,
            events,
            proposals,
            artifacts,
            status: run.status
          };
        }

        const concurrencyDecision = dependencies.policy.evaluateConcurrency({
          runningNodeCount: nodes.filter((node) => node.status === "running").length
        });
        if (!concurrencyDecision.allowed) {
          run = dependencies.database.runs.update({
            ...run,
            status: "failed",
            updatedAt: new Date().toISOString()
          });

          return {
            run,
            nodes,
            events,
            proposals,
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

        nodes[nodeIndex] = dependencies.database.nodes.update({
          ...nodes[nodeIndex]!,
          status: "running",
          attemptCount: nodes[nodeIndex]!.attemptCount + 1
        });
        persistEvent(
          dependencies.database,
          events,
          createNodeEvent(run.id, nextNode.id, "node-started", `${nextNode.agentType} started`)
        );

        let output: NodeExecutionOutput;
        try {
          output = await executor.executeNode({
            run,
            node: nodes[nodeIndex]!,
            availableArtifacts: artifacts
          });
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          nodes[nodeIndex] = dependencies.database.nodes.update({
            ...nodes[nodeIndex]!,
            status: "failed"
          });
          persistEvent(dependencies.database, events, createNodeEvent(run.id, nextNode.id, "node-failed", message));
          run = dependencies.database.runs.update({
            ...run,
            status: "failed",
            updatedAt: new Date().toISOString()
          });

          return {
            run,
            nodes,
            events,
            proposals,
            artifacts,
            status: run.status
          };
        }

        nodes[nodeIndex] = dependencies.database.nodes.update({
          ...nodes[nodeIndex]!,
          status: output.status
        });

        const summaryArtifact = await dependencies.artifactStore.writeNodeText(nextNode.id, "summary", output.summary);
        const artifactRef: ArtifactRef = {
          id: summaryArtifact.id,
          runId: run.id,
          nodeId: nextNode.id,
          kind: summaryArtifact.kind,
          path: summaryArtifact.path,
          createdAt: summaryArtifact.createdAt
        };
        artifacts.push(dependencies.database.artifacts.create(artifactRef));

        for (const event of [
          ...output.events,
          createNodeEvent(run.id, nextNode.id, "artifact-created", `Created ${artifactRef.kind} artifact`)
        ]) {
          persistEvent(dependencies.database, events, event);
        }

        for (const proposal of output.proposals) {
          const storedProposal = dependencies.database.proposals.create({
            ...proposal,
            runId: run.id,
            fromNodeId: nextNode.id,
            depth: nodes[nodeIndex]!.depth + 1
          });
          proposals.push(storedProposal);
          persistEvent(
            dependencies.database,
            events,
            createNodeEvent(run.id, nextNode.id, "proposal-submitted", `Submitted proposal ${storedProposal.title}`)
          );

          const decision = dependencies.policy.evaluateProposal({
            fromNodeDepth: nodes[nodeIndex]!.depth,
            fromAgentType: nextNode.agentType,
            requestedAgentType: storedProposal.requestedAgentType,
            proposalTitle: storedProposal.title,
            existingProposals: proposals
              .filter((existingProposal) => existingProposal.id !== storedProposal.id)
              .map((existingProposal) => ({
                requestedAgentType: existingProposal.requestedAgentType,
                title: existingProposal.title
              }))
          });

          const reviewedProposal = dependencies.database.proposals.update({
            ...storedProposal,
            status: !decision.allowed
              ? "rejected"
              : decision.requiresManualApproval
                ? "proposed"
                : "approved",
            reviewedAt: decision.allowed && decision.requiresManualApproval ? undefined : new Date().toISOString()
          });
          proposals = proposals.map((existingProposal) =>
            existingProposal.id === reviewedProposal.id ? reviewedProposal : existingProposal
          );

          if (reviewedProposal.status === "approved") {
            const createdNode = expandDagWithProposal({
              nodes,
              proposal: reviewedProposal,
              fromNode: nodes[nodeIndex]!
            });
            nodes.push(dependencies.database.nodes.create(createdNode));
            persistEvent(
              dependencies.database,
              events,
              createNodeEvent(run.id, nextNode.id, "proposal-approved", `Approved proposal ${reviewedProposal.title}`)
            );
          } else if (reviewedProposal.status === "rejected") {
            persistEvent(
              dependencies.database,
              events,
              createNodeEvent(
                run.id,
                nextNode.id,
                "proposal-rejected",
                decision.reasons.join("; ") || `Rejected proposal ${reviewedProposal.title}`
              )
            );
          }
        }

        run = dependencies.database.runs.update({
          ...run,
          updatedAt: new Date().toISOString()
        });
      }
    }
  };
}

function createRunId(): string {
  return `run-${randomUUID()}`;
}

function createRunEvent(runId: string, type: EventRecord["type"], detail: string): EventRecord {
  return {
    id: randomUUID(),
    runId,
    type,
    timestamp: new Date().toISOString(),
    detail
  };
}

function createNodeEvent(
  runId: string,
  nodeId: string,
  type: EventRecord["type"],
  detail: string
): EventRecord {
  return {
    id: randomUUID(),
    runId,
    nodeId,
    type,
    timestamp: new Date().toISOString(),
    detail
  };
}

function persistEvent(database: SqliteDatabase, events: EventRecord[], event: EventRecord): void {
  events.push(database.events.create(event));
}
