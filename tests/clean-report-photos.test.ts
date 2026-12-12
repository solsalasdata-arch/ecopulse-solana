import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import { test } from "node:test";
import { promisify } from "node:util";

const exec = promisify(execFile);

test("photo cleanup CLI retires expired photos and only acknowledges successful Storage removals", async () => {
  const bucket = "report-photos";
  const expired = "2026-01-01/e0000000-0000-4000-8000-000000000002.png";
  const fresh = "2026-04-01/e0000000-0000-4000-8000-000000000003.jpg";
  const objects = new Set([expired, fresh]);
  const queue = new Set<string>();
  let activeExpiredRow = true;
  let rejectStorage = true;
  const calls: string[] = [];
  const service = createServer(async (req, res) => {
    const url = new URL(req.url!, "http://localhost");
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk);
    res.setHeader("Content-Type", "application/json");
    const respond = (data: unknown, status = 200) => {
      res.writeHead(status).end(JSON.stringify(data));
    };
    if (req.method === "POST" && url.pathname === "/rest/v1/rpc/retire_eco_photos") {
      calls.push("retire");
      if (!activeExpiredRow) return respond(0);
      activeExpiredRow = false;
      queue.add(expired);
      return respond(1);
    }
    if (req.method === "DELETE" && url.pathname === `/storage/v1/object/${bucket}`) {
      const { prefixes } = JSON.parse(Buffer.concat(chunks).toString());
      if (JSON.stringify(prefixes) !== JSON.stringify([expired])) return respond({ message: "Wrong path" }, 400);
      calls.push("remove");
      if (rejectStorage) return respond({ message: "Storage unavailable" }, 503);
      objects.delete(expired);
      return respond([{ name: expired }]);
    }
    if (url.pathname === "/rest/v1/report_photo_removals") {
      if (req.method === "GET") {
        calls.push("read");
        return respond([...queue].map((object_path) => ({ bucket, object_path })));
      }
      if (req.method === "DELETE" && url.searchParams.get("bucket") === `eq.${bucket}`
        && url.searchParams.get("object_path") === `in.(${expired})`) {
        calls.push("acknowledge");
        queue.delete(expired);
        return res.writeHead(204).end();
      }
    }
    return respond({ message: "Unexpected request" }, 400);
  });
  service.listen(0, "127.0.0.1");
  await once(service, "listening");
  try {
    const address = service.address();
    assert.ok(address && typeof address === "object");
    const cleanup = () => exec("npm", ["run", "reports:clean-photos"], {
      env: { ...process.env, SUPABASE_URL: `http://127.0.0.1:${address.port}`,
        SUPABASE_SERVICE_ROLE_KEY: "fake-storage-key", ECOPULSE_DEMO_MODE: "" },
      timeout: 10_000,
    });
    await assert.rejects(cleanup(), /Storage removal failed; the queue was preserved for retry/);
    assert.deepEqual(calls, ["retire", "read", "remove"]);
    assert.deepEqual([...queue], [expired]);
    assert.deepEqual([...objects], [expired, fresh]);

    rejectStorage = false;
    const { stdout } = await cleanup();
    assert.match(stdout, /Photo cleanup acknowledged 1 object\(s\)/);
    assert.deepEqual(calls.slice(3), ["retire", "read", "remove", "acknowledge", "read"]);
    assert.deepEqual([...queue], []);
    assert.deepEqual([...objects], [fresh]);
  } finally {
    await new Promise<void>(resolve => service.close(() => resolve()));
  }
});
