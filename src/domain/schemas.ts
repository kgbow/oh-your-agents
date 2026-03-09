import {
  agentTypes,
  artifactKinds,
  eventRecordTypes,
  executionAttemptStatuses,
  proposalStatuses,
  taskNodeStatuses,
  workflowRunStatuses
} from "./enums.js";

const nodeExecutionOutputStatuses = ["succeeded", "failed"] as const;

export const workflowTemplateSchema = {
  type: "object",
  required: ["name", "nodeTypes"] as const,
  properties: {
    name: { type: "string" },
    nodeTypes: {
      type: "array",
      items: { type: "string", enum: agentTypes }
    }
  }
} as const;

export const workflowRunSchema = {
  type: "object",
  required: ["id", "goal", "templateName", "status", "createdAt", "updatedAt"] as const,
  properties: {
    id: { type: "string" },
    goal: { type: "string" },
    templateName: { type: "string" },
    status: { type: "string", enum: workflowRunStatuses },
    createdAt: { type: "string" },
    updatedAt: { type: "string" }
  }
} as const;

export const taskNodeSchema = {
  type: "object",
  required: ["id", "runId", "agentType", "title", "status", "depth", "dependsOnNodeIds", "attemptCount"] as const,
  properties: {
    id: { type: "string" },
    runId: { type: "string" },
    agentType: { type: "string", enum: agentTypes },
    title: { type: "string" },
    status: { type: "string", enum: taskNodeStatuses },
    depth: { type: "number" },
    dependsOnNodeIds: {
      type: "array",
      items: { type: "string" }
    },
    attemptCount: { type: "number" },
    parentNodeId: { type: "string" }
  }
} as const;

export const executionAttemptSchema = {
  type: "object",
  required: ["id", "runId", "nodeId", "status", "startedAt"] as const,
  properties: {
    id: { type: "string" },
    runId: { type: "string" },
    nodeId: { type: "string" },
    status: { type: "string", enum: executionAttemptStatuses },
    startedAt: { type: "string" },
    finishedAt: { type: "string" },
    errorMessage: { type: "string" }
  }
} as const;

export const subtaskProposalSchema = {
  type: "object",
  required: ["id", "runId", "fromNodeId", "requestedAgentType", "title", "description", "status", "depth", "createdAt"] as const,
  properties: {
    id: { type: "string" },
    runId: { type: "string" },
    fromNodeId: { type: "string" },
    requestedAgentType: { type: "string", enum: agentTypes },
    title: { type: "string" },
    description: { type: "string" },
    status: { type: "string", enum: proposalStatuses },
    depth: { type: "number" },
    createdAt: { type: "string" },
    reviewedAt: { type: "string" }
  }
} as const;

export const eventRecordSchema = {
  type: "object",
  required: ["id", "runId", "type", "timestamp", "detail"] as const,
  properties: {
    id: { type: "string" },
    runId: { type: "string" },
    nodeId: { type: "string" },
    type: { type: "string", enum: eventRecordTypes },
    timestamp: { type: "string" },
    detail: { type: "string" }
  }
} as const;

export const artifactRefSchema = {
  type: "object",
  required: ["id", "runId", "kind", "path", "createdAt"] as const,
  properties: {
    id: { type: "string" },
    runId: { type: "string" },
    nodeId: { type: "string" },
    kind: { type: "string", enum: artifactKinds },
    path: { type: "string" },
    createdAt: { type: "string" }
  }
} as const;

export const nodeExecutionInputSchema = {
  type: "object",
  required: ["run", "node", "availableArtifacts"] as const,
  properties: {
    run: workflowRunSchema,
    node: taskNodeSchema,
    availableArtifacts: {
      type: "array",
      items: artifactRefSchema
    }
  }
} as const;

export const nodeExecutionOutputSchema = {
  type: "object",
  required: ["status", "summary", "artifacts", "proposals", "events"] as const,
  properties: {
    status: { type: "string", enum: nodeExecutionOutputStatuses },
    summary: { type: "string" },
    artifacts: {
      type: "array",
      items: artifactRefSchema
    },
    proposals: {
      type: "array",
      items: subtaskProposalSchema
    },
    events: {
      type: "array",
      items: eventRecordSchema
    }
  }
} as const;
