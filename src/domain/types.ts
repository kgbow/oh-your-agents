import type {
  agentTypes,
  artifactKinds,
  eventRecordTypes,
  executionAttemptStatuses,
  proposalStatuses,
  taskNodeStatuses,
  workflowRunStatuses
} from "./enums.js";

export type WorkflowRunStatus = (typeof workflowRunStatuses)[number];
export type AgentType = (typeof agentTypes)[number];
export type TaskNodeStatus = (typeof taskNodeStatuses)[number];
export type ExecutionAttemptStatus = (typeof executionAttemptStatuses)[number];
export type ProposalStatus = (typeof proposalStatuses)[number];
export type EventRecordType = (typeof eventRecordTypes)[number];
export type ArtifactKind = (typeof artifactKinds)[number];

export type WorkflowTemplate = {
  name: string;
  nodeTypes: AgentType[];
};

export type WorkflowRun = {
  id: string;
  goal: string;
  templateName: string;
  status: WorkflowRunStatus;
  createdAt: string;
  updatedAt: string;
};

export type TaskNode = {
  id: string;
  runId: string;
  agentType: AgentType;
  title: string;
  status: TaskNodeStatus;
  depth: number;
  dependsOnNodeIds: string[];
  attemptCount: number;
  parentNodeId?: string;
};

export type ExecutionAttempt = {
  id: string;
  runId: string;
  nodeId: string;
  status: ExecutionAttemptStatus;
  startedAt: string;
  finishedAt?: string;
  errorMessage?: string;
};

export type SubtaskProposal = {
  id: string;
  runId: string;
  fromNodeId: string;
  requestedAgentType: AgentType;
  title: string;
  description: string;
  status: ProposalStatus;
  depth: number;
  createdAt: string;
  reviewedAt?: string;
};

export type EventRecord = {
  id: string;
  runId: string;
  nodeId?: string;
  type: EventRecordType;
  timestamp: string;
  detail: string;
};

export type ArtifactRef = {
  id: string;
  runId: string;
  nodeId?: string;
  kind: ArtifactKind;
  path: string;
  createdAt: string;
};

export type NodeExecutionInput = {
  run: WorkflowRun;
  node: TaskNode;
  availableArtifacts: ArtifactRef[];
};

export type NodeExecutionOutput = {
  status: Extract<TaskNodeStatus, "succeeded" | "failed">;
  summary: string;
  artifacts: ArtifactRef[];
  proposals: SubtaskProposal[];
  events: EventRecord[];
};
