// Local-only fixture harness. Never packaged in Netlify and never transfers funds.
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { PGlite } from "../../vendor/arcade-events/node_modules/@electric-sql/pglite/dist/index.js";
import { createService } from "./service.mjs";
import { CrownStore } from "./store.mjs";
import { CrownError, initialState } from "./domain.mjs";
import { verifyReconciliation } from "./reconciliation.mjs";
import { verifyEntry, verifyTransfer } from "./payments.mjs";
import { TERMS } from "../arcade-events/core.mjs";
const root = path.resolve(import.meta.dirname, "../.."),
  port = Number(process.env.CROWN_PORT || 3000),
  origin = `http://127.0.0.1:${port}`;
const origins = [origin, `http://localhost:${port}`];
if (process.env.CROWN_PUBLIC_ORIGIN) {
  const publicOrigin = new URL(process.env.CROWN_PUBLIC_ORIGIN);
  if (publicOrigin.protocol !== "https:") throw Error("Preview origin must use HTTPS");
  origins.push(publicOrigin.origin);
}
const wallets = {
  alice: "0x" + "a".repeat(64),
  birch: "0x" + "b".repeat(64),
  organizer: "0x" + "c".repeat(64),
  ineligible: "0x" + "d".repeat(64),
};
const db = new PGlite(
  process.env.CROWN_DATABASE || "/tmp/canopy-crown-preview-db",
);
await db.waitReady;
if (
  !(await db.query("select 1 from pg_namespace where nspname='private'")).rows
    .length
) {
  await db.exec(
    "create role anon;create role authenticated;create role service_role bypassrls;",
  );
  for (const f of [
    "tests/fixtures/arcade-monthly/growth.sql",
    "supabase/migrations/20261111172957_arcade_event_foundation.sql",
    "supabase/migrations/20261111222359_arcade_event_usdc_terms.sql",
    "docs/canopy-crown/schema-candidate.sql",
  ])
    await db.exec(await fs.readFile(path.join(root, f), "utf8"));
  await db.query(
    "insert into private.arcade_event_organizers(wallet) values($1)",
    [wallets.organizer],
  );
}
const rpc = async (name, a) => {
  if (name === "canopy_crown_read_v1")
    return (await db.query("select public.canopy_crown_read_v1() as v")).rows[0]
      .v;
  try {
    return (
      await db.query(
        "select public.canopy_crown_commit_v1($1,$2,$3,$4,$5) as v",
        [
          a.p_expected_version,
          JSON.stringify(a.p_state),
          JSON.stringify(a.p_receipts),
          a.p_actor,
          a.p_action,
        ],
      )
    ).rows[0].v;
  } catch (e) {
    throw new CrownError(
      e.message.includes("version-conflict")
        ? "version-conflict"
        : e.code === "23505"
          ? "payment-used"
          : e.message,
      409,
    );
  }
};
const store = new CrownStore(rpc);
let now = Date.parse("2026-12-07T18:00:00Z");
const digest = (s) => createHash("sha256").update(s).digest("hex");
function fixtureTx({ digest: d, sender, recipient, amount, memo, at }) {
  return {
    $kind: "Transaction",
    Transaction: {
      digest: d,
      status: { success: true },
      checkpoint: "123456",
      timestampMs: at,
      transaction: {
        sender,
        inputs: [{ Pure: { bytes: memo } }],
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
        { coinType: TERMS.coinType, address: sender, amount: "-" + amount },
        { coinType: TERMS.coinType, address: recipient, amount },
      ],
    },
  };
}
const recordedGame = process.env.CROWN_RECORDED_GAME === "1";
let winnerVerifier = null;
if (process.env.CROWN_WINNER_REVIEW === "1" || recordedGame) {
  const [{createWinnerVerifier},{replayWorkerProfile},{ENVELOPE_PROTOCOL},{seedWinnerReview}] = await Promise.all([
    import("./winner-verification.mjs"),import("./replay-worker-package.mjs"),import("./replay-envelope.mjs"),import("./seed-winner-review.mjs")]);
  const profile = {protocol:ENVELOPE_PROTOCOL,packageSha256:replayWorkerProfile().packageSha256,engineSha256:initialState().build.engine};
  winnerVerifier = createWinnerVerifier(profile);
  await seedWinnerReview({store,profile,wallet:wallets.alice,origin,now});
}
const service = createService({
  origins,
  clock: () => now,
  preview: true,
  capabilities: { reconciliation: !winnerVerifier, payments: !winnerVerifier, scoring: recordedGame || !winnerVerifier, awards: !winnerVerifier, winnerVerification: !!winnerVerifier },
  winnerVerifier,
  replayProfile: recordedGame ? winnerVerifier.profile : undefined,
  store,
  authenticate: async (req) => {
    const name = req.headers
      .get("authorization")
      ?.replace("Bearer fixture-", "");
    if (!wallets[name]) throw new CrownError("invalid-session", 401);
    return { wallet: wallets[name] };
  },
  isOrganizer: async (a) => a.wallet === wallets.organizer,
  eligibility: async (a) => a.wallet !== wallets.ineligible,
  verifyPayment: async (i, s, d) => {
    if (d !== digest(i.id)) throw new CrownError("fixture-digest-required");
    return verifyEntry(
      fixtureTx({
        digest: d,
        sender: i.wallet,
        recipient: s.recipient,
        amount: TERMS.entryFeeUnits,
        memo: i.memo,
        at: Date.parse(i.createdAt) + 1000,
      }),
      i,
      s,
      d,
      now + 1000,
      (x) => x,
    );
  },
  validateRun: async (run, evidence, evidenceHash) => {
    // Only enumerated server fixture outcomes, never an arbitrary browser score.
    const scores = {
      "game-over": 12500,
      "campaign-complete": 32000,
      "lower-run": 5000,
    };
    const score = scores[evidence?.fixture];
    return Number.isInteger(score)
      ? {
          valid: true,
          fixture: true,
          score,
          eventId: run.eventId,
          runId: run.id,
          wallet: run.wallet,
          build: run.build,
          evidenceHash,
          startingLives: 3,
          continues: 0,
          debug: false,
          terminal:
            evidence.fixture === "campaign-complete"
              ? "campaign-complete"
              : "game-over",
        }
      : { valid: false, reason: "fabricated-or-continued-fixture" };
  },
  verifySettlement: async (p, s, d) => {
    if (d !== digest(p.id)) throw new CrownError("fixture-digest-required");
    return {
      digest: d,
      wallet: p.wallet,
      amountUnits: p.amountUnits,
      paidAt: verifyTransfer(
        fixtureTx({
          digest: d,
          sender: s.recipient,
          recipient: p.wallet,
          amount: p.amountUnits,
          at: now,
        }),
        {
          digest: d,
          sender: s.recipient,
          recipient: p.wallet,
          amountUnits: p.amountUnits,
          notBefore: Date.parse(p.createdAt || s.final?.finalizedAt || s.cancelledAt),
          notAfter: now + 1,
          now,
        },
        (x) => x,
      ),
    };
  },
  searchPayments: async i => ({
    intentId:i.id, wallet:i.wallet, through:new Date(now).toISOString(),
    beforeCheckpoint:123457, source:"Simulation",
    digests:i.wallet === wallets.alice ? [digest(i.id)] : [],
  }),
  verifyReconciliation: async (i,s,d) => {
    if (d !== digest(i.id)) throw new CrownError("fixture-digest-required");
    return verifyReconciliation(fixtureTx({digest:d,sender:i.wallet,recipient:s.recipient,
      amount:TERMS.entryFeeUnits,memo:i.memo,at:Date.parse(i.createdAt)}),i,s,d,now,x=>x);
  },
  deliverAwards: async (grants) => grants.map((g) => g.id),
});
const mime = {
  ".html": "text/html",
  ".mjs": "text/javascript",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
};
http
  .createServer(async (req, res) => {
    try {
      const url = new URL(req.url, origin);
      let bytes = Buffer.alloc(0);
      for await (const chunk of req) {
        bytes = Buffer.concat([bytes, chunk]);
        if (bytes.length > (recordedGame ? 1500000 : 256000)) throw new CrownError("too-large", 413);
      }
      if (req.method === "POST" && !origins.includes(req.headers.origin))
        throw new CrownError("origin-not-allowed", 403);
      if (url.pathname === "/fixture/clock" && req.method === "POST") {
        const b = JSON.parse(bytes);
        if (!["live", "closed", "registration"].includes(b.phase))
          throw Error("invalid phase");
        now = Date.parse(
          {
            live: "2026-12-07T18:00:00Z",
            closed: "2026-12-14T07:00:00Z",
            registration: "2026-12-06T19:00:00Z",
          }[b.phase],
        );
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end("{}");
        return;
      }
      if (url.pathname === "/fixture/digest") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({ digest: digest(url.searchParams.get("id") || "") }),
        );
        return;
      }
      if (url.pathname === "/api/canopy-crown") {
        now += 1500;
        const response = await service(
          new Request(url, {
            method: req.method,
            headers: req.headers,
            ...(req.method !== "GET" ? { body: bytes } : {}),
          }),
        );
        res.writeHead(response.status, Object.fromEntries(response.headers));
        res.end(Buffer.from(await response.arrayBuffer()));
        return;
      }
      if (req.method !== "GET") throw new CrownError("method-not-allowed", 405);
      const route = url.pathname === "/" ? "/crown/index.html" : url.pathname;
      let file;
      if (route.startsWith("/crown/"))
        file = path.join(
          root,
          "production/canopy-crown-preview",
          route.slice(7),
        );
      else if (
        route.startsWith("/play/treeforce89/assets/") ||
        route.startsWith("/assets/arborwing-r23/") ||
        route === "/scripts/treeforce-season-r18.mjs"
      ) file = path.join(root, recordedGame ? "release/canopy-crown-recorded" : "release/canopy-crown-playable", route);
      else if (
        route.startsWith("/scripts/canopy-crown/") ||
        route.startsWith("/scripts/arcade-events/") ||
        route.startsWith("/assets/profile-studio/canopy-crown-89/")
      )
        file = path.join(root, route);
      else throw new CrownError("not-found", 404);
      if (!file.startsWith(root + "/")) throw new CrownError("not-found", 404);
      const data = await fs.readFile(file);
      res.writeHead(200, {
        "Content-Type": mime[path.extname(file)] || "application/octet-stream",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      });
      res.end(data);
    } catch (e) {
      res.writeHead(e.status || 500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: e.code || e.message }));
    }
  })
  .listen(port, "0.0.0.0", () =>
    console.log(
      `Fixture preview: ${origin} (Postgres persisted; no real funds)`,
    ),
  );
