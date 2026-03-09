import type { CliEnvironment } from "../index.js";

export function runRunsCommand(environment: CliEnvironment): void {
  const runs = environment.database.runs.list();

  if (runs.length === 0) {
    environment.write("No runs found.");
    return;
  }

  for (const run of runs) {
    environment.write(`${run.id} | ${run.status} | ${run.templateName} | ${run.goal}`);
  }
}
