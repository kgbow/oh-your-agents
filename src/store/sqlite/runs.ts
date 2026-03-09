import type { WorkflowRun } from "../../domain/types.js";
import type { DatabaseSync } from "node:sqlite";

export type RunsStore = {
  create(run: WorkflowRun): WorkflowRun;
  update(run: WorkflowRun): WorkflowRun;
  getById(id: string): WorkflowRun | undefined;
  list(): WorkflowRun[];
};

export function createRunsStore(database: DatabaseSync): RunsStore {
  const insertStatement = database.prepare(`
    insert into runs (id, goal, template_name, status, created_at, updated_at)
    values (?, ?, ?, ?, ?, ?)
    returning id, goal, template_name, status, created_at, updated_at
  `);
  const updateStatement = database.prepare(`
    update runs
    set goal = ?, template_name = ?, status = ?, created_at = ?, updated_at = ?
    where id = ?
    returning id, goal, template_name, status, created_at, updated_at
  `);
  const selectByIdStatement = database.prepare(`
    select id, goal, template_name, status, created_at, updated_at
    from runs
    where id = ?
  `);
  const listStatement = database.prepare(`
    select id, goal, template_name, status, created_at, updated_at
    from runs
    order by created_at asc, id asc
  `);

  return {
    create(run) {
      const row = insertStatement.get(
        run.id,
        run.goal,
        run.templateName,
        run.status,
        run.createdAt,
        run.updatedAt
      );

      if (!row) {
        throw new Error(`Failed to insert run ${run.id}`);
      }

      return toWorkflowRun(row);
    },
    update(run) {
      const row = updateStatement.get(
        run.goal,
        run.templateName,
        run.status,
        run.createdAt,
        run.updatedAt,
        run.id
      );

      if (!row) {
        throw new Error(`Failed to update run ${run.id}`);
      }

      return toWorkflowRun(row);
    },
    getById(id) {
      const row = selectByIdStatement.get(id);
      return row ? toWorkflowRun(row) : undefined;
    },
    list() {
      return listStatement.all().map(toWorkflowRun);
    }
  };
}

function toWorkflowRun(row: Record<string, unknown>): WorkflowRun {
  return {
    id: String(row.id),
    goal: String(row.goal),
    templateName: String(row.template_name),
    status: row.status as WorkflowRun["status"],
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at)
  };
}
