import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer } from "node:net";
import { test } from "node:test";
import { setTimeout } from "node:timers/promises";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { challengeMessage, type WalletChallenge } from "../lib/wallet-proof";

async function withServer(demo: boolean, run: (base: string, logs: string[]) => Promise<void>, mock?: "voice" | "photos" | "unreachable") {
  const socket = createServer().listen(0, "127.0.0.1");
  await once(socket, "listening");
  const address = socket.address();
  assert.ok(address && typeof address !== "string");
  socket.close();
  await once(socket, "close");
  const base = `http://127.0.0.1:${address.port}`;
  const preload = mock ? ["--import", "data:text/javascript," + encodeURIComponent(`
    const fetchOriginal = globalThis.fetch;
    globalThis.fetch = (input, ...args) => {
      const url = input instanceof Request ? input.url : String(input);
      if (url === "https://supabase.invalid/rest/v1/rpc/take_api_quota") {
        return Promise.resolve(Response.json(true));
      }
      if (url.startsWith("https://api.elevenlabs.io/")) {
        return Promise.reject(new Error("internal upstream diagnostics"));
      }
      const target = new URL(url);
      if (target.hostname === "supabase.invalid" && target.pathname === "/rest/v1/reports") {
        if (${JSON.stringify(mock)} === "unreachable") {
          return Promise.resolve(Response.json({ message: "private-wallet -23.7364 private-signature private-key" }, { status: 503 }));
        }
        if (!target.searchParams.has("id")) return Promise.resolve(Response.json([]));
        const id = target.searchParams.get("id").slice(3);
        const path = "2026-05-01/" + id + ".jpg";
        const expired = id.endsWith("2");
        return Promise.resolve(Response.json([{
          id, category: "fire", created_at: new Date(Date.now() - (expired ? 91 * 86400 : 0) * 1000).toISOString(),
          image_url: "https://supabase.invalid/storage/v1/object/public/report-photos/" + path,
        }]));
      }
      if (target.hostname === "supabase.invalid" && target.pathname.startsWith("/storage/v1/object/sign/report-photos/")) {
        const { expiresIn } = JSON.parse(args[0].body);
        if (!Number.isInteger(expiresIn) || expiresIn <= 0 || expiresIn > 60 || target.pathname.endsWith("2.jpg")) {
          return Promise.resolve(Response.json({ message: "unexpected signature request" }, { status: 400 }));
        }
        return Promise.resolve(Response.json({ signedURL: target.pathname.slice("/storage/v1".length) + "?token=test-signature" }));
      }
      return fetchOriginal(input, ...args);
    };
  `)] : [];
  const server = spawn(process.execPath, [...preload, "node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(address.port)], {
    stdio: ["ignore", "inherit", "pipe"],
    env: {
      ...process.env,
      NODE_ENV: "production",
      VERCEL: "",
      ECOPULSE_DEMO_MODE: demo ? "1" : "",
      SUPABASE_URL: mock ? "https://supabase.invalid" : "",
      NEXT_PUBLIC_SUPABASE_URL: "",
      SUPABASE_SERVICE_ROLE_KEY: mock ? "test-only" : "",
      SOLANA_TREASURY_SECRET_KEY: "",
      ELEVENLABS_API_KEY: mock === "voice" ? "test-only" : "",
    },
  });
  const logs: string[] = [];
  server.stderr.setEncoding("utf8").on("data", (chunk: string) => {
    logs.push(chunk);
    process.stderr.write(chunk);
  });
  const exited = once(server, "exit");
  try {
    for (let attempt = 0; ; attempt++) {
      const response = await fetch(`${base}/app`, { signal: AbortSignal.timeout(1_000) }).catch(() => null);
      if (response?.ok) { await response.text(); break; }
      if (attempt === 55 || server.exitCode !== null) throw new Error("Next server did not start");
      await setTimeout(250);
    }
    await run(base, logs);
  } finally {
    server.kill();
    await exited;
  }
}

test("health reports demo, reachable durable storage, and unavailable durable storage", async () => {
  for (const [demo, mock, status, storage, durableReachable] of [
    [true, undefined, 200, "memory", false],
    [false, "photos", 200, "supabase", true],
    [false, "unreachable", 503, "supabase", false],
    [false, undefined, 503, "unavailable", false],
  ] as const) {
    await withServer(demo, async (base, logs) => {
      const response = await fetch(`${base}/api/health?wallet=private-wallet`);
      assert.equal(response.status, status);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.deepEqual(await response.json(), { ok: status === 200, storage, durableReachable });
      if (status === 503) {
        await fetch(`${base}/api/reports?wallet=private-wallet`);
        for (let i = 0; i < 30 && !logs.join("").includes('"route":"GET /api/reports"'); i++) await setTimeout(25);
        const output = logs.join("");
        assert.match(output, /"event":"api_error","route":"GET \/api\/reports","status":503/);
        assert.doesNotMatch(output, /private-wallet|-23\.7364|private-signature|private-key/);
      }
    }, mock);
  }
});

test("a production runtime fails closed without durable storage or explicit demo", async () => {
  await withServer(false, async (base) => {
    const response = await fetch(`${base}/api/reports`);
    assert.equal(response.status, 503);
    assert.match(await response.text(), /Configurá Supabase/);
  });
});

test("production sends browser security and API cache isolation headers", async () => {
  await withServer(true, async (base) => {
    const page = await fetch(`${base}/app`);
    assert.equal(page.headers.get("x-content-type-options"), "nosniff");
    assert.equal(page.headers.get("x-frame-options"), "DENY");
    assert.equal(page.headers.get("referrer-policy"), "no-referrer");
    assert.match(page.headers.get("content-security-policy") ?? "", /frame-ancestors 'none'/);
    const csp = page.headers.get("content-security-policy") ?? "";
    assert.match(csp, /(?:^|;\s*)script-src 'self'(?:\s|;|$)/);
    assert.match(csp, /(?:^|;\s*)script-src-attr 'none'(?:;|$)/);
    assert.doesNotMatch(csp, /'unsafe-eval'/);
    for (const path of ["/api/reports", "/api/reports?limit=51"]) {
      assert.equal((await fetch(base + path)).headers.get("cache-control"), "no-store");
    }
  });
});

test("unidentified clients share only the global quota and public reads have separate quotas", async () => {
  await withServer(true, async (base) => {
    const voice = () => fetch(`${base}/api/voice`, { method: "POST", body: '{"text":"test"}' });
    const requests = Array.from({ length: 9 }, voice);
    assert.deepEqual((await Promise.all(requests)).map((response) => response.status), Array(9).fill(200));
    const read = (path: string) => fetch(base + path, { headers: { "x-forwarded-for": "192.0.2.1" } });
    const untilLimited = async (path: string, budget: number) => {
      for (let offset = 0; offset <= budget; offset += 32) {
        const batch = await Promise.all(Array.from({ length: Math.min(32, budget + 1 - offset) }, () => read(path)));
        if (batch.some((response) => response.status === 429)) return;
      }
      assert.fail(`No quota enforced for ${path}`);
    };
    await untilLimited("/api/reports?limit=1", 600);
    assert.equal((await read("/api/reports/00000000-0000-0000-0000-000000000000")).status, 404);
    await untilLimited("/api/reports/00000000-0000-0000-0000-000000000000", 600);
  });
});

test("voice fallback does not disclose upstream exception details", async () => {
  await withServer(false, async (base) => {
    const response = await fetch(`${base}/api/voice`, {
      method: "POST",
      body: JSON.stringify({ text: "Test briefing" }),
    });
    const body = await response.json();
    assert.equal(body.engine, "browser");
    assert.equal(body.text, "Test briefing");
    assert.doesNotMatch(JSON.stringify(body), /internal upstream diagnostics/);
  }, "voice");
});

test("only signs unexpired report photos and never returns the stored bucket URL", async () => {
  await withServer(false, async (base) => {
    const fresh = "e0000000-0000-4000-8000-000000000001";
    const expired = "e0000000-0000-4000-8000-000000000002";
    const photo = async (id: string) => {
      const response = await fetch(`${base}/api/reports/${id}`);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get("cache-control"), "no-store");
      return response.json();
    };
    assert.deepEqual(await photo(fresh), { ok: true,
      imageUrl: `https://supabase.invalid/storage/v1/object/sign/report-photos/2026-05-01/${fresh}.jpg?token=test-signature` });
    assert.deepEqual(await photo(expired), { ok: true, imageUrl: null });
  }, "photos");
});

test("demo signs a report, publishes matching evidence and keeps it out of operational briefings", async () => {
  await withServer(true, async (base) => {
    async function api(path: string, body?: object, method = "POST") {
      const response = await fetch(base + path, body ? {
        method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      } : undefined);
      return { status: response.status, body: await response.json() };
    }
    const wallet = nacl.sign.keyPair();
    const walletAddress = bs58.encode(wallet.publicKey);
    const listing = await api("/api/reports");
    assert.equal(listing.body.backend, "memory");
    assert.equal(listing.body.reports.length, 8);
    const first = await api("/api/reports?limit=3");
    const second = await api(`/api/reports?limit=3&cursor=${first.body.nextCursor}`);
    assert.deepEqual([...first.body.reports, ...second.body.reports].map((r) => r.id), listing.body.reports.slice(0, 6).map((r: { id: string }) => r.id));
    assert.equal((await api("/api/reports?limit=51")).status, 400);
    assert.equal((await api("/api/reports?cursor=bad")).status, 400);
    const issued = await api("/api/wallet/challenge", { action: "report:create", walletAddress });
    assert.equal(issued.status, 200);
    const challenge: WalletChallenge = issued.body.challenge;
    assert.equal(challenge.origin, base);
    const signature = bs58.encode(nacl.sign.detached(Buffer.from(challengeMessage(challenge)), wallet.secretKey));
    const image = await readFile("public/seed/photos/report-1.jpg");
    const payload = {
      walletAddress, category: "fire", severity: "high", lat: -23.7364, lng: -64.8545,
      description: "Incendio con fuego y humo", gpsAccuracy: 10,
      imageDataUrl: `data:image/jpeg;base64,${image.toString("base64")}`,
      proof: { nonce: challenge.nonce, signature },
    };
    const created = await api("/api/reports", payload);
    assert.equal(created.status, 201, JSON.stringify(created.body.error));
    assert.deepEqual([created.body.report.lat, created.body.report.lng], [-23.74, -64.85]);
    const { id, sha256 } = created.body.report;
    assert.equal((await api("/api/reports", payload)).status, 401);
    const { body: publicList } = await api("/api/reports");
    const publicReport = publicList.reports.find((report: { id: string }) => report.id === id);
    assert.deepEqual([publicReport.lat, publicReport.lng, publicReport.imageUrl], [-23.74, -64.85, null]);
    const detail = await api(`/api/reports/${id}`);
    assert.equal(detail.status, 200);
    assert.equal(createHash("sha256").update(Buffer.from(detail.body.imageUrl.split(",")[1], "base64")).digest("hex"), sha256);

    const neighbor = nacl.sign.keyPair();
    const neighborAddress = bs58.encode(neighbor.publicKey);
    const neighborIssued = await api("/api/wallet/challenge", { action: "report:create", walletAddress: neighborAddress });
    assert.equal(neighborIssued.status, 200);
    const neighborChallenge: WalletChallenge = neighborIssued.body.challenge;
    const neighborSignature = bs58.encode(nacl.sign.detached(Buffer.from(challengeMessage(neighborChallenge)), neighbor.secretKey));
    const neighborImage = await readFile("public/seed/photos/report-2.jpg");
    const neighborReport = await api("/api/reports", {
      ...payload,
      walletAddress: neighborAddress,
      lng: payload.lng + 0.01,
      imageDataUrl: `data:image/jpeg;base64,${neighborImage.toString("base64")}`,
      proof: { nonce: neighborChallenge.nonce, signature: neighborSignature },
    });
    assert.equal(neighborReport.status, 201, JSON.stringify(neighborReport.body.error));
    const pageWithCorroboration = await api("/api/reports?limit=1");
    assert.equal(pageWithCorroboration.body.reports[0].corroborations, 1);
    const nextPageWithCorroboration = await api(`/api/reports?limit=1&cursor=${pageWithCorroboration.body.nextCursor}`);
    assert.equal(nextPageWithCorroboration.body.reports[0].corroborations, 1);
    assert.deepEqual(
      new Set([pageWithCorroboration.body.reports[0].id, nextPageWithCorroboration.body.reports[0].id]),
      new Set([neighborReport.body.report.id, id]),
    );

    const voice = await api("/api/voice", { zone: "all" });
    assert.equal(voice.body.engine, "browser");
    assert.match(voice.body.text, /sin alertas ciudadanas vigentes/);
    assert.doesNotMatch(voice.body.text, /Calilegua|incendio/);
    assert.equal((await api("/api/solana/anchor")).body.configured, false);

    const reportUrl = `/api/reports/${id}`;
    assert.equal((await api(reportUrl, { walletAddress, proof: payload.proof }, "DELETE")).status, 401);
    for (const signer of [nacl.sign.keyPair(), wallet]) {
      const address = bs58.encode(signer.publicKey);
      const issued = await api("/api/wallet/challenge", { action: "report:delete", reportId: id, walletAddress: address });
      assert.equal(issued.status, 200);
      const challenge: WalletChallenge = issued.body.challenge;
      const signature = bs58.encode(nacl.sign.detached(Buffer.from(challengeMessage(challenge)), signer.secretKey));
      const deletion = { walletAddress: address, proof: { nonce: challenge.nonce, signature } };
      assert.equal((await api(reportUrl, deletion, "DELETE")).status, signer === wallet ? 200 : 404);
      assert.equal((await api(reportUrl, deletion, "DELETE")).status, 401);
    }
    assert.equal((await api(reportUrl)).status, 404);
    assert.ok(!(await api("/api/reports")).body.reports.some((report: { id: string }) => report.id === id));
  });
});
