import type { AgentType, TaskNode, WorkflowRun } from "../domain/types.js";
import { getReadyNodes, getRootNodes } from "../core/dag.js";
import { devPipelineTemplate } from "./templates/dev-pipeline.js";

export type BuildWorkflowRunInput = {
  runId: string;
  goal: string;
  templateName: string;
};

export type BuiltWorkflowRun = {
  run: WorkflowRun;
  nodes: TaskNode[];
  rootNodeIds: string[];
  readyNodeIds: string[];
};

const templates = new Map([[devPipelineTemplate.name, devPipelineTemplate]]);

export function buildWorkflowRun(input: BuildWorkflowRunInput): BuiltWorkflowRun {
  const template = templates.get(input.templateName);

  if (!template) {
    throw new Error(`Unknown workflow template: ${input.templateName}`);
  }

  const timestamp = new Date().toISOString();
  const run: WorkflowRun = {
    id: input.runId,
    goal: input.goal,
    templateName: template.name,
    status: "pending",
    createdAt: timestamp,
    updatedAt: timestamp
  };

  const nodes = template.nodeTypes.map((agentType, index) => createNode({
    runId: run.id,
    agentType,
    index,
    previousNodeId: index > 0 ? createNodeId(run.id, index - 1, template.nodeTypes[index - 1]) : undefined
  }));

  return {
    run,
    nodes,
    rootNodeIds: getRootNodes(nodes).map((node) => node.id),
    readyNodeIds: getReadyNodes(nodes).map((node) => node.id)
  };
}

type CreateNodeInput = {
  runId: string;
  agentType: AgentType;
  index: number;
  previousNodeId?: string;
};

function createNode(input: CreateNodeInput): TaskNode {
  const id = createNodeId(input.runId, input.index, input.agentType);

  return {
    id,
    runId: input.runId,
    agentType: input.agentType,
    title: createTitle(input.agentType),
    status: "pending",
    depth: input.index,
    dependsOnNodeIds: input.previousNodeId ? [input.previousNodeId] : [],
    attemptCount: 0
  };
}

function createNodeId(runId: string, index: number, agentType: AgentType): string {
  return `${runId}:node-${index + 1}:${agentType}`;
}

function createTitle(agentType: AgentType): string {
  switch (agentType) {
    case "research":
      return "Research task";
    case "plan":
      return "Plan task";
    case "implement":
      return "Implement task";
    case "test":
      return "Test task";
    case "review":
      return "Review task";
  }
}
