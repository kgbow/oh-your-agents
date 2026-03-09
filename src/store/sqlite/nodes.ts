import type { TaskNode } from "../../domain/types.js";
import type { DatabaseSync } from "node:sqlite";

export type NodesStore = {
  create(node: TaskNode): TaskNode;
  update(node: TaskNode): TaskNode;
  getById(id: string): TaskNode | undefined;
  listByRunId(runId: string): TaskNode[];
};

export function createNodesStore(database: DatabaseSync): NodesStore {
  const insertStatement = database.prepare(`
    insert into nodes (
      id,
      run_id,
      agent_type,
      title,
      status,
      depth,
      depends_on_node_ids,
      attempt_count,
      parent_node_id
    )
    values (?, ?, ?, ?, ?, ?, ?, ?, ?)
    returning id, run_id, agent_type, title, status, depth, depends_on_node_ids, attempt_count, parent_node_id
  `);
  const updateStatement = database.prepare(`
    update nodes
    set run_id = ?, agent_type = ?, title = ?, status = ?, depth = ?, depends_on_node_ids = ?, attempt_count = ?, parent_node_id = ?
    where id = ?
    returning id, run_id, agent_type, title, status, depth, depends_on_node_ids, attempt_count, parent_node_id
  `);
  const selectByIdStatement = database.prepare(`
    select id, run_id, agent_type, title, status, depth, depends_on_node_ids, attempt_count, parent_node_id
    from nodes
    where id = ?
  `);
  const listByRunIdStatement = database.prepare(`
    select id, run_id, agent_type, title, status, depth, depends_on_node_ids, attempt_count, parent_node_id
    from nodes
    where run_id = ?
    order by depth asc, id asc
  `);

  return {
    create(node) {
      const row = insertStatement.get(
        node.id,
        node.runId,
        node.agentType,
        node.title,
        node.status,
        node.depth,
        JSON.stringify(node.dependsOnNodeIds),
        node.attemptCount,
        node.parentNodeId ?? null
      );

      if (!row) {
        throw new Error(`Failed to insert node ${node.id}`);
      }

      return toTaskNode(row);
    },
    update(node) {
      const row = updateStatement.get(
        node.runId,
        node.agentType,
        node.title,
        node.status,
        node.depth,
        JSON.stringify(node.dependsOnNodeIds),
        node.attemptCount,
        node.parentNodeId ?? null,
        node.id
      );

      if (!row) {
        throw new Error(`Failed to update node ${node.id}`);
      }

      return toTaskNode(row);
    },
    getById(id) {
      const row = selectByIdStatement.get(id);
      return row ? toTaskNode(row) : undefined;
    },
    listByRunId(runId) {
      return listByRunIdStatement.all(runId).map(toTaskNode);
    }
  };
}

function toTaskNode(row: Record<string, unknown>): TaskNode {
  const parentNodeId = row.parent_node_id;

  return {
    id: String(row.id),
    runId: String(row.run_id),
    agentType: row.agent_type as TaskNode["agentType"],
    title: String(row.title),
    status: row.status as TaskNode["status"],
    depth: Number(row.depth),
    dependsOnNodeIds: JSON.parse(String(row.depends_on_node_ids)) as string[],
    attemptCount: Number(row.attempt_count),
    ...(parentNodeId ? { parentNodeId: String(parentNodeId) } : {})
  };
}
