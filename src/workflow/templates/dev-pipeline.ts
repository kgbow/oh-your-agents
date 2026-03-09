import type { AgentType, WorkflowTemplate } from "../../domain/types.js";

const nodeTypes: AgentType[] = ["research", "plan", "implement", "test", "review"];

export const devPipelineTemplate: WorkflowTemplate = {
  name: "dev-pipeline",
  nodeTypes
};
