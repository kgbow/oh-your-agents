import type { AgentType, SubtaskProposal, TaskNode, WorkflowRunStatus } from "../domain/types.js";

export function getRootNodes(nodes: TaskNode[]): TaskNode[] {
  return nodes.filter((node) => node.dependsOnNodeIds.length === 0);
}

export function getReadyNodes(nodes: TaskNode[]): TaskNode[] {
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));

  return nodes.filter((node) => {
    if (node.status !== "pending" && node.status !== "ready") {
      return false;
    }

    return node.dependsOnNodeIds.every((dependencyId) => nodeMap.get(dependencyId)?.status === "succeeded");
  });
}

export function getWorkflowStatus(nodes: TaskNode[]): WorkflowRunStatus | "running" {
  if (nodes.some((node) => node.status === "failed")) {
    return "failed";
  }

  if (nodes.length > 0 && nodes.every((node) => node.status === "succeeded")) {
    return "succeeded";
  }

  return "running";
}

export function expandDagWithProposal(input: {
  nodes: TaskNode[];
  proposal: SubtaskProposal;
  fromNode: TaskNode;
}): TaskNode {
  const nextOrdinal = input.nodes.length + 1;
  const titleSlug = slugify(input.proposal.title);
  const createdNode: TaskNode = {
    id: `${input.proposal.runId}:node-${nextOrdinal}:${input.proposal.requestedAgentType}:${titleSlug}`,
    runId: input.proposal.runId,
    agentType: input.proposal.requestedAgentType,
    title: input.proposal.title,
    status: "pending",
    depth: input.proposal.depth,
    dependsOnNodeIds: [input.fromNode.id],
    attemptCount: 0,
    parentNodeId: input.fromNode.id
  };

  return createdNode;
}

function slugify(value: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return slug || "proposal";
}
