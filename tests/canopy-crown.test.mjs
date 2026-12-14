import { test } from "node:test";
import assert from "node:assert/strict";
import {
  initialState,
  transition,
  rankings,
  publicView,
  windows,
  outageExtension,
  BUILD,
} from "../scripts/canopy-crown/domain.mjs";
import { economics, TERMS } from "../scripts/arcade-events/core.mjs";
import { verifyEntry } from "../scripts/canopy-crown/payments.mjs";
const alice = "0x" + "a".repeat(64),
  bob = "0x" + "b".repeat(64),
  admin = "0x" + "c".repeat(64),
  hash = "f".repeat(64),
  now = Date.parse("2026-12-07T18:00:00Z");
function harness() {
  let s = initialState(),
    n = 0;
  return {
    get s() {
      return s;
    },
    act(action, b = {}, ctx = {}) {
      const result = transition(s, action, b, {
        wallet: alice,
        now: now + n++,
        id: "id-" + n,
        eligible: true,
        capabilityHash: hash,
        ...ctx,
      });
      s = result.state;
      return result;
    },
  };
}
function enter(h, wallet = alice) {
  const i = h.act("intent", {}, { wallet }).result.intent;
  h.act(
    "confirm",
    { intentId: i.id, digest: "d".repeat(32) + i.id },
    {
      wallet,
      payment: {
        intentId: i.id,
        digest: "d".repeat(32) + i.id,
        wallet,
        eventId: h.s.id,
        paidAt: i.createdAt,
      },
    },
  );
  return i;
}
function submit(h, score = 12000, wallet = alice, terminal = "game-over") {
  const r = h.act("start", { build: BUILD.engine }, { wallet }).result.run;
  h.act(
    "evidence",
    { runId: r.id, evidence: { fixture: 1 } },
    {
      wallet,
      evidenceHash: hash,
      validation: {
        valid: true,
        eventId: h.s.id,
        runId: r.id,
        wallet,
        build: BUILD.engine,
        evidenceHash: hash,
        startingLives: 3,
        continues: 0,
        debug: false,
        terminal,
        score,
      },
    },
  );
  h.act(
    "review",
    {
      runId: r.id,
      decision: "verified",
      reason: "Reviewed fixture",
      expectedVersion: h.s.version,
    },
    { wallet: admin, organizer: true },
  );
  return r;
}
test("approved economics at all tier edges sum exactly, reserve is not counted twice", () => {
  for (const [n, pool, first, second, third] of [
    [0, 0, 0, 0, 0],
    [1, 25, 25, 0, 0],
    [5, 25, 25, 0, 0],
    [6, 25, 25, 0, 0],
    [7, 28, 28, 0, 0],
    [24, 96, 96, 0, 0],
    [25, 100, 75, 25, 0],
    [49, 196, 147, 49, 0],
    [50, 200, 120, 50, 30],
    [100, 400, 240, 100, 60],
  ]) {
    const e = economics(n);
    assert.deepEqual(
      [
        e.prizePoolUnits,
        e.firstPrizeUnits,
        e.secondPrizeUnits,
        e.thirdPrizeUnits,
      ].map((x) => Number(x) / 1e6),
      [pool, first, second, third],
    );
    assert.equal(
      BigInt(e.firstPrizeUnits) +
        BigInt(e.secondPrizeUnits) +
        BigInt(e.thirdPrizeUnits),
      BigInt(e.prizePoolUnits),
    );
    assert.equal(
      BigInt(e.organizerNetBeforeCostsUnits),
      BigInt(e.revenueUnits) - BigInt(e.prizePoolUnits),
    );
  }
});
test("independent inclusive starts/exclusive ends preserve the last registration minute", () => {
  const s = initialState();
  assert.equal(Date.parse(s.endsAt) - Date.parse(s.startsAt), 168 * 3600000);
  assert(windows(s, Date.parse(s.registrationOpens)).registration);
  assert(windows(s, Date.parse(s.startsAt)).registration);
  assert(windows(s, Date.parse(s.startsAt)).competition);
  assert(windows(s, Date.parse(s.registrationEnds) - 1).registration);
  assert(!windows(s, Date.parse(s.registrationEnds)).registration);
  assert(windows(s, Date.parse(s.registrationEnds)).competition);
  assert(!windows(s, Date.parse(s.endsAt)).competition);
});
test("confirmed entry is idempotent; returning wallet restores two distinct Contender rewards", () => {
  const h = harness(),
    i = enter(h),
    before = h.s;
  assert.equal(
    h.act("confirm", { intentId: i.id, digest: "d".repeat(32) + i.id }).state,
    before,
  );
  assert.equal(h.s.entries.length, 1);
  assert.equal(h.s.grants.length, 2);
  assert.equal(publicView(h.s, now, alice).me.rewards.length, 2);
  assert.equal(publicView(h.s, now, bob).me.rewards.length, 0);
  assert.throws(
    () => h.act("intent", {}, { eligible: false }),
    /nftree-required/,
  );
});
test("pre-cutoff receipt can reconcile after cutoff; late transaction cannot", () => {
  const h = harness();
  const start = Date.parse(h.s.registrationEnds) - 1000;
  const i = h.act("intent", {}, { now: start }).result.intent;
  const payment = {
    wallet: alice,
    intentId: i.id,
    eventId: h.s.id,
    digest: "x".repeat(40),
    paidAt: new Date(start + 500).toISOString(),
  };
  h.act(
    "confirm",
    { intentId: i.id, digest: payment.digest },
    { now: start + 5000, payment },
  );
  assert.equal(h.s.entries.length, 1);
  const h2 = harness(),
    i2 = h2.act("intent", {}, { now: start }).result.intent;
  assert.throws(
    () =>
      h2.act(
        "confirm",
        { intentId: i2.id, digest: payment.digest },
        {
          now: start + 5000,
          payment: {
            ...payment,
            intentId: i2.id,
            paidAt: h2.s.registrationEnds,
          },
        },
      ),
    /outside-window/,
  );
});
test("fresh game-over and campaign accepted, best and earliest tie retained, arbitrary high scores not clamped", () => {
  const h = harness();
  enter(h);
  enter(h, bob);
  submit(h, 12000);
  const first = rankings(h.s)[0];
  submit(h, 5000);
  submit(h, 12000);
  assert.deepEqual(rankings(h.s)[0], first);
  submit(h, 12000, bob, "campaign-complete");
  assert.equal(rankings(h.s)[0].wallet, alice);
  submit(h, 2000000);
  assert.equal(rankings(h.s)[0].score, 2000000);
});
test("reject wrong build, holder loss, fabricated/continued/debug/cross-event proof and late evidence", () => {
  const h = harness();
  enter(h);
  assert.throws(() => h.act("start", { build: "r19" }), /build-mismatch/);
  assert.throws(
    () => h.act("start", { build: BUILD.engine }, { eligible: false }),
    /nftree-required/,
  );
  const r = h.act("start", { build: BUILD.engine }).result.run;
  assert.throws(
    () =>
      h.act(
        "evidence",
        { runId: r.id, evidence: {} },
        { now: Date.parse(h.s.endsAt), evidenceHash: hash },
      ),
    /evidence-late/,
  );
  assert.throws(
    () =>
      h.act(
        "evidence",
        { runId: r.id, evidence: {} },
        { capabilityHash: "e".repeat(64), evidenceHash: hash },
      ),
    /capability/,
  );
  h.act(
    "evidence",
    { runId: r.id, evidence: { trust: "server-reviewed", score: 99999 } },
    { evidenceHash: hash },
  );
  assert.throws(
    () =>
      h.act(
        "review",
        {
          runId: r.id,
          decision: "verified",
          reason: "A high score",
          expectedVersion: h.s.version,
        },
        { organizer: true },
      ),
    /authentic-evidence-required/,
  );
  for (const patch of [
    { continues: 1 },
    { debug: true },
    { eventId: "other-event" },
    { wallet: bob },
    { terminal: "quit" },
    { startingLives: 4 },
  ]) {
    const s = structuredClone(h.s);
    s.runs[0].validation = {
      valid: true,
      eventId: s.id,
      runId: r.id,
      wallet: alice,
      build: BUILD.engine,
      evidenceHash: hash,
      startingLives: 3,
      continues: 0,
      debug: false,
      terminal: "game-over",
      score: 100,
      ...patch,
    };
    assert.throws(
      () =>
        transition(
          s,
          "review",
          {
            runId: r.id,
            decision: "verified",
            reason: "Review evidence",
            expectedVersion: s.version,
          },
          { wallet: admin, now, organizer: true },
        ),
      /authentic/,
    );
  }
});
test("final snapshots survive lifecycle change; four rewards; settlement must have verified transaction", () => {
  const h = harness();
  enter(h);
  submit(h);
  const end = Date.parse(h.s.endsAt) + 1;
  h.act(
    "finalize",
    { expectedVersion: h.s.version, reconciled: true },
    { wallet: admin, organizer: true, now: end, pendingResolved: [] },
  );
  assert.equal(h.s.status, "finalized");
  assert.equal(h.s.final.rulesVersion, 4);
  assert.equal(h.s.final.policyDefaults.approved, true);
  const approvedPolicy = structuredClone(h.s.final.policyDefaults);
  h.s.policyDefaults.approved = false;
  h.s.policyDefaults.withdrawalRefund = "changed-after-finalization";
  assert.deepEqual(h.s.final.policyDefaults, approvedPolicy);

  assert.equal(rankings(h.s).length, 1);
  assert.equal(h.s.grants.length, 4);
  assert.equal(h.s.settlements[0].amountUnits, "25000000");
  assert.throws(
    () =>
      h.act(
        "finalize",
        { expectedVersion: h.s.version, reconciled: true },
        { organizer: true, now: end },
      ),
    /event-not-closed/,
  );
  const p = h.s.settlements[0];
  assert.throws(
    () =>
      h.act(
        "settle",
        {
          expectedVersion: h.s.version,
          obligationId: p.id,
          digest: "q".repeat(40),
        },
        { organizer: true, now: end },
      ),
    /settlement-not-verified/,
  );
  h.act(
    "settle",
    {
      expectedVersion: h.s.version,
      obligationId: p.id,
      digest: "q".repeat(40),
    },
    {
      organizer: true,
      now: end,
      settlement: {
        wallet: alice,
        amountUnits: p.amountUnits,
        digest: "q".repeat(40),
        paidAt: new Date(end).toISOString(),
      },
    },
  );
  assert.equal(h.s.settlements[0].status, "paid");
  h.act(
    "retry-awards",
    { expectedVersion: h.s.version },
    { organizer: true, now: end, delivered: h.s.grants.map((g) => g.id) },
  );
  const attempts = h.s.grants.map((g) => g.attempts);
  h.act(
    "retry-awards",
    { expectedVersion: h.s.version },
    { organizer: true, now: end, delivered: [] },
  );
  assert.deepEqual(
    h.s.grants.map((g) => g.attempts),
    attempts,
  );
  assert.equal(rankings(h.s)[0].score, 12000);
});
test("no scores refunds, cancellation retains Contender, unauthorized admin and stale version rejected", () => {
  const h = harness();
  enter(h);
  assert.throws(
    () =>
      h.act("cancel", { expectedVersion: h.s.version, reason: "An outage" }),
    /organizer-required/,
  );
  assert.throws(
    () =>
      h.act(
        "cancel",
        { expectedVersion: 0, reason: "An outage" },
        { organizer: true },
      ),
    /version-conflict/,
  );
  h.act(
    "cancel",
    { expectedVersion: h.s.version, reason: "Confirmed outage" },
    { organizer: true },
  );
  assert.equal(h.s.settlements[0].amountUnits, "5000000");
  assert.equal(h.s.grants.length, 2);
  const h2 = harness();
  enter(h2);
  h2.act(
    "finalize",
    { expectedVersion: h2.s.version, reconciled: true },
    { organizer: true, now: Date.parse(h2.s.endsAt), pendingResolved: [] },
  );
  assert.equal(h2.s.settlements[0].kind, "refund");
  assert.equal(h2.s.grants.length, 2);
});
test("overlapping outages union then round once; public view hides private destinations", () => {
  const a = "2026-12-07T00:00Z",
    b = "2026-12-08T00:00Z";
  assert.equal(
    outageExtension(
      [
        {
          start: "2026-12-07T12:00Z",
          end: "2026-12-07T13:20Z",
          competition: true,
        },
        {
          start: "2026-12-07T13:00Z",
          end: "2026-12-07T14:10Z",
          competition: true,
        },
      ],
      a,
      b,
      "competition",
    ),
    3 * 3600000,
  );
  const h = harness();
  enter(h);
  submit(h);
  const v = publicView(h.s, now);
  assert(!JSON.stringify(v).includes(alice));
  assert.equal(v.organizer, undefined);
});
function tx(i, s) {
  return {
    $kind: "Transaction",
    Transaction: {
      digest: "D".repeat(40),
      checkpoint: "12",
      timestampMs: Date.parse(i.createdAt),
      status: { success: true },
      transaction: {
        sender: i.wallet,
        inputs: [{ Pure: { bytes: i.memo } }],
        commands: [
          {
            MoveCall: {
              package: "0x1",
              module: "string",
              function: "utf8",
              typeArguments: [],
              arguments: [{ Input: 0 }],
            },
          },
        ],
      },
      balanceChanges: [
        { coinType: TERMS.coinType, address: i.wallet, amount: "-5000000" },
        { coinType: TERMS.coinType, address: s.recipient, amount: "5000000" },
      ],
    },
  };
}
test("chain receipt adapter enforces actual effects, sender, asset, recipient, amount and memo", () => {
  const h = harness(),
    i = h.act("intent").result.intent,
    t = tx(i, h.s);
  assert.equal(
    verifyEntry(t, i, h.s, t.Transaction.digest, now, (x) => x).wallet,
    alice,
  );
  for (const mutate of [
    (x) => (x.Transaction.transaction.sender = bob),
    (x) => (x.Transaction.status.success = false),
    (x) => (x.Transaction.balanceChanges[1].coinType = "wUSDC"),
    (x) => (x.Transaction.balanceChanges[1].address = bob),
    (x) => (x.Transaction.balanceChanges[1].amount = "4999999"),
    (x) => (x.Transaction.transaction.inputs[0].Pure.bytes = "another-event"),
    (x) => (x.Transaction.checkpoint = null),
  ]) {
    const c = structuredClone(t);
    mutate(c);
    assert.throws(() =>
      verifyEntry(c, i, h.s, t.Transaction.digest, now, (x) => x),
    );
  }
});


test("approved unfilled third-place share rolls to first without refunding other entrants", () => {
  const h = harness();
  enter(h, alice);
  enter(h, bob);
  for (let n = 1; n <= 48; n++) {
    enter(h, "0x" + n.toString(16).padStart(64, "0"));
  }
  submit(h, 20000, alice);
  submit(h, 10000, bob);
  h.act(
    "finalize",
    { expectedVersion: h.s.version, reconciled: true },
    { wallet: admin, organizer: true, now: Date.parse(h.s.endsAt), pendingResolved: [] },
  );
  assert.deepEqual(
    h.s.settlements.map(({ wallet, kind, amountUnits }) => ({ wallet, kind, amountUnits })),
    [
      { wallet: alice, kind: "prize", amountUnits: "150000000" },
      { wallet: bob, kind: "prize", amountUnits: "50000000" },
    ],
  );
  assert.equal(h.s.final.policyDefaults.eventWideRefund,
    "full-entry-fee-including-withdrawn-or-disqualified");
});
