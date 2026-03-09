import type { NodeExecutionInput, NodeExecutionOutput } from "../../domain/types.js";
import type { AgentAdapter } from "../types.js";

export abstract class BaseAgentAdapter implements AgentAdapter {
  abstract readonly agentType: AgentAdapter["agentType"];

  abstract execute(input: NodeExecutionInput): Promise<NodeExecutionOutput>;
}
