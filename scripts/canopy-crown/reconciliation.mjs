import { TERMS } from "../arcade-events/core.mjs";
import { requireThat, RECIPIENT } from "./domain.mjs";
import { verifyTransfer } from "./payments.mjs";

// Read-only classification of a known transaction. Missing/unavailable evidence
// must throw; it cannot resolve an intent as unpaid. HTTP callers supply only a digest.
export function verifyReconciliation(result, intent, event, digest, now, decodeVector) {
  const changes = result?.Transaction?.balanceChanges;
  requireThat(Array.isArray(changes), "payment-not-verified");
  let received = 0n;
  for (const c of changes) {
    if (c.coinType !== TERMS.coinType || typeof c.address !== "string" ||
        !/^0x[0-9a-f]{1,64}$/i.test(c.address) ||
        "0x" + c.address.slice(2).toLowerCase().padStart(64, "0") !== RECIPIENT) continue;
    requireThat(/^-?\d+$/.test(String(c.amount)), "invalid-balance");
    received += BigInt(c.amount);
  }
  requireThat(received > 0n, "wrong-transfer");
  const paidAt = verifyTransfer(result, {
    digest, sender: intent.wallet, recipient: RECIPIENT,
    amountUnits: String(received), memo: intent.memo,
    notBefore: Math.max(Date.parse(intent.createdAt), Date.parse(event.registrationOpens)),
    notAfter: now + 1, now,
  }, decodeVector);
  return {
    digest, intentId: intent.id, eventId: event.id, wallet: intent.wallet,
    paidAt, amountUnits: String(received), checkpoint: String(result.Transaction.checkpoint),
  };
}
