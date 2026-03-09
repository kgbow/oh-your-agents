import type { SubtaskProposal } from "../../domain/types.js";
import type { DatabaseSync } from "node:sqlite";

export type ProposalsStore = {
  create(proposal: SubtaskProposal): SubtaskProposal;
  update(proposal: SubtaskProposal): SubtaskProposal;
  listByRunId(runId: string): SubtaskProposal[];
};

export function createProposalsStore(database: DatabaseSync): ProposalsStore {
  const insertStatement = database.prepare(`
    insert into proposals (
      id,
      run_id,
      from_node_id,
      requested_agent_type,
      title,
      description,
      status,
      depth,
      created_at,
      reviewed_at
    )
    values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    returning id, run_id, from_node_id, requested_agent_type, title, description, status, depth, created_at, reviewed_at
  `);
  const updateStatement = database.prepare(`
    update proposals
    set requested_agent_type = ?, title = ?, description = ?, status = ?, depth = ?, reviewed_at = ?
    where id = ?
    returning id, run_id, from_node_id, requested_agent_type, title, description, status, depth, created_at, reviewed_at
  `);
  const listByRunIdStatement = database.prepare(`
    select id, run_id, from_node_id, requested_agent_type, title, description, status, depth, created_at, reviewed_at
    from proposals
    where run_id = ?
    order by created_at asc, id asc
  `);

  return {
    create(proposal) {
      const row = insertStatement.get(
        proposal.id,
        proposal.runId,
        proposal.fromNodeId,
        proposal.requestedAgentType,
        proposal.title,
        proposal.description,
        proposal.status,
        proposal.depth,
        proposal.createdAt,
        proposal.reviewedAt ?? null
      );

      if (!row) {
        throw new Error(`Failed to insert proposal ${proposal.id}`);
      }

      return toSubtaskProposal(row);
    },
    update(proposal) {
      const row = updateStatement.get(
        proposal.requestedAgentType,
        proposal.title,
        proposal.description,
        proposal.status,
        proposal.depth,
        proposal.reviewedAt ?? null,
        proposal.id
      );

      if (!row) {
        throw new Error(`Failed to update proposal ${proposal.id}`);
      }

      return toSubtaskProposal(row);
    },
    listByRunId(runId) {
      return listByRunIdStatement.all(runId).map(toSubtaskProposal);
    }
  };
}

function toSubtaskProposal(row: Record<string, unknown>): SubtaskProposal {
  const reviewedAt = row.reviewed_at;

  return {
    id: String(row.id),
    runId: String(row.run_id),
    fromNodeId: String(row.from_node_id),
    requestedAgentType: row.requested_agent_type as SubtaskProposal["requestedAgentType"],
    title: String(row.title),
    description: String(row.description),
    status: row.status as SubtaskProposal["status"],
    depth: Number(row.depth),
    createdAt: String(row.created_at),
    ...(reviewedAt ? { reviewedAt: String(reviewedAt) } : {})
  };
}
