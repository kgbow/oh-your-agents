import { DatabaseSync } from "node:sqlite";
import { createArtifactsStore, type ArtifactsStore } from "./artifacts.js";
import { createEventsStore, type EventsStore } from "./events.js";
import { createNodesStore, type NodesStore } from "./nodes.js";
import { createProposalsStore, type ProposalsStore } from "./proposals.js";
import { createRunsStore, type RunsStore } from "./runs.js";

export type SqliteDatabase = {
  connection: DatabaseSync;
  runs: RunsStore;
  nodes: NodesStore;
  events: EventsStore;
  proposals: ProposalsStore;
  artifacts: ArtifactsStore;
  close(): void;
};

export function createDatabase(location: string): SqliteDatabase {
  const connection = new DatabaseSync(location);
  connection.exec("pragma foreign_keys = on");
  connection.exec(`
    create table if not exists runs (
      id text primary key,
      goal text not null,
      template_name text not null,
      status text not null,
      created_at text not null,
      updated_at text not null
    );

    create table if not exists nodes (
      id text primary key,
      run_id text not null references runs(id) on delete cascade,
      agent_type text not null,
      title text not null,
      status text not null,
      depth integer not null,
      depends_on_node_ids text not null,
      attempt_count integer not null,
      parent_node_id text references nodes(id) on delete set null
    );

    create table if not exists events (
      id text primary key,
      run_id text not null references runs(id) on delete cascade,
      node_id text references nodes(id) on delete set null,
      type text not null,
      timestamp text not null,
      detail text not null
    );

    create table if not exists proposals (
      id text primary key,
      run_id text not null references runs(id) on delete cascade,
      from_node_id text not null references nodes(id) on delete cascade,
      requested_agent_type text not null,
      title text not null,
      description text not null,
      status text not null,
      depth integer not null,
      created_at text not null,
      reviewed_at text
    );

    create table if not exists artifacts (
      id text primary key,
      run_id text not null references runs(id) on delete cascade,
      node_id text references nodes(id) on delete set null,
      kind text not null,
      path text not null,
      created_at text not null
    );
  `);

  return {
    connection,
    runs: createRunsStore(connection),
    nodes: createNodesStore(connection),
    events: createEventsStore(connection),
    proposals: createProposalsStore(connection),
    artifacts: createArtifactsStore(connection),
    close() {
      connection.close();
    }
  };
}
