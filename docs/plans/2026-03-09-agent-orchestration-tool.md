# Agent Orchestration Tool Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a local-first multi-agent orchestration runtime that executes a template-based development pipeline and allows agents to request new subtasks through the orchestrator.

**Architecture:** The system uses a single orchestrator process to instantiate a workflow DAG from a fixed development template, schedule ready nodes, invoke agents through adapters, and persist run state and artifacts. Agents never call each other directly; they return structured results and optional subtask proposals, which the orchestrator validates and turns into new DAG nodes when approved.

**Tech Stack:** TypeScript, Node.js, SQLite, local filesystem storage

---

### Task 1: Bootstrap project structure and package manifest

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `src/cli/index.ts`
- Create: `src/domain/types.ts`
- Create: `src/domain/schemas.ts`

**Step 1: Write the failing test**

Create a temporary type-check expectation by defining imports in `src/cli/index.ts` that reference `src/domain/types.ts` and `src/domain/schemas.ts` before those exports exist.

```ts
import { WorkflowRun } from "../domain/types";
import { workflowRunSchema } from "../domain/schemas";

void WorkflowRun;
void workflowRunSchema;
```

**Step 2: Run test to verify it fails**

Run: `npx tsc --noEmit`
Expected: FAIL with module resolution or missing export errors

**Step 3: Write minimal implementation**

Create the package manifest, TypeScript config, and the initial files with minimal exported placeholders.

`package.json`
```json
{
  "name": "agent-orchestration-tool",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "check": "tsc --noEmit"
  }
}
```

`tsconfig.json`
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "outDir": "dist",
    "rootDir": "src",
    "esModuleInterop": true,
    "skipLibCheck": true
  },
  "include": ["src/**/*.ts"]
}
```

`src/domain/types.ts`
```ts
export type WorkflowRun = {
  id: string;
  goal: string;
  status: "pending" | "running" | "succeeded" | "failed";
};
```

`src/domain/schemas.ts`
```ts
export const workflowRunSchema = {
  type: "object"
};
```

`src/cli/index.ts`
```ts
import { WorkflowRun } from "../domain/types.js";
import { workflowRunSchema } from "../domain/schemas.js";

void workflowRunSchema;

const run: WorkflowRun = {
  id: "bootstrap",
  goal: "bootstrap",
  status: "pending"
};

console.log(run.id);
```

**Step 4: Run test to verify it passes**

Run: `npx tsc --noEmit`
Expected: PASS

**Step 5: Commit**

```bash
git add package.json tsconfig.json src/cli/index.ts src/domain/types.ts src/domain/schemas.ts
git commit -m "feat: bootstrap orchestration project structure"
```

### Task 2: Define core orchestration domain models

**Files:**
- Modify: `src/domain/types.ts`
- Modify: `src/domain/schemas.ts`
- Create: `src/domain/enums.ts`
- Test: `src/cli/index.ts`

**Step 1: Write the failing test**

Add a compile-time usage in `src/cli/index.ts` that constructs every required model.

```ts
import {
  WorkflowRun,
  TaskNode,
  ExecutionAttempt,
  SubtaskProposal,
  EventRecord,
  ArtifactRef,
  NodeExecutionInput,
  NodeExecutionOutput
} from "../domain/types.js";

const node: TaskNode = {} as never;
const attempt: ExecutionAttempt = {} as never;
const proposal: SubtaskProposal = {} as never;
const event: EventRecord = {} as never;
const artifact: ArtifactRef = {} as never;
const input: NodeExecutionInput = {} as never;
const output: NodeExecutionOutput = {} as never;

void node;
void attempt;
void proposal;
void event;
void artifact;
void input;
void output;
```

**Step 2: Run test to verify it fails**

Run: `npx tsc --noEmit`
Expected: FAIL with missing exported types

**Step 3: Write minimal implementation**

Define exact domain types for statuses, workflow template, task nodes, attempts, proposals, events, artifacts, and agent input/output. Keep fields limited to the approved design.

**Step 4: Run test to verify it passes**

Run: `npx tsc --noEmit`
Expected: PASS

**Step 5: Commit**

```bash
git add src/domain/types.ts src/domain/schemas.ts src/domain/enums.ts src/cli/index.ts
git commit -m "feat: define orchestration domain models"
```

### Task 3: Implement workflow template and DAG builder

**Files:**
- Create: `src/workflow/templates/dev-pipeline.ts`
- Create: `src/workflow/builder.ts`
- Create: `src/core/dag.ts`
- Test: `src/cli/index.ts`

**Step 1: Write the failing test**

Create a CLI-level assertion that builds the `dev-pipeline` workflow and checks for the expected five ordered nodes.

```ts
import { buildWorkflowRun } from "../workflow/builder.js";

const built = buildWorkflowRun({
  runId: "run-1",
  goal: "Build login",
  templateName: "dev-pipeline"
});

if (built.nodes.length !== 5) {
  throw new Error(`Expected 5 nodes, got ${built.nodes.length}`);
}
```

**Step 2: Run test to verify it fails**

Run: `npx tsc --noEmit && node --import tsx src/cli/index.ts`
Expected: FAIL because builder and template are missing or node count is wrong

**Step 3: Write minimal implementation**

Implement:
- a fixed `dev-pipeline` template with `research`, `plan`, `implement`, `test`, `review`
- a builder that instantiates node records with dependencies
- DAG helpers to compute root nodes and ready nodes

**Step 4: Run test to verify it passes**

Run: `npx tsc --noEmit && node --import tsx src/cli/index.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/workflow/templates/dev-pipeline.ts src/workflow/builder.ts src/core/dag.ts src/cli/index.ts
git commit -m "feat: add workflow template and dag builder"
```

### Task 4: Build SQLite-backed run, node, event, proposal, and artifact stores

**Files:**
- Create: `src/store/sqlite/db.ts`
- Create: `src/store/sqlite/runs.ts`
- Create: `src/store/sqlite/nodes.ts`
- Create: `src/store/sqlite/events.ts`
- Create: `src/store/sqlite/proposals.ts`
- Create: `src/store/sqlite/artifacts.ts`
- Test: `src/cli/index.ts`

**Step 1: Write the failing test**

Add a CLI smoke test that initializes the store, writes a run and one node, then reads them back.

```ts
import { createDatabase } from "../store/sqlite/db.js";

const db = createDatabase(":memory:");
const run = db.runs.create({ id: "r1", goal: "goal", status: "pending" });
if (run.id !== "r1") {
  throw new Error("Run persistence failed");
}
```

**Step 2: Run test to verify it fails**

Run: `npx tsc --noEmit && node --import tsx src/cli/index.ts`
Expected: FAIL because the database layer does not exist

**Step 3: Write minimal implementation**

Create a small SQLite layer that:
- opens a database
- creates the required tables on startup
- exposes repository methods for runs, nodes, events, proposals, and artifacts

Keep SQL simple and explicit.

**Step 4: Run test to verify it passes**

Run: `npx tsc --noEmit && node --import tsx src/cli/index.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/store/sqlite/db.ts src/store/sqlite/runs.ts src/store/sqlite/nodes.ts src/store/sqlite/events.ts src/store/sqlite/proposals.ts src/store/sqlite/artifacts.ts src/cli/index.ts
git commit -m "feat: add sqlite-backed orchestration stores"
```

### Task 5: Implement artifact store on the local filesystem

**Files:**
- Create: `src/artifacts/artifact-store.ts`
- Test: `src/cli/index.ts`

**Step 1: Write the failing test**

Add a CLI check that writes an artifact payload, reads it back, and confirms the stored path is recorded.

```ts
import { createArtifactStore } from "../artifacts/artifact-store.js";

const store = createArtifactStore(".artifacts-test");
const artifact = await store.writeText("summary", "hello");
const content = await store.readText(artifact.path);
if (content !== "hello") {
  throw new Error("Artifact roundtrip failed");
}
```

**Step 2: Run test to verify it fails**

Run: `npx tsc --noEmit && node --import tsx src/cli/index.ts`
Expected: FAIL because the artifact store does not exist

**Step 3: Write minimal implementation**

Implement a file-based artifact store with:
- deterministic artifact IDs
- artifact kind metadata
- `writeText()` and `readText()` methods

**Step 4: Run test to verify it passes**

Run: `npx tsc --noEmit && node --import tsx src/cli/index.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/artifacts/artifact-store.ts src/cli/index.ts
git commit -m "feat: add local artifact store"
```

### Task 6: Implement agent adapter interface, registry, and mock agents

**Files:**
- Create: `src/agents/types.ts`
- Create: `src/agents/registry.ts`
- Create: `src/agents/adapters/base.ts`
- Create: `src/agents/adapters/mock.ts`
- Test: `src/cli/index.ts`

**Step 1: Write the failing test**

Add a CLI check that registers a mock `research` agent and verifies the registry can resolve and execute it.

```ts
import { createAgentRegistry } from "../agents/registry.js";

const registry = createAgentRegistry();
const agent = registry.get("research");
if (!agent) {
  throw new Error("Expected research agent");
}
```

**Step 2: Run test to verify it fails**

Run: `npx tsc --noEmit && node --import tsx src/cli/index.ts`
Expected: FAIL because the registry and adapters do not exist

**Step 3: Write minimal implementation**

Implement:
- the shared `AgentAdapter` contract
- an in-memory registry
- mock agents for `research`, `plan`, `implement`, `test`, and `review`
- a predictable `execute()` result for each mock agent

**Step 4: Run test to verify it passes**

Run: `npx tsc --noEmit && node --import tsx src/cli/index.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/agents/types.ts src/agents/registry.ts src/agents/adapters/base.ts src/agents/adapters/mock.ts src/cli/index.ts
git commit -m "feat: add agent registry and mock adapters"
```

### Task 7: Add policy engine for permissions, depth, concurrency, and proposal approval

**Files:**
- Create: `src/core/policy.ts`
- Test: `src/cli/index.ts`

**Step 1: Write the failing test**

Add a CLI check that rejects a proposal when depth exceeds the configured maximum.

```ts
import { createPolicyEngine } from "../core/policy.js";

const policy = createPolicyEngine({ maxDepth: 1, maxConcurrency: 2 });
const decision = policy.evaluateProposal({
  fromNodeDepth: 1,
  requestedAgentType: "implement"
});

if (decision.allowed) {
  throw new Error("Expected proposal rejection at max depth");
}
```

**Step 2: Run test to verify it fails**

Run: `npx tsc --noEmit && node --import tsx src/cli/index.ts`
Expected: FAIL because policy evaluation is missing

**Step 3: Write minimal implementation**

Implement policy checks for:
- max proposal depth
- max concurrent running nodes
- allowed proposal transitions between agent types
- optional manual approval flag

**Step 4: Run test to verify it passes**

Run: `npx tsc --noEmit && node --import tsx src/cli/index.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/core/policy.ts src/cli/index.ts
git commit -m "feat: add orchestration policy engine"
```

### Task 8: Implement executor and scheduler loop

**Files:**
- Create: `src/core/executor.ts`
- Modify: `src/core/dag.ts`
- Modify: `src/core/scheduler.ts`
- Test: `src/cli/index.ts`

**Step 1: Write the failing test**

Add a CLI scenario that starts with the fixed template, executes all ready nodes in order through mock agents, and asserts the workflow reaches `succeeded`.

```ts
import { createScheduler } from "../core/scheduler.js";

const scheduler = createScheduler(/* dependencies */);
const result = await scheduler.runToCompletion(/* run */);
if (result.status !== "succeeded") {
  throw new Error(`Expected succeeded, got ${result.status}`);
}
```

**Step 2: Run test to verify it fails**

Run: `npx tsc --noEmit && node --import tsx src/cli/index.ts`
Expected: FAIL because the scheduler and executor loop are missing

**Step 3: Write minimal implementation**

Implement:
- executor logic that packages node input and calls the correct adapter
- scheduler loop that finds ready nodes, enforces policy, updates state, and continues until completion
- workflow success/failure resolution rules

Start with serial execution. Do not add general parallel scheduling yet.

**Step 4: Run test to verify it passes**

Run: `npx tsc --noEmit && node --import tsx src/cli/index.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/core/executor.ts src/core/dag.ts src/core/scheduler.ts src/cli/index.ts
git commit -m "feat: add scheduler and executor loop"
```

### Task 9: Implement proposal submission, approval, and DAG expansion

**Files:**
- Modify: `src/core/orchestrator.ts`
- Modify: `src/core/policy.ts`
- Modify: `src/store/sqlite/proposals.ts`
- Modify: `src/core/dag.ts`
- Test: `src/cli/index.ts`

**Step 1: Write the failing test**

Add a CLI workflow where the mock `review` agent returns a proposal for an `implement` rework node, then assert that the orchestrator appends and runs the new node after approval.

```ts
const run = await orchestrator.start({ goal: "Need rework" });
const refreshed = await orchestrator.resume(run.id);
if (!refreshed.nodes.some((node) => node.parentNodeId)) {
  throw new Error("Expected a dynamically added node");
}
```

**Step 2: Run test to verify it fails**

Run: `npx tsc --noEmit && node --import tsx src/cli/index.ts`
Expected: FAIL because proposals are not yet applied to the DAG

**Step 3: Write minimal implementation**

Implement:
- proposal persistence
- orchestrator approval flow
- dynamic node creation from approved proposals
- duplicate proposal rejection by simple title-plus-agent-type matching

**Step 4: Run test to verify it passes**

Run: `npx tsc --noEmit && node --import tsx src/cli/index.ts`
Expected: PASS

**Step 5: Commit**

```bash
git add src/core/orchestrator.ts src/core/policy.ts src/store/sqlite/proposals.ts src/core/dag.ts src/cli/index.ts
git commit -m "feat: add proposal-driven dag expansion"
```

### Task 10: Add CLI commands for run, runs, and show

**Files:**
- Modify: `src/cli/index.ts`
- Create: `src/cli/commands/run.ts`
- Create: `src/cli/commands/runs.ts`
- Create: `src/cli/commands/show.ts`
- Test: `src/cli/index.ts`

**Step 1: Write the failing test**

Add command-dispatch assertions that verify:
- `run` creates a workflow
- `runs` lists stored workflows
- `show <id>` prints the DAG and event timeline

```ts
const output = await invokeCli(["show", "run-1"]);
if (!output.includes("review")) {
  throw new Error("Expected show output to include review node");
}
```

**Step 2: Run test to verify it fails**

Run: `npx tsc --noEmit && node --import tsx src/cli/index.ts show run-1`
Expected: FAIL because command dispatch is incomplete

**Step 3: Write minimal implementation**

Implement command handlers that:
- create a run from the fixed template
- list existing runs with summary status
- show one run with nodes, statuses, latest events, and artifact references

**Step 4: Run test to verify it passes**

Run: `npx tsc --noEmit && node --import tsx src/cli/index.ts run --goal "Build login"`
Expected: PASS and prints a created run summary

Run: `npx tsc --noEmit && node --import tsx src/cli/index.ts runs`
Expected: PASS and prints at least one stored run

Run: `npx tsc --noEmit && node --import tsx src/cli/index.ts show <run-id>`
Expected: PASS and prints DAG details

**Step 5: Commit**

```bash
git add src/cli/index.ts src/cli/commands/run.ts src/cli/commands/runs.ts src/cli/commands/show.ts
git commit -m "feat: add orchestration cli commands"
```

### Task 11: Add end-to-end verification script and usage notes

**Files:**
- Create: `src/cli/commands/verify.ts`
- Modify: `package.json`
- Create: `docs/plans/2026-03-09-agent-orchestration-tool-design.md`

**Step 1: Write the failing test**

Add a `verify` command expectation that runs a complete mock workflow and exits non-zero if any node fails.

```ts
const result = await invokeCli(["verify"]);
if (!result.includes("Verification passed")) {
  throw new Error("Expected verification success output");
}
```

**Step 2: Run test to verify it fails**

Run: `npx tsc --noEmit && node --import tsx src/cli/index.ts verify`
Expected: FAIL because verification command is missing

**Step 3: Write minimal implementation**

Implement a `verify` command that:
- runs an in-memory end-to-end workflow using mock agents
- prints a concise success/failure summary
- exits with code 1 on failure

Also update `package.json` with a `verify` script.

**Step 4: Run test to verify it passes**

Run: `npm run verify`
Expected: PASS and prints verification summary

**Step 5: Commit**

```bash
git add package.json src/cli/commands/verify.ts docs/plans/2026-03-09-agent-orchestration-tool-design.md
git commit -m "feat: add end-to-end verification command"
```
