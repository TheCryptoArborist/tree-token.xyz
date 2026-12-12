import { createHash, randomBytes, randomUUID } from "node:crypto";
import {
  CrownError,
  requireThat,
  initialState,
  transition,
  publicView,
} from "./domain.mjs";
const sha = (value) => createHash("sha256").update(value).digest("hex");
const adminActions = [
  "search-payments", "reconcile-payment",
  "verify-score",
  "review",
  "disqualify",
  "finalize",
  "settle",
  "retry-awards",
  "incident",
  "cancel",
  "review-notice",
];
const fields = {
  "search-payments": ["intentId","expectedVersion"],
  "reconcile-payment": ["intentId", "digest", "reason", "expectedVersion"],
  "verify-score": ["runId", "expectedVersion"],
  intent: [],
  confirm: ["intentId", "digest"],
  start: ["build"],
  evidence: ["runId", "capability", "evidence"],
  review: ["runId", "decision", "reason", "expectedVersion"],
  disqualify: ["wallet", "reason", "expectedVersion"],
  finalize: ["expectedVersion", "reconciled"],
  settle: ["obligationId", "digest", "expectedVersion"],
  "retry-awards": ["expectedVersion"],
  incident: [
    "incidentId",
    "start",
    "end",
    "reason",
    "registration",
    "competition",
    "expectedVersion",
  ],
  cancel: ["reason", "expectedVersion"],
  "review-notice": ["reason", "target", "expectedVersion"],
};
export function createService(deps) {
  return async function handle(req) {
    try {
      const url = new URL(req.url),
        action = url.searchParams.get("action") || "status";
      requireThat(
        action === "status" || Object.hasOwn(fields, action),
        "unknown-action",
        404,
      );
      requireThat(
        req.method === (action === "status" ? "GET" : "POST"),
        "method-not-allowed",
        405,
      );
      const origin = req.headers.get("origin") || url.origin;
      requireThat(
        deps.origins.includes(origin) &&
          req.headers.get("sec-fetch-site") !== "cross-site",
        "origin-not-allowed",
        403,
      );
      let b = {};
      if (action !== "status") {
        requireThat(
          req.headers.get("content-type")?.startsWith("application/json"),
          "json-required",
        );
        const reader = req.body.getReader();
        let size = 0,
          chunks = [];
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          size += value.length;
          requireThat(size <= (action === "evidence" && deps.capabilities.winnerVerification ? 1500000 : 256000), "request-too-large", 413);
          chunks.push(value);
        }
        try {
          b = JSON.parse(Buffer.concat(chunks).toString());
        } catch {
          throw new CrownError("invalid-json");
        }
        requireThat(
          b &&
            typeof b === "object" &&
            !Array.isArray(b) &&
            Object.keys(b).every((k) => fields[action].includes(k)),
          "unsupported-fields",
        );
      }
      // Public view never exposes full payout destinations, pending intents or evidence.
      const state = (await deps.store.read()) || initialState(),
        now = deps.clock();
      let auth = null;
      if (action === "evidence") {
        requireThat(
          typeof b.capability === "string" &&
            /^[a-f0-9]{64}$/.test(b.capability),
          "invalid-capability",
        );
        const ticket = state.runs.find(
          (r) =>
            r.id === b.runId &&
            r.origin === origin &&
            r.capabilityHash === sha(b.capability),
        );
        requireThat(ticket, "run-capability-required", 403);
        // A short-lived Arcade session can expire during play. The per-run secret
        // authorizes evidence for this wallet/run/origin only, never payment or another run.
        auth = { wallet: ticket.wallet, runOnly: true };
      } else if (req.headers.has("authorization"))
        auth = await deps.authenticate(req, origin);
      if (action !== "status") requireThat(auth, "invalid-session", 401);
      const organizer =
        auth && !auth.runOnly ? await deps.isOrganizer(auth, origin) : false;
      if (adminActions.includes(action))
        requireThat(organizer, "organizer-required", 403);
      if (action === "status")
        return json({
          preview: deps.preview === true,
          capabilities: deps.capabilities,
          ...publicView(state, now, auth?.wallet, organizer),
        });
      if (["intent", "confirm"].includes(action))
        requireThat(
          deps.capabilities.payments,
          "paid-registration-closed",
          409,
        );
      if (["start", "evidence", "review"].includes(action))
        requireThat(
          deps.capabilities.scoring,
          "score-validation-not-ready",
          409,
        );
      if (action === "retry-awards")
        requireThat(deps.capabilities.awards, "award-delivery-closed", 409);
      if (action === "verify-score") requireThat(deps.capabilities.winnerVerification && deps.winnerVerifier, "winner-verification-closed", 409);
      const ctx = {
        wallet: auth.wallet,
        now,
        id: randomUUID(),
        organizer,
        origin,
      };
      let capability;
      if (["intent", "confirm", "start"].includes(action))
        ctx.eligible = await deps.eligibility(auth, origin);
      if (action === "confirm") {
        const intent = state.intents.find(
          (i) => i.id === b.intentId && i.wallet === auth.wallet,
        );
        requireThat(intent, "intent-not-found", 404);
        ctx.payment = await deps.verifyPayment(intent, state, b.digest);
      }
      if (action === "search-payments") {
        requireThat(deps.capabilities.reconciliation && deps.searchPayments, "payment-reconciliation-closed", 409);
        requireThat(state.status === "scheduled" && b.expectedVersion === state.version, "version-conflict", 409);
        const intent = state.intents.find(i => i.id === b.intentId);
        requireThat(intent, "intent-not-found", 404);
        requireThat(now >= Date.parse(intent.expiresAt), "checkout-still-open", 409);
        ctx.search = await deps.searchPayments(intent);
        const current = await deps.authenticate(req, origin);
        requireThat(current?.wallet === auth.wallet && await deps.isOrganizer(current, origin), "organizer-required", 403);
      }
      if (action === "reconcile-payment") {
        requireThat(deps.capabilities.reconciliation && deps.verifyReconciliation,
          "payment-reconciliation-closed", 409);
        requireThat(b.expectedVersion === state.version, "version-conflict", 409);
        const intent = state.intents.find(i => i.id === b.intentId);
        requireThat(intent, "intent-not-found", 404);
        ctx.payment = await deps.verifyReconciliation(intent, state, b.digest);
        if (!state.entries.some(e => e.wallet === intent.wallet) &&
            ctx.payment.amountUnits === state.terms.entryFeeUnits &&
            Date.parse(ctx.payment.paidAt) < Math.min(Date.parse(intent.expiresAt), Date.parse(state.registrationEnds)))
          ctx.eligible = await deps.eligibility({wallet:intent.wallet}, origin);
        const currentAuth = await deps.authenticate(req, origin);
        requireThat(currentAuth?.wallet === auth.wallet, "invalid-session", 401);
        requireThat(await deps.isOrganizer(currentAuth, origin), "organizer-required", 403);
      }
      if (action === "start") {
        capability = randomBytes(32).toString("hex");
        ctx.capabilityHash = sha(capability);
        if (deps.replayProfile) ctx.replay = {
          ...deps.replayProfile, seed: randomBytes(4).readUInt32BE(0),
        };
      }
      if (action === "evidence") {
        requireThat(
          typeof b.capability === "string" &&
            /^[a-f0-9]{64}$/.test(b.capability),
          "invalid-capability",
        );
        ctx.capabilityHash = sha(b.capability);
        requireThat(Object.hasOwn(b, "evidence") && b.evidence !== null, "evidence-required");
        ctx.evidenceHash = deps.capabilities.winnerVerification && deps.winnerVerifier ? deps.winnerVerifier.evidenceHash(b.evidence) : sha(JSON.stringify(b.evidence));
        const run = state.runs.find(
          (r) => r.id === b.runId && r.wallet === auth.wallet,
        );
        requireThat(
          run && run.capabilityHash === ctx.capabilityHash,
          "run-capability-required",
          403,
        );
        // Reject conflicting retries and closed/late attempts before expensive replay.
        // Exact retries return the stored result without invoking the executor again.
        if (run.status === "received") {
          requireThat(run.evidenceHash === ctx.evidenceHash, "evidence-conflict", 409);
          ctx.validation = run.validation;
        } else {
          requireThat(run.status === "started" && state.status === "scheduled" &&
            now >= Date.parse(run.startedAt) && now < Date.parse(state.endsAt), "evidence-late", 409);
          if (deps.capabilities.winnerVerification && deps.winnerVerifier) {
            const inspected = deps.winnerVerifier.inspect(run, b.evidence, ctx.evidenceHash);
            requireThat(inspected.valid, inspected.reason || "invalid-evidence");
            ctx.validation = {valid:false, reason:"organizer-verification-pending"};
          } else ctx.validation = await deps.validateRun(
            structuredClone(run), structuredClone(b.evidence), ctx.evidenceHash,
          );
        }
      }
      if (action === "verify-score") {
        requireThat(b.expectedVersion === state.version, "version-conflict", 409);
        requireThat(state.status === "scheduled", "event-locked", 409);
        const run = state.runs.find(r => r.id === b.runId);
        requireThat(run?.status === "received", "evidence-required");
        requireThat(run.review === "pending", "run-already-reviewed", 409);
        const cached = run.winnerCheck;
        if (cached && cached.evidenceHash === run.evidenceHash && cached.version === deps.winnerVerifier.version &&
            cached.packageSha256 === deps.winnerVerifier.profile.packageSha256 && ["matched","rejected"].includes(cached.status))
          return json({runId:run.id, cached:true, view:publicView(state,now,auth.wallet,organizer),preview:deps.preview===true});
        ctx.winnerCheck = await deps.winnerVerifier.verify(structuredClone(run));
        // Replay can outlast the shared session or an organizer grant. Recheck
        // both after the slow work, before persisting its result.
        const currentAuth = await deps.authenticate(req, origin);
        requireThat(currentAuth?.wallet === auth.wallet, "invalid-session", 401);
        requireThat(await deps.isOrganizer(currentAuth, origin), "organizer-required", 403);
      }
      if (action === "settle") {
        const p = state.settlements.find((p) => p.id === b.obligationId);
        requireThat(p, "obligation-not-found");
        ctx.settlement = await deps.verifySettlement(p, state, b.digest);
        // Chain lookup can outlast a session or organizer permission. Recheck
        // before saving the manual payment record, as for score verification.
        const currentAuth = await deps.authenticate(req, origin);
        requireThat(currentAuth?.wallet === auth.wallet, "invalid-session", 401);
        requireThat(await deps.isOrganizer(currentAuth, origin), "organizer-required", 403);
      }

      if (action === "retry-awards")
        ctx.delivered = await deps.deliverAwards(
          state.grants.filter((g) => g.status === "pending"),
        );
      const out = transition(state, action, b, ctx);
      if (out.state !== state)
        await deps.store.commit(
          state,
          out.state,
          out.receipts,
          auth.wallet,
          action,
        );
      // Strip secrets from action results; run capabilities are issued once to this authenticated caller.
      const { run, ...rest } = out.result;
      return json({
        ...rest,
        ...(run ? { runId: run.id } : {}),
        ...(capability ? { capability, ...(run?.replay ? { replay: run.replay } : {}) } : {}),
        view: publicView(out.state, now, auth.wallet, organizer),
        preview: deps.preview === true,
      });
    } catch (e) {
      return json(
        {
          error: e.code || "service-unavailable",
          message:
            e.code === "version-conflict"
              ? "State changed. Refresh and retry; no second payment is needed."
              : e.message || "Unavailable",
        },
        e.status || 503,
      );
    }
  };
}
function json(body, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
