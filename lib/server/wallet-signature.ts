import { ed25519 } from "@noble/curves/ed25519";
import bs58 from "bs58";
import { challengeMessage, type WalletChallenge } from "../wallet-proof";

export function validWalletSignature(challenge: WalletChallenge, signature: string) {
  if (signature.length > 90) return false;
  try {
    const address = bs58.decode(challenge.address);
    const bytes = bs58.decode(signature);
    if (address.length !== 32 || bytes.length !== 64) return false;
    return ed25519.verify(bytes, new TextEncoder().encode(challengeMessage(challenge)), address, { zip215: false });
  } catch {
    return false;
  }
}
