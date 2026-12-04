import { createReplayValidator } from "../../scripts/canopy-crown/replay-validation.mjs";
import { createHash } from "node:crypto";
import { SuiGrpcClient } from "@mysten/sui/grpc";
import { bcs } from "@mysten/sui/bcs";
import { getCanonicalNftreeOwnership } from "../functions/nftree-wallet.ts";
import {
  EVENT_ORIGINS,
  validEventSession,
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
  const url = env("ARCADE_GROWTH_SUPABASE_URL"),
    key = env("ARCADE_GROWTH_SUPABASE_SECRET_KEY");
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
      "version-conflict",
      "organizer-required",
      "event-locked",
    ])
      if (data.message?.includes(code))
        throw new CrownError(code, code === "organizer-required" ? 403 : 409);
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
  capabilities: { payments: false, scoring: false, awards: false },
  authenticate: async (req: Request, origin: string) => {
    const m = /^Bearer ([a-f0-9]{64})$/.exec(
      req.headers.get("authorization") || "",
    );
    if (!m) throw new CrownError("invalid-session", 401);
    const base = {
      p_token_sha256: createHash("sha256").update(m[1]).digest("hex"),
      p_origin: origin,
    };
    return {
      ...validEventSession(
        await rpc("arcade_growth_read_session_v1", base),
        origin,
        Date.now(),
      ),
      base,
    };
  },
  isOrganizer: (auth: any) => rpc("canopy_crown_organizer_v1", auth.base),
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
  // No approved deterministic package or isolated executor is configured yet.
  validateRun: createReplayValidator(),
  verifySettlement: async (p: any, s: any, d: string) => ({
    digest: d,
    wallet: p.wallet,
    amountUnits: p.amountUnits,
    paidAt: verifyTransfer(
      await readRecoveryTransaction(client(), d),
      {
        digest: d,
        sender: RECIPIENT,
        recipient: p.wallet,
        amountUnits: p.amountUnits,
        notBefore: Date.parse(s.final?.finalizedAt || s.cancelledAt),
        notAfter: Date.now() + 1,
        now: Date.now(),
      },
      decode,
    ),
  }),
  reconcilePending: async () => {
    throw new CrownError("pending-chain-reconciliation-required", 409);
  },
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
