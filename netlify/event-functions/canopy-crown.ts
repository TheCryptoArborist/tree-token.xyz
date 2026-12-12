import { searchPayments } from "../../scripts/canopy-crown/payment-search.mjs";
import { verifyReconciliation } from "../../scripts/canopy-crown/reconciliation.mjs";
import { readSettlementTransaction } from '../../scripts/canopy-crown/settlement-history.mjs';
import { createSessionAccess } from "../../scripts/canopy-crown/session-access.mjs";
import { createReplayValidator } from "../../scripts/canopy-crown/replay-validation.mjs";
import { SuiGrpcClient } from "@mysten/sui/grpc";
import { bcs } from "@mysten/sui/bcs";
import { getCanonicalNftreeOwnership } from "../functions/nftree-wallet.ts";
import {
  EVENT_ORIGINS,
  requireEventHolder,
} from "../lib/arcade-event-access.ts";
import { readRecoveryTransaction } from "../lib/arcade-monthly-core.ts";
import { createService } from "../../scripts/canopy-crown/service.mjs";
import { CrownStore } from "../../scripts/canopy-crown/store.mjs";
import { CrownError, RECIPIENT } from "../../scripts/canopy-crown/domain.mjs";
import {
  verifyEntry,
  verifyTransfer,
} from "../../scripts/canopy-crown/payments.mjs";
const env = (k: string) =>
  (globalThis as any).Netlify?.env?.get(k) ?? process.env[k];
async function rpc(name: string, args: any) {
  const url = env("ARCADE_GROWTH_SUPABASE_URL") || env("TREE_KNOWLEDGE_TRIAL_SUPABASE_URL"),
    key = env("ARCADE_GROWTH_SUPABASE_SECRET_KEY") || env("TREE_KNOWLEDGE_TRIAL_SUPABASE_SECRET_KEY");
  if (!url || !key || !/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url))
    throw new CrownError("service-unavailable", 503);
  const r = await fetch(url.replace(/\/$/, "") + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(12000),
    }),
    data = await r.json();
  if (!r.ok) {
    if (data.code === "23505") throw new CrownError("payment-used", 409);
    for (const code of [
      "invalid-session",
      "expired-session",
      "version-conflict",
      "organizer-required",
      "event-locked",
    ])
      if (data.message?.includes(code))
        throw new CrownError(code, code === "organizer-required" ? 403 : ["invalid-session","expired-session"].includes(code) ? 401 : 409);
    throw new CrownError("service-unavailable", 503);
  }
  return data;
}
const client = () =>
  new SuiGrpcClient({
    network: "mainnet",
    baseUrl: "https://fullnode.mainnet.sui.io:443",
  });
const decode = (bytes: string) =>
  new TextDecoder("utf-8", { fatal: true }).decode(
    Uint8Array.from(bcs.vector(bcs.u8()).fromBase64(bytes)),
  );
// Intentionally closed in this candidate. There is no environment flag that can
// substitute for a reviewed r25 run validator or real wallet checkout acceptance.
export default createService({
  origins: EVENT_ORIGINS,
  clock: Date.now,
  store: new CrownStore(rpc),
  capabilities: { payments: false, scoring: false, awards: false, reconciliation: false },
  ...createSessionAccess({rpc}),
  eligibility: async (auth: any, origin: string) => {
    await requireEventHolder(auth, origin, getCanonicalNftreeOwnership);
    return true;
  },
  verifyPayment: async (i: any, s: any, d: string) =>
    verifyEntry(
      await readRecoveryTransaction(client(), d),
      i,
      s,
      d,
      Date.now(),
      decode,
    ),
  searchPayments,
  verifyReconciliation: async (i: any, s: any, d: string) =>
    verifyReconciliation(await readRecoveryTransaction(client(), d), i, s, d, Date.now(), decode),
  // No approved deterministic package or isolated executor is configured yet.
  validateRun: createReplayValidator(),
  verifySettlement: async (p: any, s: any, d: string) => ({
    digest: d,
    wallet: p.wallet,
    amountUnits: p.amountUnits,
    paidAt: verifyTransfer(
      await readSettlementTransaction(client(), d, { readPrimary: readRecoveryTransaction }),
      {
        digest: d,
        sender: RECIPIENT,
        recipient: p.wallet,
        amountUnits: p.amountUnits,
        notBefore: Date.parse(p.createdAt || s.final?.finalizedAt || s.cancelledAt),
        notAfter: Date.now() + 1,
        now: Date.now(),
      },
      decode,
    ),
  }),
  deliverAwards: async () => {
    throw new CrownError("profile-studio-award-adapter-required", 409);
  },
});
export const config = {
  path: "/api/canopy-crown",
  method: ["GET", "POST"],
  rateLimit: {
    action: "rate_limit",
    aggregateBy: ["domain", "ip"],
    windowSize: 60,
    windowLimit: 60,
  },
};
