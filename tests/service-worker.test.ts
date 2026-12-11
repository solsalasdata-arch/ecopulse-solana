import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

test("the offline app shell includes Next chunks and survives a missing optional asset", async () => {
  const origin = "https://example.test";
  const app = '<link href="/_next/static/app.css"><script src="/_next/static/app.js"></script>';
  const handlers = new Map<string, (event: Record<string, unknown>) => void>();
  const entries = new Map<string, Response>();
  let offline = false;
  const path = (value: string) => new URL(value, origin).pathname;
  const fetch = async (value: string) => {
    if (offline) throw new Error("offline");
    const url = path(value);
    if (url === "/icons/icon-512.png") return new Response(null, { status: 404 });
    return new Response(url === "/app" ? app : url);
  };
  const addAll = async (urls: string[]) => {
    const responses = await Promise.all(urls.map(fetch));
    if (responses.some((response) => !response.ok)) throw new Error("Precache failed");
    urls.forEach((url, i) => entries.set(path(url), responses[i]));
  };
  const match = async (key: string) => entries.get(path(key));
  let waiting = false;
  runInNewContext(await readFile("public/sw.js", "utf8"), {
    self: {
      location: { origin },
      addEventListener: (name: string, callback: (event: Record<string, unknown>) => void) => handlers.set(name, callback),
      skipWaiting: () => { waiting = true; },
    },
    fetch, URL,
    caches: {
      match,
      open: async () => ({
        addAll, add: (url: string) => addAll([url]), match,
        put: async (url: string, response: Response) => entries.set(path(url), response),
      }),
    },
  });
  const dispatch = async (name: string, args: Record<string, unknown> = {}) => {
    let result: Promise<unknown> | undefined;
    const retain = (value: Promise<unknown>) => { result = value; };
    handlers.get(name)?.({ ...args, waitUntil: retain, respondWith: retain });
    return result;
  };
  await dispatch("install");
  assert.ok(waiting);
  assert.equal(entries.has("/icons/icon-512.png"), false);
  assert.ok(entries.has("/_next/static/app.css"));
  assert.ok(entries.has("/_next/static/app.js"));
  await dispatch("message", { data: { type: "cache-next-assets", urls: [
    `${origin}/_next/static/map.js`, `${origin}/api/reports`, "https://other.test/_next/static/other.js",
  ] } });
  assert.ok(entries.has("/_next/static/map.js"));
  assert.equal(entries.has("/api/reports"), false);
  assert.equal(entries.has("/_next/static/other.js"), false);
  offline = true;
  const response = await dispatch("fetch", { request: { method: "GET", mode: "navigate", url: `${origin}/app` } });
  assert.ok(response instanceof Response);
  assert.equal(await response.text(), app);
});
