import { randomUUID } from "node:crypto";
import { readFile, rename, rm, writeFile } from "node:fs/promises";

export function createSavedStore(path) {
  let lastWrite = Promise.resolve();

  async function list() {
    try {
      return JSON.parse(await readFile(path, "utf8"));
    } catch (err) {
      if (err.code === "ENOENT") return [];
      throw err;
    }
  }

  function setSaved(jobId, saved) {
    // Serialize read-modify-write so simultaneous requests keep each other's changes.
    const write = lastWrite.then(async () => {
      const ids = await list();
      if (ids.includes(jobId) === saved) return false;

      const next = saved ? [...ids, jobId] : ids.filter((id) => id !== jobId);
      const tempPath = `${path}.${randomUUID()}.tmp`;
      try {
        await writeFile(tempPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
        await rename(tempPath, path);
      } catch (err) {
        await rm(tempPath, { force: true }).catch(() => {});
        throw err;
      }
      return true;
    });
    lastWrite = write.catch(() => {});
    return write;
  }

  return { list, setSaved };
}
