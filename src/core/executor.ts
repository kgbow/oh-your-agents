import type { AgentRegistry } from "../agents/registry.js";
import type {
  ArtifactRef,
  EventRecord,
  NodeExecutionOutput,
  TaskNode,
  WorkflowRun
} from "../domain/types.js";

export type Executor = {
  executeNode(input: ExecuteNodeInput): Promise<NodeExecutionOutput>;
};

export type ExecuteNodeInput = {
  run: WorkflowRun;
  node: TaskNode;
  availableArtifacts: ArtifactRef[];
};

export type ExecutorDependencies = {
  registry: AgentRegistry;
};

export function createExecutor(dependencies: ExecutorDependencies): Executor {
  return {
    async executeNode(input) {
      const agent = dependencies.registry.get(input.node.agentType);

      if (!agent) {
        throw new Error(`No agent registered for type ${input.node.agentType}`);
      }

      const result = await agent.execute({
        run: input.run,
        node: input.node,
        availableArtifacts: input.availableArtifacts
      });

      const terminalEventType = result.status === "succeeded" ? "node-completed" : "node-failed";
      const hasTerminalEvent = result.events.some((event) => event.type === terminalEventType);

      if (hasTerminalEvent) {
        return result;
      }

      const summaryEvent: EventRecord = {
        id: `${input.node.id}:summary`,
        runId: input.run.id,
        nodeId: input.node.id,
        type: terminalEventType,
        timestamp: new Date().toISOString(),
        detail: result.summary
      };

      return {
        ...result,
        events: [...result.events, summaryEvent]
      };
    }
  };
}
