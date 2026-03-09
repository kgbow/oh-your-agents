import type { EventRecord } from "../../domain/types.js";
import type { DatabaseSync } from "node:sqlite";

export type EventsStore = {
  create(event: EventRecord): EventRecord;
  listByRunId(runId: string): EventRecord[];
};

export function createEventsStore(database: DatabaseSync): EventsStore {
  const insertStatement = database.prepare(`
    insert into events (id, run_id, node_id, type, timestamp, detail)
    values (?, ?, ?, ?, ?, ?)
    returning id, run_id, node_id, type, timestamp, detail
  `);
  const listByRunIdStatement = database.prepare(`
    select id, run_id, node_id, type, timestamp, detail
    from events
    where run_id = ?
    order by timestamp asc, id asc
  `);

  return {
    create(event) {
      const row = insertStatement.get(
        event.id,
        event.runId,
        event.nodeId ?? null,
        event.type,
        event.timestamp,
        event.detail
      );

      if (!row) {
        throw new Error(`Failed to insert event ${event.id}`);
      }

      return toEventRecord(row);
    },
    listByRunId(runId) {
      return listByRunIdStatement.all(runId).map(toEventRecord);
    }
  };
}

function toEventRecord(row: Record<string, unknown>): EventRecord {
  const nodeId = row.node_id;

  return {
    id: String(row.id),
    runId: String(row.run_id),
    ...(nodeId ? { nodeId: String(nodeId) } : {}),
    type: row.type as EventRecord["type"],
    timestamp: String(row.timestamp),
    detail: String(row.detail)
  };
}
