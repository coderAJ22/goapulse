import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { dataRoot } from "./engine.ts";
import type { Runner } from "./query.ts";
import type { StorageBucketName } from "./storage.ts";

/**
 * Uploaded files, kept in `.data/files/`. Each file has a row in storage.objects,
 * and the policies on that table decide who may add or open it.
 */
export interface FileInfo {
  contentType: string;
  size: number;
}

/** Letters, digits, dashes and one extension, so a path can never leave the bucket folder. */
const SAFE_PATH = /^[\w-]+(?:\/[\w-]+){0,3}\.[a-z0-9]{2,5}$/i;

const location = (bucket: StorageBucketName, name: string) => path.join(dataRoot(), "files", bucket, ...name.split("/"));

export class FileStore {
  private readonly runner: Runner;
  constructor(runner: Runner) {
    this.runner = runner;
  }

  /** Null when the file does not exist or the caller may not see it. */
  async info(bucket: StorageBucketName, name: string): Promise<FileInfo | null> {
    if (!SAFE_PATH.test(name)) return null;
    const { rows } = await this.runner((sql) =>
      sql.query<{ content_type: string; size: number }>(
        "select content_type, size from storage.objects where bucket_id = $1 and name = $2",
        [bucket, name]
      )
    );
    return rows[0] ? { contentType: rows[0].content_type, size: rows[0].size } : null;
  }

  async save(bucket: StorageBucketName, name: string, contentType: string, bytes: Uint8Array): Promise<void> {
    if (!SAFE_PATH.test(name)) throw new Error("Invalid file path.");
    // The file is written inside the transaction, so a failed write leaves no row behind.
    await this.runner(async (sql) => {
      await sql.query("insert into storage.objects (bucket_id, name, content_type, size) values ($1, $2, $3, $4)", [
        bucket,
        name,
        contentType,
        bytes.byteLength,
      ]);
      const file = location(bucket, name);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, bytes, { flag: "wx" });
    });
  }

  async read(bucket: StorageBucketName, name: string): Promise<{ bytes: Buffer; contentType: string } | null> {
    const info = await this.info(bucket, name);
    if (!info) return null;
    return { bytes: await readFile(location(bucket, name)), contentType: info.contentType };
  }
}
