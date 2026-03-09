# Oh Your Agents

This repository is named `oh-your-agents`, and its current package and CLI implementation are identified as `agent-orchestration-tool` in [`package.json`](package.json).

This repository contains a local-first TypeScript CLI for running and inspecting a single-orchestrator, multi-agent development workflow. The current prototype can create runs, list saved runs, show run details, and execute an end-to-end mock verification flow.

The implementation follows a fixed pipeline of `research`, `plan`, `implement`, `test`, and `review`, with SQLite-backed run state, filesystem artifacts, and controlled proposal-driven expansion.

## Project Status

The repository is currently an early, usable prototype of the planned orchestration runtime, with core direction and interfaces defined but the broader planned scope still in progress.

## Core Features

- Package metadata identifies the project as `agent-orchestration-tool` version `0.1.0` and defines `build`, `check`, and `verify` scripts in [`package.json`](package.json).
- The planned first version is a local CLI with one orchestrator, a fixed development template, mock agents, SQLite persistence, local artifact storage, and CLI commands such as `run`, `runs`, `show`, and `verify`, as described in [`docs/plans/2026-03-09-agent-orchestration-tool-design.md`](docs/plans/2026-03-09-agent-orchestration-tool-design.md).
- The implementation plan in [`docs/plans/2026-03-09-agent-orchestration-tool.md`](docs/plans/2026-03-09-agent-orchestration-tool.md) shows the project being built incrementally, which aligns with the current in-progress status of the repository.

## Architecture Overview

```text
CLI -> Orchestrator -> Scheduler -> Agent Registry
                  -> Policy
                  -> SQLite Store / Filesystem Artifacts
```

The runtime is organized around a single orchestrator that creates a workflow run, advances the DAG, and persists the resulting state. The current implementation is centered on these modules:

- [`src/core/orchestrator.ts`](src/core/orchestrator.ts) starts and resumes runs, coordinates execution, records events, stores artifacts, and applies proposal decisions before expanding the DAG.
- [`src/core/scheduler.ts`](src/core/scheduler.ts) provides the serial scheduling loop that selects ready nodes, invokes execution, and returns run status, events, and artifacts.
- [`src/core/policy.ts`](src/core/policy.ts) enforces proposal transition, depth, duplicate-proposal, and concurrency rules before work can be added or continued.
- [`src/agents/registry.ts`](src/agents/registry.ts) maps each agent type to the adapter used by the executor and exposes lookup and listing operations.
- [`src/store/sqlite/db.ts`](src/store/sqlite/db.ts) initializes the SQLite database and exposes stores for runs, nodes, events, proposals, and artifacts.

Together, these modules implement the local-first architecture described in the design docs: a fixed development pipeline, controlled subtask proposals, SQLite-backed structured state, and filesystem-backed artifacts.

## Installation

### Prerequisites

- Node.js 22 or newer with npm available in your shell
- A local environment that supports the Node.js `node:sqlite` module used by [`src/store/sqlite/db.ts`](src/store/sqlite/db.ts)

### Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Verify the TypeScript project compiles:

   ```bash
   npm run check
   ```

3. Optionally run the end-to-end verifier:

   ```bash
   npm run verify
   ```

## Quick Start

After installation, try the CLI with the commands below:

1. Start a run with a goal:

   ```bash
   node --import tsx src/cli/index.ts run --goal "Build login"
   ```

2. List saved runs:

   ```bash
   node --import tsx src/cli/index.ts runs
   ```

3. Inspect a run by ID:

   ```bash
   node --import tsx src/cli/index.ts show <run-id>
   ```

4. Run the built-in verifier:

   ```bash
   npm run verify
   ```

The CLI stores its local state under `.agent-orchestration-tool/` in the current working directory, including the SQLite run database and generated artifacts.

## CLI Commands

The current CLI entrypoint is [`src/cli/index.ts`](src/cli/index.ts). It dispatches four commands:

- `run --goal "<goal>"` in [`src/cli/commands/run.ts`](src/cli/commands/run.ts) starts a new orchestration run for the required goal string and prints the created run ID and status.
- `runs` in [`src/cli/commands/runs.ts`](src/cli/commands/runs.ts) lists saved runs as `run-id | status | template | goal`, or prints `No runs found.` when the database is empty.
- `show <run-id>` in [`src/cli/commands/show.ts`](src/cli/commands/show.ts) prints run metadata, node status, artifact paths, and the event timeline for an existing run.
- `verify` in [`src/cli/commands/verify.ts`](src/cli/commands/verify.ts) executes the mock workflow end to end and reports whether verification passed or failed.

If you run the CLI without a command, [`src/cli/index.ts`](src/cli/index.ts) prints a short help line listing the available commands: `run`, `runs`, `show <run-id>`, and `verify`.

## Project Structure

- [`src/core/`](src/core/) contains the orchestration runtime, including the orchestrator, scheduler, executor, DAG helpers, and policy checks.
- [`src/agents/`](src/agents/) contains agent interfaces, registry code, and adapter implementations.
- [`src/store/sqlite/`](src/store/sqlite/) contains the SQLite-backed persistence layer for runs, nodes, events, proposals, and artifacts.
- [`src/artifacts/`](src/artifacts/) contains the local artifact storage implementation.
- [`src/workflow/`](src/workflow/) contains workflow templates and the builder used to instantiate the fixed development pipeline.
- [`src/cli/`](src/cli/) contains the CLI entrypoint and command handlers.
- [`docs/plans/`](docs/plans/) contains the implementation plan and the higher-level system design, including [`docs/plans/2026-03-09-agent-orchestration-tool-design.md`](docs/plans/2026-03-09-agent-orchestration-tool-design.md).
- `.agent-orchestration-tool/` is created at runtime in the working directory and stores local state such as the SQLite database and generated artifacts.

## Development Notes

- The codebase is organized around clear boundaries between CLI, orchestration, workflow definition, persistence, agents, and artifact storage.
- The current implementation uses mock agents for deterministic local development and verification.
- For day-to-day development, use `npm run check` for TypeScript validation and `npm run verify` for the end-to-end mock workflow check.

## Roadmap

- Add stronger manual approval support in the CLI
- Surface proposal details more clearly in CLI output
- Persist execution attempts and retry history
- Add richer non-mock agent integrations
