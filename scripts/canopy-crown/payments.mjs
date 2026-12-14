import { TERMS } from "../arcade-events/core.mjs";
import { RECIPIENT, requireThat } from "./domain.mjs";
const norm = (a) =>
  typeof a === "string" && /^0x[0-9a-f]{1,64}$/i.test(a)
    ? "0x" + a.slice(2).toLowerCase().padStart(64, "0")
    : "";
// bcs decoder is injected by the pinned SDK adapter, never by an HTTP caller.
export function verifyTransfer(
  result,
  { digest, sender, recipient, amountUnits, memo, notBefore, notAfter, now },
  decodeVector,
) {
  const t = result?.Transaction;
  requireThat(
    result?.$kind === "Transaction" &&
      t?.status?.success === true &&
      t.digest === digest,
    "payment-not-verified",
  );
  requireThat(
    Number.isSafeInteger(t.timestampMs) &&
      /^\d+$/.test(String(t.checkpoint)) &&
      BigInt(t.checkpoint) > 0n,
    "payment-pending",
    409,
  );
  requireThat(
    t.timestampMs >= notBefore &&
      t.timestampMs < notAfter &&
      t.timestampMs <= now,
    "payment-outside-window",
  );
  requireThat(
    norm(t.transaction?.sender) === sender && sender !== recipient,
    "wrong-sender",
  );
  let received = 0n,
    spent = 0n;
  for (const c of t.balanceChanges || []) {
    if (c.coinType !== TERMS.coinType) continue;
    requireThat(/^-?\d+$/.test(String(c.amount)), "invalid-balance");
    if (norm(c.address) === recipient) received += BigInt(c.amount);
    if (norm(c.address) === sender) spent += BigInt(c.amount);
  }
  requireThat(
    received === BigInt(amountUnits) && spent === -BigInt(amountUnits),
    "wrong-transfer",
  );
  if (memo) {
    const found = t.transaction?.commands?.some((c) => {
      const m = c.MoveCall;
      if (
        !m ||
        norm(m.package) !== norm("0x1") ||
        m.module !== "string" ||
        m.function !== "utf8" ||
        m.typeArguments?.length ||
        m.arguments?.length !== 1
      )
        return false;
      const i = m.arguments[0]?.Input;
      if (!Number.isInteger(i) || i < 0) return false;
      try {
        return decodeVector(t.transaction.inputs[i]?.Pure?.bytes) === memo;
      } catch {
        return false;
      }
    });
    requireThat(found, "intent-binding-missing");
  }
  return new Date(t.timestampMs).toISOString();
}
export function verifyEntry(result, intent, event, digest, now, decodeVector) {
  const paidAt = verifyTransfer(
    result,
    {
      digest,
      sender: intent.wallet,
      recipient: RECIPIENT,
      amountUnits: TERMS.entryFeeUnits,
      memo: intent.memo,
      notBefore: Math.max(
        Date.parse(intent.createdAt),
        Date.parse(event.registrationOpens),
      ),
      notAfter: Math.min(
        Date.parse(intent.expiresAt),
        Date.parse(event.registrationEnds),
      ),
      now,
    },
    decodeVector,
  );
  return {
    digest,
    intentId: intent.id,
    wallet: intent.wallet,
    eventId: event.id,
    paidAt,
  };
}
