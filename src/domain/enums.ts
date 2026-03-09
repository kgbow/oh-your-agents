export const workflowRunStatuses = ["pending", "running", "succeeded", "failed"] as const;

export const agentTypes = ["research", "plan", "implement", "test", "review"] as const;

export const taskNodeStatuses = ["pending", "ready", "running", "succeeded", "failed"] as const;

export const executionAttemptStatuses = ["pending", "running", "succeeded", "failed"] as const;

export const proposalStatuses = ["proposed", "approved", "rejected"] as const;

export const eventRecordTypes = [
  "run-created",
  "node-ready",
  "node-started",
  "node-completed",
  "node-failed",
  "proposal-submitted",
  "proposal-approved",
  "proposal-rejected",
  "artifact-created"
] as const;

export const artifactKinds = ["summary", "log", "report", "patch"] as const;
