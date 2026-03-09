import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join, resolve } from "node:path";
import type { ArtifactKind } from "../domain/types.js";

export type StoredArtifact = {
  id: string;
  kind: ArtifactKind;
  path: string;
  createdAt: string;
};

export type ArtifactStore = {
  writeText(kind: ArtifactKind, content: string): Promise<StoredArtifact>;
  writeNodeText(nodeId: string, kind: ArtifactKind, content: string): Promise<StoredArtifact>;
  readText(path: string): Promise<string>;
};

export function createArtifactStore(rootDirectory: string): ArtifactStore {
  const rootPath = resolve(rootDirectory);

  return {
    writeText(kind, content) {
      return writeStoredArtifact(rootPath, createArtifactId(kind, content), kind, content);
    },
    writeNodeText(nodeId, kind, content) {
      return writeStoredArtifact(rootPath, createNodeArtifactId(nodeId, kind, content), kind, content);
    },
    readText(path) {
      return readFile(path, "utf8");
    }
  };
}

async function writeStoredArtifact(
  rootPath: string,
  id: string,
  kind: ArtifactKind,
  content: string
): Promise<StoredArtifact> {
  await mkdir(rootPath, { recursive: true });

  const filePath = join(rootPath, `${id}.txt`);

  await writeFile(filePath, content, "utf8");

  return {
    id,
    kind,
    path: filePath,
    createdAt: new Date().toISOString()
  };
}

function createArtifactId(kind: ArtifactKind, content: string): string {
  return createHash("sha256").update(`${kind}:${content}`).digest("hex").slice(0, 16);
}

function createNodeArtifactId(nodeId: string, kind: ArtifactKind, content: string): string {
  return createHash("sha256").update(`${nodeId}:${kind}:${content}`).digest("hex").slice(0, 16);
}
