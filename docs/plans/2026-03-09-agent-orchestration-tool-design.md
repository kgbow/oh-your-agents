# Agent Orchestration Tool Design

## Goal
Build a local-first agent orchestration tool with one orchestrator that runs a fixed development pipeline and lets agents request additional subtasks through controlled proposals.

## System Boundary
- Local-first CLI runtime
- Single orchestrator is the only scheduler
- Agents cannot call each other directly
- Agents can request subtasks only through orchestrator proposals
- First version supports a template-based development pipeline
- Persistence uses SQLite plus local filesystem artifacts
- No UI in the first version; CLI, logs, and replayability first

## Architecture
The orchestrator instantiates a workflow DAG from a fixed template: research, plan, implement, test, review. A scheduler finds ready nodes, an executor invokes the correct agent adapter, and the orchestrator persists run state, artifacts, and events. Agents return structured outputs and optional subtask proposals. The orchestrator validates those proposals with policy rules, approves or rejects them, and appends new nodes into the DAG when approved.

## Core Components
1. Orchestrator: owns run lifecycle, approvals, and final aggregation.
2. Scheduler: computes ready nodes and execution order from DAG state.
3. Agent Registry: maps agent types to adapters, permissions, and limits.
4. Executor/Adapter Layer: invokes mock, CLI, local, or HTTP-backed agents through one contract.
5. State Store: SQLite for structured records and filesystem for large artifacts.
6. Policy Engine: enforces depth, concurrency, permissions, retries, and proposal rules.

## Data Model
- WorkflowTemplate
- WorkflowRun
- TaskNode
- ExecutionAttempt
- SubtaskProposal
- EventRecord
- ArtifactRef
- NodeExecutionInput
- NodeExecutionOutput

## Control Flow
1. User submits a goal through CLI.
2. Orchestrator selects the fixed template and creates a run.
3. DAG builder instantiates the initial nodes and dependencies.
4. Scheduler finds ready nodes.
5. Executor invokes the matching agent.
6. Orchestrator stores outputs, updates node status, appends events, and reviews proposals.
7. Approved proposals become new nodes in the DAG.
8. Execution repeats until the run succeeds or fails.

## Constraints
- Max proposal depth
- Max concurrent nodes
- Max retries per node
- Proposal approval before any dynamic expansion
- Context passed by summary and artifact references, not full history dump

## First-Version Scope
- One fixed development template
- Serial scheduler loop
- Mock agents with predictable outputs
- Proposal-driven DAG expansion for a small set of transitions
- CLI commands: run, runs, show, verify
- End-to-end persistence and event logging

## Verify Command Notes
- `verify` runs an in-memory end-to-end workflow with mock agents and temporary artifact storage.
- Run it directly with `npx tsc --noEmit && node --import tsx src/cli/index.ts verify`.
- Run it through the package script with `npm run verify`.
- The command prints a concise success or failure summary and exits with code `1` on failure.

## Non-Goals
- Web UI
- Distributed workers
- Direct agent-to-agent messaging
- Multi-tenant collaboration
- Autonomous memory network
- Advanced parallel scheduling
