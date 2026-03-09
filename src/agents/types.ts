import type { AgentType, NodeExecutionInput, NodeExecutionOutput } from "../domain/types.js";

export type AgentAdapter = {
  agentType: AgentType;
  execute(input: NodeExecutionInput): Promise<NodeExecutionOutput>;
};
