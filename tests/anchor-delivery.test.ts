import assert from "node:assert/strict";
import { test } from "node:test";
import type { Connection, SignatureStatus } from "@solana/web3.js";
import { deliverAnchor, isExpiredSelfAnchor, type PreparedAnchor } from "../lib/server/anchor-delivery";

const anchor: PreparedAnchor = {
  signature: "persisted-signature",
  transaction_b64: Buffer.from("signed transaction").toString("base64"),
  blockhash: "blockhash",
  last_valid_block_height: 100,
  reward_lamports: 5_000_000,
};
const finalized: SignatureStatus = { slot: 1, err: null, confirmations: null, confirmationStatus: "finalized" };
const epochInfo = (blockHeight: number) => ({ epoch: 1, slotIndex: 1, slotsInEpoch: 100, absoluteSlot: 200, blockHeight });

test("a missing self-funded signature expires only after the finalized height passes its deadline", async () => {
  let height = 100;
  let historySlot = 200;
  let status: SignatureStatus | null = null;
  const rpc: Parameters<typeof isExpiredSelfAnchor>[0] = {
    getEpochInfo: async (commitment) => {
      assert.equal(commitment, "finalized");
      return epochInfo(height);
    },
    getSignatureStatuses: async (signatures, options) => {
      assert.deepEqual(signatures, [anchor.signature]);
      assert.equal(options?.searchTransactionHistory, true);
      return { context: { slot: historySlot }, value: [status] };
    },
  };
  assert.equal(await isExpiredSelfAnchor(rpc, anchor.signature, 100), false);
  height++;
  assert.equal(await isExpiredSelfAnchor(rpc, anchor.signature, 100), true);
  historySlot--;
  assert.equal(await isExpiredSelfAnchor(rpc, anchor.signature, 100), false);
  historySlot++;
  status = finalized;
  assert.equal(await isExpiredSelfAnchor(rpc, anchor.signature, 100), false);
});

test("a timed-out send is retried with the identical reserved bytes, never a replacement", async () => {
  const sent: Buffer[] = [];
  const rpc = {
    getSignatureStatuses: async (signatures) => {
      assert.deepEqual(signatures, [anchor.signature]);
      return { context: { slot: 1 }, value: [null] };
    },
    getEpochInfo: async () => epochInfo(99),
    sendRawTransaction: async (bytes) => {
      sent.push(Buffer.from(bytes));
      if (sent.length === 1) throw new Error("RPC timeout");
      return anchor.signature;
    },
    confirmTransaction: (async () => ({ context: { slot: 1 }, value: { err: null } })) as Connection["confirmTransaction"],
  } satisfies Parameters<typeof deliverAnchor>[0];
  assert.equal(await deliverAnchor(rpc, anchor), "pending");
  assert.equal(await deliverAnchor(rpc, anchor), "finalized");
  assert.deepEqual(sent, [Buffer.from(anchor.transaction_b64, "base64"), Buffer.from(anchor.transaction_b64, "base64")]);
});

test("reconciliation never sends an expired or already-finalized reservation", async () => {
  let status: SignatureStatus | null = finalized;
  const rpc = {
    getSignatureStatuses: async () => ({ context: { slot: 200 }, value: [status] }),
    getEpochInfo: async () => epochInfo(101),
    sendRawTransaction: async () => { assert.fail("must not broadcast"); },
    confirmTransaction: (async () => { assert.fail("must not confirm again"); }) as Connection["confirmTransaction"],
  } satisfies Parameters<typeof deliverAnchor>[0];
  assert.equal(await deliverAnchor(rpc, anchor), "finalized");
  status = { ...finalized, err: "AccountNotFound" };
  assert.equal(await deliverAnchor(rpc, anchor), "failed");
  status = null;
  assert.equal(await deliverAnchor(rpc, anchor), "expired");
});

test("sponsored reconciliation checks history again after detecting an expired blockhash", async () => {
  let lookups = 0;
  let historySlot = 199;
  let historyStatus: SignatureStatus | null = null;
  const rpc = {
    getSignatureStatuses: async (_signatures, options) => {
      assert.equal(options?.searchTransactionHistory, true);
      return { context: { slot: historySlot }, value: [lookups++ % 2 === 0 ? null : historyStatus] };
    },
    getEpochInfo: async (commitment) => {
      assert.equal(commitment, "finalized");
      return epochInfo(101);
    },
    sendRawTransaction: async () => { assert.fail("must not broadcast"); },
    confirmTransaction: (async () => { assert.fail("must not confirm again"); }) as Connection["confirmTransaction"],
  } satisfies Parameters<typeof deliverAnchor>[0];
  assert.equal(await deliverAnchor(rpc, anchor), "pending");
  assert.equal(lookups, 2);
  historyStatus = finalized;
  historySlot++;
  assert.equal(await deliverAnchor(rpc, anchor), "finalized");
  assert.equal(lookups, 4);
});
