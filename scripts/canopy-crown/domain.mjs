import { economics, TERMS } from "../arcade-events/core.mjs";
export const RECIPIENT =
  "0x6f1020c2fd6c91129f7cb5e0d651295e87f7245f96b7d090715c89b38197e77f";
export const BUILD = {
  revision: "r25",
  source: "c5a4e72829716236a6c3896bb7e41cacaef6ff67",
  engine: "50eed561fed042484a650584432fbb546c616fc32592dc33b89fb888e418c75a",
  entry: "46906d897fc2c1260bedcfc72a6d4e8a2ff82156f5dc49af46c762f06569a1fc",
};
export const REWARDS = {
  contenderFrame: {
    asset: "/assets/profile-studio/canopy-crown-89/contender.png",
    label: "Contender frame",
  },
  contenderBadge: {
    asset: "/crown/contender-badge.svg",
    label: "Contender badge",
  },
  championFrame: {
    asset: "/assets/profile-studio/canopy-crown-89/champion.png",
    label: "Champion frame",
  },
  championBadge: {
    asset: "/crown/champion-badge.svg",
    label: "Champion badge",
  },
};
export class CrownError extends Error {
  constructor(code, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}
export const requireThat = (condition, code, status) => {
  if (!condition) throw new CrownError(code, status);
};
const stamp = (n) => new Date(n).toISOString();
const time = (s) => Date.parse(s);
export const walletOK = (w) => /^0x[0-9a-f]{64}$/.test(w || "");
export function initialState() {
  return {
    id: "canopy-crown-89-2026-12",
    title: "Canopy Crown ’89",
    edition: "December 2026",
    version: 0,
    status: "scheduled",
    rulesVersion: 4,
    terms: TERMS,
    recipient: RECIPIENT,
    build: BUILD,
    registrationOpens: "2026-12-06T18:00:00.000Z",
    registrationEnds: "2026-12-12T06:00:00.000Z",
    startsAt: "2026-12-07T06:00:00.000Z",
    endsAt: "2026-12-14T06:00:00.000Z",
    policyDefaults: {
      noScores: "refund",
      unfilledPlaces: "roll-to-first",
      cancelledCosmetics: "retain",
      withdrawalRefund: "none-while-event-proceeds",
      disqualificationRefund: "none-while-event-proceeds",
      eventWideRefund: "full-entry-fee-including-withdrawn-or-disqualified",
      paymentTiming: "confirmed-on-chain-before-exclusive-deadline",
      excessPaymentRefund: "review-return-of-actual-usdc-received",
      closeout: "resolve-outstanding-payments-with-reliable-evidence",
      approved: true,
    },
    intents: [],
    entries: [],
    runs: [],
    grants: [],
    settlements: [],
    incidents: [],
    final: null,
    reviewNotice: null,
  };
}
export function windows(s, now) {
  return {
    registration:
      now >= time(s.registrationOpens) &&
      now < time(s.registrationEnds) &&
      s.status === "scheduled",
    competition:
      now >= time(s.startsAt) &&
      now < time(s.endsAt) &&
      s.status === "scheduled",
  };
}
export function rankings(s) {
  if (s.final) return s.final.standings;
  const best = new Map();
  for (const r of s.runs) {
    if (
      r.review !== "verified" ||
      s.entries.find((e) => e.wallet === r.wallet)?.disqualified
    )
      continue;
    const prev = best.get(r.wallet);
    if (
      !prev ||
      r.score > prev.score ||
      (r.score === prev.score && r.completedAt < prev.completedAt)
    )
      best.set(r.wallet, r);
  }
  return [...best.values()]
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.completedAt.localeCompare(b.completedAt) ||
        a.wallet.localeCompare(b.wallet),
    )
    .map((r, i) => ({
      rank: i + 1,
      wallet: r.wallet,
      score: r.score,
      completedAt: r.completedAt,
      runId: r.id,
    }));
}
function grant(s, wallet, key, now) {
  const id = `${s.id}:${key}:${wallet}`;
  if (!s.grants.some((g) => g.id === id))
    s.grants.push({
      id,
      eventId: s.id,
      wallet,
      key,
      asset: REWARDS[key].asset,
      label: `${s.title} — ${REWARDS[key].label} — ${s.edition}`,
      earnedAt: stamp(now),
      status: "pending",
      attempts: 0,
    });
}
function obligation(s, wallet, kind, amount) {
  if (BigInt(amount) <= 0n) return;
  const id = `${s.id}:${kind}:${wallet}`;
  if (!s.settlements.some((p) => p.id === id))
    s.settlements.push({
      id,
      wallet,
      kind,
      amountUnits: String(amount),
      status: "unpaid",
      digest: null,
    });
}
function hasUnresolvedPayments(s) {
  return s.intents.some(i => i.status === "pending" ||
    i.search?.digests.some(d => !s.entries.some(e => e.digest === d) &&
      !s.paymentReviews?.some(r => r.digest === d)) ||
    (i.status === "extra-payment" && !(s.paymentReviews || []).some(r =>
      r.intentId === i.id && r.digest === i.digest && r.outcome === "refund")));
}
function refund(s) {
  for (const e of s.entries)
    obligation(s, e.wallet, "refund", TERMS.entryFeeUnits);
}
function unionDuration(intervals) {
  const sorted = intervals
    .filter((x) => x[1] > x[0])
    .sort((a, b) => a[0] - b[0]);
  let total = 0,
    end = -Infinity;
  for (const [a, b] of sorted) {
    total += Math.max(0, b - Math.max(a, end));
    end = Math.max(end, b);
  }
  return total;
}
export function outageExtension(incidents, start, end, field) {
  const intervals = incidents
    .filter((i) => i[field])
    .map((i) => [
      Math.max(time(start), time(i.start)),
      Math.min(time(end), time(i.end)),
    ]);
  return Math.ceil(unionDuration(intervals) / 3600000) * 3600000;
}
// This function is server-only. ctx facts must come from trusted adapters, never request JSON.
export function transition(input, action, b, ctx) {
  const s = structuredClone(input),
    { wallet, now, id, organizer = false } = ctx;
  requireThat(walletOK(wallet) && Number.isFinite(now), "invalid-session", 401);
  const admin = [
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
  if (admin.includes(action)) requireThat(organizer, "organizer-required", 403);
  if (admin.includes(action))
    requireThat(b.expectedVersion === s.version, "version-conflict", 409);
  const ownEntry = () => s.entries.find((e) => e.wallet === wallet);
  let result = {};
  const receipts = [];
  if (action === "intent") {
    requireThat(windows(s, now).registration, "registration-closed", 409);
    requireThat(ctx.eligible === true, "nftree-required", 403);
    if (ownEntry())
      return { state: input, result: { entry: ownEntry() }, receipts };
    let intent = s.intents.find(
      (i) =>
        i.wallet === wallet &&
        i.status === "pending" &&
        time(i.expiresAt) > now,
    );
    if (!intent) {
      intent = {
        id,
        eventId: s.id,
        wallet,
        createdAt: stamp(now),
        expiresAt: stamp(Math.min(now + 15 * 60000, time(s.registrationEnds))),
        status: "pending",
      };
      intent.memo = `TREE:CANOPY-CROWN:v3:${s.id}:${id}`;
      s.intents.push(intent);
    }
    result = { intent };
  } else if (action === "confirm") {
    const i = s.intents.find((i) => i.id === b.intentId && i.wallet === wallet);
    requireThat(i, "intent-not-found", 404);
    if (i.status === "confirmed" && i.digest === b.digest)
      return { state: input, result: { entry: ownEntry() }, receipts };
    requireThat(s.status === "scheduled", "event-closed", 409);
    requireThat(ctx.eligible === true, "nftree-required", 403);
    const p = ctx.payment;
    requireThat(
      p?.digest === b.digest &&
        p.intentId === i.id &&
        p.wallet === wallet &&
        p.eventId === s.id,
      "payment-not-verified",
    );
    const paid = time(p.paidAt);
    requireThat(
      Number.isFinite(paid) &&
        paid >= time(i.createdAt) &&
        paid < time(i.expiresAt) &&
        paid >= time(s.registrationOpens) &&
        paid < time(s.registrationEnds) &&
        paid <= now,
      "payment-outside-window",
    );
    requireThat(
      !s.intents.some((x) => x.digest === b.digest) &&
        !(s.paymentReviews || []).some(r => r.digest === b.digest),
      "payment-used",
      409,
    );
    if (ownEntry()) {
      requireThat(i.status === "pending", "organizer-review-required", 409);
      i.status = "extra-payment";
      i.digest = b.digest;
      i.paidAt = p.paidAt;
      receipts.push({ digest: b.digest, kind: "extra-payment" });
      result = {
        reconciliation:
          "Extra transfer recorded for organizer review; no second entry.",
      };
    } else {
      i.status = "confirmed";
      i.digest = b.digest;
      i.paidAt = p.paidAt;
      const entry = {
        wallet,
        intentId: i.id,
        digest: b.digest,
        paidAt: p.paidAt,
        confirmedAt: stamp(now),
        disqualified: false,
      };
      s.entries.push(entry);
      grant(s, wallet, "contenderFrame", now);
      grant(s, wallet, "contenderBadge", now);
      receipts.push({ digest: b.digest, kind: "entry" });
      result = { entry };
    }
  } else if (action === "search-payments") {
    const i = s.intents.find(i => i.id === b.intentId);
    const proof = ctx.search;
    requireThat(s.status === "scheduled" && i && proof?.intentId === i.id &&
      proof.wallet === i.wallet && now >= time(i.expiresAt) &&
      time(proof.through) > time(i.expiresAt) &&
      Number.isSafeInteger(proof.beforeCheckpoint) && proof.beforeCheckpoint > 0 &&
      Array.isArray(proof.digests) && (!i.search || (proof.beforeCheckpoint >= i.search.beforeCheckpoint &&
        i.search.digests.every(d => proof.digests.includes(d)))), "incomplete-payment-history", 409);
    i.search = {...proof, checkedBy:wallet, checkedAt:stamp(now)};
    if (["pending","no-payment"].includes(i.status))
      i.status = proof.digests.some(d => !s.entries.some(e => e.digest === d) &&
        !s.paymentReviews?.some(r => r.digest === d)) ? "pending" : "no-payment";
    result = {search:i.search};
  } else if (action === "reconcile-payment") {
    requireThat(s.status === "scheduled", "event-locked", 409);
    requireThat(typeof b.reason === "string" && b.reason.trim().length >= 5,
      "review-reason-required");
    const i = s.intents.find(i => i.id === b.intentId);
    requireThat(i, "intent-not-found", 404);
    const p = ctx.payment;
    requireThat(p?.digest === b.digest && p.intentId === i.id &&
      p.eventId === s.id && p.wallet === i.wallet &&
      /^[1-9]\d*$/.test(p.amountUnits || "") && /^[1-9]\d*$/.test(p.checkpoint || "") &&
      time(p.paidAt) >= Math.max(time(i.createdAt), time(s.registrationOpens)) &&
      time(p.paidAt) <= now, "payment-not-verified");
    s.paymentReviews ||= [];
    const prior = s.paymentReviews.find(r => r.digest === b.digest);
    if (prior) {
      requireThat(prior.intentId === i.id, "payment-used", 409);
      return {state: input, result: {paymentReview: prior}, receipts};
    }
    const recordedExtra = i.status === "extra-payment" && i.digest === b.digest;
    requireThat(!s.intents.some(x => x.digest === b.digest && ! (x.id === i.id && recordedExtra)) &&
      !s.settlements.some(x => x.digest === b.digest), "payment-used", 409);
    const timely = time(p.paidAt) < Math.min(time(i.expiresAt), time(s.registrationEnds));
    const existing = s.entries.find(e => e.wallet === i.wallet);
    const acceptsEntry = !recordedExtra && timely && p.amountUnits === TERMS.entryFeeUnits && !existing;
    if (acceptsEntry) requireThat(ctx.eligible === true, "nftree-required", 403);
    const outcome = acceptsEntry ? "entry" : "refund";
    if (acceptsEntry) {
      s.entries.push({wallet:i.wallet, intentId:i.id, digest:p.digest, paidAt:p.paidAt,
        confirmedAt:stamp(now), disqualified:false});
      grant(s, i.wallet, "contenderFrame", now);
      grant(s, i.wallet, "contenderBadge", now);
    } else {
      // One obligation per incoming transfer, independent of event-wide entry refunds.
      s.settlements.push({id:`${s.id}:payment-refund:${p.digest}`, wallet:i.wallet,
        kind:"refund", amountUnits:p.amountUnits, status:"unpaid", digest:null,
        sourceDigest:p.digest, createdAt:stamp(now)});
    }
    if (["pending","no-payment"].includes(i.status) || acceptsEntry) Object.assign(i, {
      status: acceptsEntry ? "confirmed" : "extra-payment", digest:p.digest, paidAt:p.paidAt,
    });
    const review = {...p, outcome, reason:b.reason.trim(), reviewedAt:stamp(now), reviewedBy:wallet};
    s.paymentReviews.push(review);
    if (!recordedExtra) receipts.push({digest:p.digest, kind:acceptsEntry ? "entry" : "extra-payment"});
    result = {paymentReview:review};
  } else if (action === "start") {
    requireThat(windows(s, now).competition, "competition-closed", 409);
    requireThat(ownEntry() && !ownEntry().disqualified, "entry-required", 403);
    requireThat(ctx.eligible === true, "nftree-required", 403);
    requireThat(b.build === s.build.engine, "build-mismatch");
    const run = {
      id,
      eventId: s.id,
      wallet,
      origin: ctx.origin,
      build: s.build.engine,
      rulesVersion: s.rulesVersion,
      startedAt: stamp(now),
      startingLives: 3,
      continues: 0,
      status: "started",
      capabilityHash: ctx.capabilityHash,
      ...(ctx.replay ? { replay: { ...ctx.replay } } : {}),
      review: "pending",
    };
    requireThat(
      typeof run.capabilityHash === "string" &&
        /^[a-f0-9]{64}$/.test(run.capabilityHash),
      "invalid-run-capability",
    );
    if (run.replay) requireThat(
      ["canopy-input-replay-v1", "canopy-ordered-input-candidate-1"].includes(run.replay.protocol) &&
      /^[a-f0-9]{64}$/.test(run.replay.packageSha256 || "") &&
      /^[a-f0-9]{64}$/.test(run.replay.engineSha256 || "") &&
      Number.isSafeInteger(run.replay.seed) && run.replay.seed >= 0 && run.replay.seed <= 0xffffffff,
      "invalid-replay-ticket",
    );
    s.runs.push(run);
    result = { run };
  } else if (action === "evidence") {
    const r = s.runs.find((r) => r.id === b.runId && r.wallet === wallet);
    requireThat(r, "run-not-found", 404);
    requireThat(
      ctx.capabilityHash === r.capabilityHash,
      "run-capability-required",
      403,
    );
    if (r.status === "received") {
      requireThat(
        r.evidenceHash === ctx.evidenceHash,
        "evidence-conflict",
        409,
      );
      return { state: input, result: { run: r }, receipts };
    }
    requireThat(
      s.status === "scheduled" &&
        now < time(s.endsAt) &&
        now >= time(r.startedAt),
      "evidence-late",
      409,
    );
    requireThat(
      typeof ctx.evidenceHash === "string" && ctx.evidenceHash.length === 64,
      "invalid-evidence",
    );
    // Receipt time is the authoritative completion ordering; review time never changes it.
    Object.assign(r, {
      status: "received",
      completedAt: stamp(now),
      evidenceHash: ctx.evidenceHash,
      evidence: b.evidence,
      validation: ctx.validation || {
        valid: false,
        reason: "trusted-validator-unavailable",
      },
    });
    result = { run: r };
  } else if (action === "verify-score") {
    requireThat(s.status === "scheduled", "event-locked", 409);
    const r = s.runs.find(r => r.id === b.runId);
    requireThat(r?.status === "received" && r.review === "pending", "pending-run-required", 409);
    const v = ctx.winnerCheck;
    requireThat(v && ["matched","rejected","pending"].includes(v.status) && v.reviewOnly === true &&
      v.evidenceHash === r.evidenceHash && v.packageSha256 === r.replay?.packageSha256 && typeof v.version === "string", "invalid-winner-check");
    requireThat(v.status !== "matched" || (Number.isSafeInteger(v.computedScore) && v.computedScore >= 0 &&
      ["game-over","campaign-complete"].includes(v.terminal) && Number.isSafeInteger(v.terminalTick) && v.terminalTick > 0), "invalid-winner-result");
    r.winnerCheck = {...v, checkedAt:stamp(now), checkedBy:wallet};
    result = {run:r};
  } else if (action === "review") {
    requireThat(s.status === "scheduled", "event-locked", 409);
    const r = s.runs.find((r) => r.id === b.runId);
    requireThat(r?.status === "received", "evidence-required");
    requireThat(
      typeof b.reason === "string" && b.reason.trim().length >= 5,
      "review-reason-required",
    );
    requireThat(
      ["verified", "rejected"].includes(b.decision),
      "invalid-decision",
    );
    if (b.decision === "verified") {
      const v = r.validation;
      requireThat(
        v?.valid === true &&
          v.eventId === s.id &&
          v.runId === r.id &&
          v.wallet === r.wallet &&
          v.build === r.build &&
          v.evidenceHash === r.evidenceHash &&
          v.startingLives === 3 &&
          v.continues === 0 &&
          v.debug === false &&
          ["game-over", "campaign-complete"].includes(v.terminal) &&
          Number.isSafeInteger(v.score) &&
          v.score >= 0,
        "authentic-evidence-required",
      );
      if (r.replay) requireThat(
        v.method === r.replay.protocol && v.packageSha256 === r.replay.packageSha256 &&
        v.engineSha256 === r.replay.engineSha256 && v.seed === r.replay.seed &&
        Number.isSafeInteger(v.ticks) && v.ticks > 0 && v.fixture !== true,
        "authoritative-replay-required",
      );
      r.score = v.score;
    }
    r.review = b.decision;
    r.reviewReason = b.reason.trim();
    r.reviewedAt = stamp(now);
    r.reviewedBy = wallet;
    result = { run: r };
  } else if (action === "disqualify") {
    requireThat(
      s.status === "scheduled" &&
        typeof b.reason === "string" &&
        b.reason.trim().length >= 5,
      "disqualification-reason-required",
    );
    const e = s.entries.find((e) => e.wallet === b.wallet);
    requireThat(e, "entry-not-found");
    e.disqualified = true;
    e.reason = b.reason;
  } else if (action === "finalize") {
    requireThat(
      s.status === "scheduled" &&
        now >= time(s.endsAt) &&
        now >= time(s.registrationEnds),
      "event-not-closed",
      409,
    );
    requireThat(
      b.reconciled === true &&
        !s.runs.some((r) => r.status === "received" && r.review === "pending"),
      "review-incomplete",
      409,
    );
    requireThat(
      !hasUnresolvedPayments(s),
      "payments-unreconciled",
      409,
    );
    const rows = rankings(s),
      money = economics(s.entries.length);
    s.final = {
      standings: rows,
      economics: money,
      finalizedAt: stamp(now),
      finalizedBy: wallet,
      rulesVersion: s.rulesVersion,
      policyDefaults: structuredClone(s.policyDefaults),
    };
    if (!rows.length) refund(s);
    else {
      const amounts = [
        money.firstPrizeUnits,
        money.secondPrizeUnits,
        money.thirdPrizeUnits,
      ].map(BigInt);
      for (let i = 1; i < 3; i++)
        if (!rows[i]) {
          amounts[0] += amounts[i];
          amounts[i] = 0n;
        }
      rows
        .slice(0, 3)
        .forEach((r, i) => obligation(s, r.wallet, "prize", amounts[i]));
      grant(s, rows[0].wallet, "championFrame", now);
      grant(s, rows[0].wallet, "championBadge", now);
    }
    s.status = "finalized";
    result = { final: s.final };
  } else if (action === "settle") {
    const p = s.settlements.find((p) => p.id === b.obligationId);
    requireThat(p, "obligation-not-found");
    if (p.status === "paid" && p.digest === b.digest)
      return { state: input, result: { settlement: p }, receipts };
    requireThat(p.status === "unpaid", "already-settled", 409);
    requireThat(
      ctx.settlement?.digest === b.digest &&
        ctx.settlement?.wallet === p.wallet &&
        ctx.settlement?.amountUnits === p.amountUnits &&
        time(ctx.settlement.paidAt) >=
          time(
            p.createdAt || (p.kind === "prize"
              ? s.final.finalizedAt
              : s.cancelledAt || s.final.finalizedAt),
          ),
      "settlement-not-verified",
    );
    requireThat(
      !s.settlements.some((x) => x.digest === b.digest),
      "payment-used",
      409,
    );
    Object.assign(p, {
      status: "paid",
      digest: b.digest,
      paidAt: ctx.settlement.paidAt,
      recordedBy: wallet,
    });
    receipts.push({ digest: b.digest, kind: p.kind });
    result = { settlement: p };
  } else if (action === "retry-awards") {
    for (const g of s.grants) {
      if (g.status === "granted") continue;
      g.attempts++;
      if (ctx.delivered?.includes(g.id)) {
        g.status = "granted";
        g.deliveredAt = stamp(now);
      }
    }
  } else if (action === "incident") {
    requireThat(s.status === "scheduled", "event-locked", 409);
    requireThat(
      typeof b.reason === "string" &&
        b.reason.trim().length >= 5 &&
        time(b.start) < time(b.end) &&
        time(b.end) <= now &&
        (b.registration === true || b.competition === true),
      "invalid-incident",
    );
    requireThat(
      !s.incidents.some((i) => i.id === b.incidentId),
      "incident-exists",
      409,
    );
    s.incidents.push({
      id: b.incidentId,
      start: b.start,
      end: b.end,
      reason: b.reason,
      registration: b.registration === true,
      competition: b.competition === true,
    });
    const base = initialState();
    s.registrationEnds = stamp(
      time(base.registrationEnds) +
        outageExtension(
          s.incidents,
          base.registrationOpens,
          base.registrationEnds,
          "registration",
        ),
    );
    s.endsAt = stamp(
      time(base.endsAt) +
        outageExtension(s.incidents, base.startsAt, base.endsAt, "competition"),
    );
    result = {
      announcement: `${s.title}: ${b.reason}. Registration ends ${s.registrationEnds}; competition ends ${s.endsAt}.`,
    };
  } else if (action === "cancel") {
    requireThat(
      s.status === "scheduled" &&
        typeof b.reason === "string" &&
        b.reason.trim().length >= 5,
      "cancellation-reason-required",
    );
    // Do not lock out reconciliation of an entry transfer or omit its refund.
    // A caller's list of resolved IDs is insufficient: persist reconciliation first.
    requireThat(
      !hasUnresolvedPayments(s),
      "payments-unreconciled",
      409,
    );
    s.status = "cancelled";
    s.cancelledAt = stamp(now);
    s.reviewNotice = b.reason;
    refund(s);
  } else if (action === "review-notice") {
    requireThat(
      typeof b.reason === "string" &&
        b.reason.trim().length >= 5 &&
        Number.isFinite(time(b.target)),
      "review-notice-required",
    );
    s.reviewNotice = { reason: b.reason, target: b.target };
  } else throw new CrownError("unknown-action", 404);
  s.version++;
  return { state: s, result, receipts };
}
export function publicView(s, now, wallet = null, admin = false) {
  const rows = rankings(s);
  const alias = (w) => "Pilot " + w.slice(-6);
  return {
    id: s.id,
    title: s.title,
    edition: s.edition,
    version: s.version,
    status: s.status,
    terms: s.terms,
    recipient: s.recipient,
    build: s.build,
    registrationOpens: s.registrationOpens,
    registrationEnds: s.registrationEnds,
    startsAt: s.startsAt,
    endsAt: s.endsAt,
    windows: windows(s, now),
    serverNow: stamp(now),
    economics: s.final?.economics || economics(s.entries.length),
    projected: !s.final,
    standings: rows.map(({ wallet: w, ...r }) => ({
      ...r,
      alias: alias(w),
      ...(w === wallet ? { you: true } : {}),
      ...(admin ? { wallet: w } : {}),
    })),
    reviewNotice: s.reviewNotice,
    incidents: s.incidents,
    policyDefaults: s.policyDefaults,
    me: wallet
      ? {
          wallet,
          entry: s.entries.find((e) => e.wallet === wallet) || null,
          rewards: s.grants.filter((g) => g.wallet === wallet),
          runs: s.runs
            .filter((r) => r.wallet === wallet)
            .map(({ capabilityHash, evidence, ...r }) => r),
          pendingIntents: s.intents.filter(
            (i) => i.wallet === wallet && i.status === "pending",
          ),
        }
      : null,
    ...(admin
      ? {
          organizer: {
            paymentsPending: hasUnresolvedPayments(s),
            entries: s.entries,
            intents: s.intents,
            runs: s.runs.map(({ capabilityHash, evidence, ...r }) => r),
            grants: s.grants,
            settlements: s.settlements,
            paymentReviews: s.paymentReviews || [],
          },
        }
      : {}),
  };
}
