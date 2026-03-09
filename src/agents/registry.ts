import type { AgentType } from "../domain/types.js";
import type { AgentAdapter } from "./types.js";

export type AgentRegistry = {
  register(agent: AgentAdapter): void;
  get(agentType: AgentType): AgentAdapter | undefined;
  list(): AgentAdapter[];
};

export function createAgentRegistry(): AgentRegistry {
  const agents = new Map<AgentType, AgentAdapter>();

  return {
    register(agent) {
      agents.set(agent.agentType, agent);
    },
    get(agentType) {
      return agents.get(agentType);
    },
    list() {
      return Array.from(agents.values());
    }
  };
}
