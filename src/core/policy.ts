import type { AgentType } from "../domain/types.js";

export type PolicyConfig = {
  maxDepth: number;
  maxConcurrency: number;
  requireManualApproval?: boolean;
  allowedProposalTransitions?: Partial<Record<AgentType, AgentType[]>>;
};

export type ProposalPolicyInput = {
  fromNodeDepth: number;
  requestedAgentType: AgentType;
  fromAgentType?: AgentType;
  proposalTitle?: string;
  existingProposals?: Array<{
    requestedAgentType: AgentType;
    title: string;
  }>;
};

export type PolicyDecision = {
  allowed: boolean;
  reasons: string[];
  requiresManualApproval: boolean;
};

export type ConcurrencyPolicyInput = {
  runningNodeCount: number;
};

export type PolicyEngine = {
  evaluateProposal(input: ProposalPolicyInput): PolicyDecision;
  evaluateConcurrency(input: ConcurrencyPolicyInput): PolicyDecision;
};

const defaultAllowedProposalTransitions: Record<AgentType, AgentType[]> = {
  research: ["plan"],
  plan: ["implement"],
  implement: ["test"],
  test: ["review"],
  review: ["implement"]
};

export function createPolicyEngine(config: PolicyConfig): PolicyEngine {
  const allowedProposalTransitions = {
    ...defaultAllowedProposalTransitions,
    ...config.allowedProposalTransitions
  };

  return {
    evaluateProposal(input) {
      const reasons: string[] = [];
      const proposedDepth = input.fromNodeDepth + 1;

      if (proposedDepth > config.maxDepth) {
        reasons.push(
          `Proposal depth ${proposedDepth} exceeds configured max depth ${config.maxDepth}`
        );
      }

      if (!input.fromAgentType) {
        reasons.push("Proposal is missing source agent type for transition validation");
      } else {
        const allowedTargets = allowedProposalTransitions[input.fromAgentType] ?? [];

        if (!allowedTargets.includes(input.requestedAgentType)) {
          reasons.push(
            `Agent ${input.fromAgentType} cannot propose ${input.requestedAgentType}`
          );
        }
      }

      const normalizedTitle = input.proposalTitle?.trim().toLowerCase();
      if (normalizedTitle) {
        const hasDuplicate = (input.existingProposals ?? []).some(
          (proposal) =>
            proposal.requestedAgentType === input.requestedAgentType &&
            proposal.title.trim().toLowerCase() === normalizedTitle
        );

        if (hasDuplicate) {
          reasons.push(
            `Proposal ${input.requestedAgentType}:${input.proposalTitle?.trim()} duplicates an existing proposal`
          );
        }
      }

      return {
        allowed: reasons.length === 0,
        reasons,
        requiresManualApproval: config.requireManualApproval ?? false
      };
    },
    evaluateConcurrency(input) {
      const reasons: string[] = [];

      if (input.runningNodeCount >= config.maxConcurrency) {
        reasons.push(
          `Running node count ${input.runningNodeCount} meets or exceeds configured max concurrency ${config.maxConcurrency}`
        );
      }

      return {
        allowed: reasons.length === 0,
        reasons,
        requiresManualApproval: false
      };
    }
  };
}
