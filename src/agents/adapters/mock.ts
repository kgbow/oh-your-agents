import type {
  AgentType,
  EventRecord,
  NodeExecutionInput,
  NodeExecutionOutput
} from "../../domain/types.js";
import { agentTypes } from "../../domain/enums.js";
import { BaseAgentAdapter } from "./base.js";
import type { AgentRegistry } from "../registry.js";

export class MockAgentAdapter extends BaseAgentAdapter {
  readonly agentType: AgentType;

  constructor(agentType: AgentType) {
    super();
    this.agentType = agentType;
  }

  async execute(input: NodeExecutionInput): Promise<NodeExecutionOutput> {
    const event: EventRecord = {
      id: `${input.node.id}:${this.agentType}:completed`,
      runId: input.run.id,
      nodeId: input.node.id,
      type: "node-completed",
      timestamp: input.run.createdAt,
      detail: `${this.agentType} mock execution completed`
    };
    const proposals = this.createProposals(input);

    return {
      status: "succeeded",
      summary: `Mock ${this.agentType} agent completed ${input.node.title.toLowerCase()}`,
      artifacts: [],
      proposals,
      events: [event]
    };
  }

  private createProposals(input: NodeExecutionInput) {
    if (
      this.agentType !== "review" ||
      !input.run.goal.toLowerCase().includes("rework") ||
      input.node.parentNodeId
    ) {
      return [];
    }

    return [
      {
        id: `${input.node.id}:proposal:implement-rework`,
        runId: input.run.id,
        fromNodeId: input.node.id,
        requestedAgentType: "implement" as const,
        title: "Implement rework",
        description: "Address review feedback with a follow-up implementation pass",
        status: "proposed" as const,
        depth: input.node.depth + 1,
        createdAt: new Date().toISOString()
      },
      {
        id: `${input.node.id}:proposal:implement-rework-duplicate`,
        runId: input.run.id,
        fromNodeId: input.node.id,
        requestedAgentType: "implement" as const,
        title: "Implement rework",
        description: "Duplicate proposal used to verify rejection",
        status: "proposed" as const,
        depth: input.node.depth + 1,
        createdAt: new Date().toISOString()
      }
    ];
  }
}

export function createMockAgent(agentType: AgentType): MockAgentAdapter {
  return new MockAgentAdapter(agentType);
}

export function registerMockAgents(registry: AgentRegistry): void {
  for (const agentType of agentTypes) {
    registry.register(createMockAgent(agentType));
  }
}
