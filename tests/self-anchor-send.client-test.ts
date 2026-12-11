import assert from "node:assert/strict";
import { test } from "node:test";
import { Connection } from "@solana/web3.js";
import { sendSelfAnchor } from "../lib/client/self-anchor-send";
import type { SubmittedSelfAnchor } from "../lib/anchor-memo";

test("self-funded anchors discard definitive preflight rejections but retain uncertain or already-processed sends", async () => {
  const anchor = { signature: "saved-signature", lastValidBlockHeight: 100 };
  for (const [rpcError, clear] of [
    ["Transaction simulation failed: Blockhash not found", true],
    ["Transaction simulation failed: This transaction has already been processed", false],
    [null, false],
  ] as const) {
    const saved: (SubmittedSelfAnchor | null)[] = [];
    const rpc = new Connection("http://127.0.0.1:8899", {
      fetch: async (_url, init) => {
        assert.deepEqual(saved, [anchor]);
        if (!rpcError) throw new Error("Connection dropped");
        const { id } = JSON.parse(String(init?.body));
        return Response.json({ jsonrpc: "2.0", id, error: { code: -32002, message: rpcError, data: { logs: [] } } });
      },
    });
    await assert.rejects(sendSelfAnchor(anchor, (entry) => saved.push(entry),
      () => rpc.sendRawTransaction(Buffer.from("signed transaction"))));
    assert.deepEqual(saved, clear ? [anchor, null] : [anchor]);
  }
});
