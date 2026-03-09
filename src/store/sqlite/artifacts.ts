import type { ArtifactRef } from "../../domain/types.js";
import type { DatabaseSync } from "node:sqlite";

export type ArtifactsStore = {
  create(artifact: ArtifactRef): ArtifactRef;
  listByRunId(runId: string): ArtifactRef[];
};

export function createArtifactsStore(database: DatabaseSync): ArtifactsStore {
  const insertStatement = database.prepare(`
    insert into artifacts (id, run_id, node_id, kind, path, created_at)
    values (?, ?, ?, ?, ?, ?)
    returning id, run_id, node_id, kind, path, created_at
  `);
  const listByRunIdStatement = database.prepare(`
    select id, run_id, node_id, kind, path, created_at
    from artifacts
    where run_id = ?
    order by created_at asc, id asc
  `);

  return {
    create(artifact) {
      const row = insertStatement.get(
        artifact.id,
        artifact.runId,
        artifact.nodeId ?? null,
        artifact.kind,
        artifact.path,
        artifact.createdAt
      );

      if (!row) {
        throw new Error(`Failed to insert artifact ${artifact.id}`);
      }

      return toArtifactRef(row);
    },
    listByRunId(runId) {
      return listByRunIdStatement.all(runId).map(toArtifactRef);
    }
  };
}

function toArtifactRef(row: Record<string, unknown>): ArtifactRef {
  const nodeId = row.node_id;

  return {
    id: String(row.id),
    runId: String(row.run_id),
    ...(nodeId ? { nodeId: String(nodeId) } : {}),
    kind: row.kind as ArtifactRef["kind"],
    path: String(row.path),
    createdAt: String(row.created_at)
  };
}
