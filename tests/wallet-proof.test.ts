import assert from "node:assert/strict";
import { test } from "node:test";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { authorizeWallet, issueChallenge } from "../lib/server/wallet-auth";
import { validWalletSignature } from "../lib/server/wallet-signature";
import { challengeMessage, type WalletChallenge } from "../lib/wallet-proof";

test("a wallet signature is bound to its challenge, address, origin, action and report", () => {
  const wallet = nacl.sign.keyPair();
  const challenge: WalletChallenge = {
    address: bs58.encode(wallet.publicKey),
    action: "report:anchor",
    reportId: "7c912302-a42e-4d42-9fcf-a14170a300b7",
    origin: "https://example.com",
    nonce: "40d6bca8-6fd4-4c09-a1dd-454b036a532a",
    expiresAt: "2026-12-11T12:00:00.000Z",
  };
  const signature = bs58.encode(nacl.sign.detached(new TextEncoder().encode(challengeMessage(challenge)), wallet.secretKey));
  assert.equal(validWalletSignature(challenge, signature), true);
  assert.equal(validWalletSignature({ ...challenge, address: bs58.encode(nacl.sign.keyPair().publicKey) }, signature), false);
  assert.equal(validWalletSignature({ ...challenge, origin: "https://other.example.com" }, signature), false);
  assert.equal(validWalletSignature({ ...challenge, action: "report:confirm" }, signature), false);
  assert.equal(validWalletSignature({ ...challenge, reportId: null }, signature), false);
  assert.equal(validWalletSignature({ ...challenge, nonce: crypto.randomUUID() }, signature), false);
  assert.equal(validWalletSignature({ ...challenge, expiresAt: "2026-12-11T12:01:00.000Z" }, signature), false);
  assert.equal(validWalletSignature(challenge, "no es base58"), false);
});

test("a wallet challenge uses the public host, expires and can be used only once", async (t) => {
  const req = new Request("https://localhost/api/reports", { headers: { host: "ecopulse.example.com" } });
  const wallet = nacl.sign.keyPair();
  const address = bs58.encode(wallet.publicKey);
  const first = await issueChallenge(req, address, "report:create", null);
  assert.equal(first.origin, "https://ecopulse.example.com");
  const proof = (challenge: WalletChallenge) => ({
    nonce: challenge.nonce,
    signature: bs58.encode(nacl.sign.detached(new TextEncoder().encode(challengeMessage(challenge)), wallet.secretKey)),
  });
  const uses = await Promise.allSettled([
    authorizeWallet(req, address, "report:create", null, proof(first)),
    authorizeWallet(req, address, "report:create", null, proof(first)),
  ]);
  assert.equal(uses.filter((use) => use.status === "fulfilled").length, 1);
  await assert.rejects(authorizeWallet(req, address, "report:create", null, proof(first)), { status: 401 });

  const second = await issueChallenge(req, address, "report:create", null);
  t.mock.method(Date, "now", () => Date.parse(second.expiresAt));
  await assert.rejects(authorizeWallet(req, address, "report:create", null, proof(second)), { status: 401 });
});
