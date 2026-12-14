import '/crown/holiday.mjs';
import {mountWalletSignIn} from '/crown/wallet-signin.mjs';
import {createArcadeSessionClient} from "/crown/arcade-session.mjs";
import { mountGameReview } from "/crown/game-bridge.mjs";
import { renderPrizeMeter } from "/scripts/canopy-crown/prize-meter.mjs";
import { mountCrownCabinet } from "/crown/cabinet.mjs";
import { drawCrownProfile } from "/scripts/arcade-events/profile-cosmetics.mjs";
const $ = (id) => document.getElementById(id);
const walletMode=document.querySelector('meta[name="crown-auth"]')?.content==='arcade';
let sessionClient, walletUiReady=false;
if(walletMode){
 const bridge=await import('/assets/arcade/arcade-growth-wallet.js');
 let storage,legacyStorage;try{storage=localStorage;legacyStorage=sessionStorage;}catch{}
 sessionClient=createArcadeSessionClient({bridge,storage,legacyStorage,endpoint:document.querySelector('meta[name="crown-api"]')?.content||'/api/canopy-crown'});
 document.querySelector('label[for="identity"]').hidden=true;$('identity').hidden=true;
 const link=$('crown-signin');link.disabled=false;
 mountWalletSignIn({button:link,bridge,sessionClient,storage,legacyStorage,onSignedIn:()=>restoreWallet()});
 bridge.subscribeWalletState(()=>{sessionClient.invalidate();if(walletUiReady)void restoreWallet();});
 window.addEventListener('storage',event=>{
  if(event.key==='tree-arcade:daily-growth:session:v1'&&event.newValue===null)try{legacyStorage?.removeItem(event.key);}catch{}
  sessionClient.invalidate();if(walletUiReady)void restoreWallet();
 });
 // Wallet extensions may register after this module loads. Preserve an existing
 // connected account and retry restoration only when a provider becomes available.
 let restoring=false;
 async function restoreSavedProvider(){
  if(restoring||bridge.getWalletState()?.connected)return;
  restoring=true;
  try{for(const source of [storage,legacyStorage]){
   let saved;try{saved=JSON.parse(source?.getItem('tree-arcade:daily-growth:session:v1')||'null');}catch{continue;}
   if(saved?.version!==1||!/^0x[0-9a-f]{64}$/i.test(saved.wallet||'')||!(Date.parse(saved.expiresAt)>Date.now()))continue;
   const wallets=bridge.getAvailableWallets?.()||[];
   const matching=wallets.filter(w=>w.name===saved.walletName);
   const id=saved.walletId||(matching.length===1?matching[0].id:null);
   if(id&&wallets.some(w=>w.id===id)){await bridge.restoreWallet({id,address:saved.wallet});break;}
  }}catch{}finally{restoring=false;}
 }
 bridge.subscribeWallets?.(()=>void restoreSavedProvider());
 await restoreSavedProvider();
}
const cabinet = mountCrownCabinet($("reward-cabinet"));
let view,
  epoch = 0,
  intent = null,
  run = null,
  identity = "alice";
const gameReview = mountGameReview({
  frame: $("actual-game"), button: $("play-actual"), status: $("actual-game-status"),
  getEpoch: () => epoch,
  start: () => mutate("start", {build: view.build.engine}),
  submit: body => mutate("evidence", body),
});
const money = (s) =>
  (Number(s) / 1e6).toLocaleString("en-US", { maximumFractionDigits: 6 });
const date = (s) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Chicago",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(new Date(s));
const el = (tag, text, cls) => {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (cls) n.className = cls;
  return n;
};
function notice(text) {
  $("message").textContent = text;
}
async function api(action, b) {
  if(sessionClient)return sessionClient.request(action,b);
  const current = epoch;
  const r = await fetch("/api/canopy-crown?action=" + action, {
    method: b ? "POST" : "GET",
    headers: {
      Authorization: "Bearer fixture-" + identity,
      ...(b ? { "Content-Type": "application/json" } : {}),
    },
    ...(b ? { body: JSON.stringify(b) } : {}),
  });
  const data = await r.json();
  if (current !== epoch) return null;
  if (!r.ok) throw Error(data.message || data.error);
  return data;
}
function organizerAccessMessage(message,{signIn=false,retry=false}={}){
 if(!walletMode)return;
 $('organizer-score-test')?.setAttribute('hidden','');
 $('admin').hidden=true;$('admin-lock').hidden=true;
 $('organizer-access-status').hidden=false;$('organizer-access-status').textContent=message;
 $('organizer-signin').hidden=!signIn;$('organizer-recheck').hidden=!retry;
}
async function refresh() {
  let d;
  try{d=await api("status");}catch(error){
   organizerAccessMessage('Organizer access could not be checked. '+error.message,{signIn:!sessionClient?.session()||/sign-in expired/i.test(error.message),retry:true});
   throw error;
  }
  if (d) {
    view = d;
    render();
    if(view.review?.readOnly){
     $('phase').textContent='Read-only review · tournament not open';
     $('entry-status').textContent=view.review.sessionVerified?'Arcade sign-in verified. Registration is closed.':'Sign-in has not been verified. Registration is closed.';
     $('registration-end').textContent='To be confirmed';$('competition-end').textContent='To be confirmed';
     $('standings-state').textContent='Review only';
     const verified=view.review.organizerVerified===true;
     $('admin-lock').hidden=true;$('organizer-access-status').hidden=false;
     $('organizer-signin').hidden=verified||view.review.sessionVerified;
     $('organizer-recheck').hidden=verified;$('organizer-score-test').hidden=!verified;
     $('organizer-access-status').textContent=verified
      ? view.review.recordsConnected
       ? view.review.recordsInitialized
        ? `Organizer access verified. Tournament records loaded · version ${view.review.recordsVersion}. Read-only review; all actions remain disabled.`
        : 'Organizer access verified. Tournament database connected. No tournament records have been saved yet. All actions remain disabled.'
       : 'Organizer access verified. This panel is read-only; tournament records are not connected yet.'
      : view.review.sessionVerified
       ? `Signed in as ${view.me?.wallet||'your wallet'}. This account does not have organizer access. Use the wallet menu to switch to the approved management account.`
       : 'Wallet sign-in is required, or your previous session has expired. A connected wallet alone does not grant organizer access. Sign in here to check your permissions.';
     for(const control of $('admin').querySelectorAll('button,input,select,textarea'))control.disabled=true;
    }
  }
}
async function mutate(action, b) {
  const d = await api(action, b);
  if (d) {
    view = {...d.view, capabilities: view?.capabilities};
    render();
  }
  return d;
}
const click = (id, fn) =>
  $(id).addEventListener("click", async () => {
    const current = epoch;
    $(id).disabled = true;
    try {
      await fn();
    } catch (e) {
      if (current === epoch) notice(e.message);
    } finally {
      if (current === epoch) {
        $(id).disabled = false;
        if (view) render();
      }
    }
  });
function paymentReview(admin) {
  const list = $("payment-list"), feedback = $("payment-feedback");
  list.replaceChildren();
  const enabled = !!view.capabilities?.reconciliation;
  $("payment-review").hidden = !enabled;
  if (!enabled) return;
  const version = view.version, locked = view.status !== "scheduled";
  $("cancel").disabled = locked || admin.paymentsPending;
  list.append(el("p", admin.paymentsPending
    ? "Payments need review before finalization or cancellation."
    : "No outstanding payments in the current records."));
  for (const i of admin.intents) {
    const box = el("div", undefined, "record");
    box.append(el("strong", i.status === "no-payment" ? "No payment found" : i.status),
      el("p", i.wallet, "wallet"), el("p", "Checkout opened " + date(i.createdAt) + " · expires " + date(i.expiresAt)));
    if (i.search) box.append(el("p", i.search.source + " · checked through " + date(i.search.through) +
      " · before checkpoint " + i.search.beforeCheckpoint));
    const search = el("button","Search payment history");
    const open = Date.parse(view.serverNow) < Date.parse(i.expiresAt);
    search.disabled = locked || open;
    box.append(search);
    if (open) box.append(el("p","Search becomes available after checkout expires."));
    const digest = el("input"), reason = el("input"), verify = el("button","Verify and save receipt");
    for (const [input,label] of [[digest,"Transaction ID"],[reason,"Review reason (at least 5 characters)"]]) {
      input.placeholder = label;
      input.setAttribute("aria-label",label);
      input.disabled = locked;
    }
    for (const d of i.search?.digests || []) {
      if (admin.entries.some(e => e.digest === d) || admin.paymentReviews?.some(r => r.digest === d)) continue;
      const use = el("button","Use this transaction","secondary");
      use.onclick = () => {digest.value = d; reason.focus();};
      box.append(el("p",d,"wallet"),use);
    }
    if (i.status === "extra-payment") digest.value = i.digest;
    verify.disabled = locked;
    const error = el("p");
    error.setAttribute("role","alert");
    async function save(action, fields) {
      search.disabled = verify.disabled = true;
      error.textContent = "Checking payment…";
      try {
        const response = await mutate(action,{intentId:i.id,expectedVersion:version,...fields});
        if (response) feedback.textContent = response.search
          ? "History check saved. " + response.search.digests.length + " possible transfers found."
          : response.paymentReview.outcome === "entry" ? "Entry verified and saved." : "Manual refund recorded as unpaid. No funds sent.";
      } catch (e) {
        error.textContent = "Check failed. Refresh before retrying. Do not pay again. " + e.message;
        search.disabled = open;
        verify.disabled = false;
      }
    }
    search.onclick = () => save("search-payments",{});
    verify.onclick = () => {
      if (!digest.value.trim() || reason.value.trim().length < 5) {
        error.textContent = "Enter a transaction ID and a review reason of at least five characters.";
        return;
      }
      save("reconcile-payment",{digest:digest.value.trim(),reason:reason.value.trim()});
    };
    if (!locked) box.append(digest,reason,verify,error);
    for (const r of admin.paymentReviews?.filter(r=>r.intentId===i.id) || [])
      box.append(el("p",r.outcome + " · " + money(r.amountUnits) + " USDC · " + r.reason),el("p",r.digest,"wallet"));
    list.append(box);
  }
}
function renderPrizeSummary(view) {
  const e = view.economics;
  renderPrizeMeter($("prize-meter"), view);
  $("pool").replaceChildren(
    document.createTextNode(money(e.prizePoolUnits || "25000000") + " "),
    el("small", "USDC"),
  );
  if (e.entries === 0 && view.projected)
    $("pool").firstChild.textContent = "25 ";
  $("entries").textContent = e.entries;
  $("places").textContent = e.paidPlaces || (view.projected ? 1 : 0);
  $("pool-label").textContent = view.projected
    ? "PROJECTED POOL · MINIMUM GUARANTEE"
    : "FINAL FUNDED POOL";
}
function render() {
  cabinet.update(view);
  renderPrizeSummary(view);
  const me = view.me || {wallet:"Not signed in",entry:null,runs:[],rewards:[]},
    admin = view.organizer,
    e = view.economics;
  $("phase").textContent =
    view.status === "finalized"
      ? "Finalized"
      : view.status === "cancelled"
        ? "Cancelled"
        : view.windows.competition
          ? "Competition live"
          : view.windows.registration
            ? "Registration open"
            : "Outside event window";
  $("wallet").textContent = me.wallet;
  $("recipient").textContent = "Recipient: " + view.recipient;
  $("coin").textContent = "Coin: " + view.terms.coinType;
  $("registration-end").textContent = date(view.registrationEnds);
  $("competition-end").textContent = date(view.endsAt);
  $("register").hidden = walletMode || !!me.entry;
  $("register").disabled = !view.windows.registration || (walletMode&&!view.capabilities?.payments);
  $("pay").hidden = !intent || !!me.entry;
  $("reconcile").hidden = !intent || !!me.entry;
  $("entry-status").textContent = me.entry
    ? "Registered · one entry confirmed. Reconnecting this identity restores your record."
    : view.windows.registration
      ? "Check eligibility before approving a simulated payment."
      : "Registration is closed at the current fixture time.";
  $("play-panel").hidden = !me.entry;
  $("start").disabled = !view.windows.competition;
  $("play-actual").disabled = !view.windows.competition || (walletMode&&!view.capabilities?.scoring);
  $("finish").disabled = !run || !view.windows.competition;
  $("my-runs").replaceChildren(
    ...me.runs.map((r) =>
      el(
        "p",
        `${r.review === "verified" ? r.score?.toLocaleString() + " points" : r.status} · ${r.review}${r.validation?.reason ? " · " + r.validation.reason : ""}`,
        "muted",
      ),
    ),
  );
  $("standings-state").textContent =
    view.status === "finalized"
      ? "Final"
      : view.windows.competition
        ? "Provisional"
        : "Results review";
  const board = $("leaderboard");
  board.replaceChildren();
  if (!view.standings.length)
    board.append(
      el(
        "p",
        "No verified runs yet. Your first fresh attempt could lead the canopy.",
        "empty",
      ),
    );
  else {
    const table = el("table"),
      head = el("tr");
    ["Place", "Pilot", "Best score", "Completion (CST)"].forEach((x) =>
      head.append(el("th", x)),
    );
    table.append(head);
    for (const r of view.standings) {
      const row = el("tr");
      [
        r.rank,
        r.alias + (r.you ? " · you" : ""),
        r.score.toLocaleString(),
        date(r.completedAt),
      ].forEach((x) => row.append(el("td", x)));
      table.append(row);
    }
    board.append(table);
  }
  $("earned").replaceChildren(
    ...me.rewards.map((g) =>
      el(
        "p",
        g.label +
          " · " +
          (g.status === "granted"
            ? "Available in preview cabinet"
            : "Delivery pending; entitlement saved"),
        "record earned",
      ),
    ),
  );
  $("admin").hidden = !admin;
  $("admin-lock").hidden = !!admin;
  if (!admin) {
    for (const id of ["payment-list", "payment-feedback", "reviews", "settlements", "admin-records", "accounting"])
      $(id).replaceChildren();
    return;
  }
  paymentReview(admin);
  const adminEconomics=admin.economics||e;
  $("accounting").textContent =
    `${adminEconomics.entries} paid entries · ${money(adminEconomics.revenueUnits)} USDC fees · ${money(adminEconomics.prizePoolUnits)} pool · ${money(adminEconomics.guaranteeTopUpUnits)} reserve contribution · ${money(adminEconomics.organizerNetBeforeCostsUnits)} organizer net before costs`;
  $("reviews").replaceChildren();
  for (const r of admin.runs.filter((r) => r.status === "received")) {
    const box = el("div", undefined, "record");
    box.append(
      el("p", r.wallet, "wallet"),
      el(
        "p",
        `${r.validation?.score ?? "Unverified"} points · ${r.review} · ${r.validation?.valid ? "server fixture validated" : r.validation?.reason === "organizer-verification-pending" ? "awaiting organizer verification and approval" : "evidence rejected by validator"}`,
      ),
    );
    if (view.capabilities?.winnerVerification) {
      const check = r.winnerCheck;
      const label = check?.status === "matched" ? `Score matched: ${check.computedScore.toLocaleString()} points. Approval is separate.` :
        check?.status === "rejected" ? `Score check did not match (${check.reason}).` :
        check?.status === "pending" ? "Verification unavailable. Retry; this run remains pending." : "Score has not been checked yet.";
      box.append(el("p", label));
      const verify = el("button", check?.status === "pending" ? "Retry score check" : "Verify score");
      verify.disabled = view.status !== "scheduled" || r.review !== "pending" || ["matched","rejected"].includes(check?.status);
      verify.onclick = async () => {
        verify.disabled = true;verify.textContent = "Checking score…";
        try { await mutate("verify-score", {runId:r.id,expectedVersion:view.version});notice("Score check saved. Approval and payouts are separate."); }
        catch (error) {notice(error.message);verify.disabled=false;verify.textContent="Retry score check";}
      };
      box.append(verify);
    }
    const reason = el("input");
    reason.placeholder = "Review reason";
    reason.value = "Reviewed controlled fixture evidence";
    reason.setAttribute("aria-label", "Review reason");
    box.append(reason);
    for (const decision of ["verified", "rejected"]) {
      const btn = el(
        "button",
        decision === "verified" ? "Approve run" : "Reject run",
      );
      btn.disabled =
        view.status !== "scheduled" ||
        (decision === "verified" && !r.validation?.valid);
      btn.onclick = async () => {
        try {
          await mutate("review", {
            runId: r.id,
            decision,
            reason: reason.value,
            expectedVersion: view.version,
          });
          notice("Review decision saved.");
        } catch (e) {
          notice(e.message);
        }
      };
      box.append(btn);
    }
    $("reviews").append(box);
  }
  $("finalize").disabled = admin.paymentsPending ||
    view.status !== "scheduled" ||
    view.windows.competition ||
    Date.parse(view.serverNow) < Date.parse(view.endsAt);
  $("settlements").replaceChildren();
  if (!admin.settlements.length)
    $("settlements").append(
      el(
        "p",
        "Payout obligations appear after finalization; refunds appear after cancellation.",
        "empty",
      ),
    );
  for (const p of admin.settlements) {
    const box = el("div", undefined, "record");
    box.append(
      el("p", `${p.kind} · ${money(p.amountUnits)} USDC · ${p.status}`),
      el("p", p.wallet, "wallet"),
    );
    if (p.digest) box.append(el("p", p.digest, "wallet"));
    else {
      const btn = el("button", "Verify simulated manual transfer");
      btn.onclick = async () => {
        try {
          const { digest } = await (
            await fetch("/fixture/digest?id=" + encodeURIComponent(p.id))
          ).json();
          await mutate("settle", {
            obligationId: p.id,
            digest,
            expectedVersion: view.version,
          });
          notice(
            "Manual settlement fixture verified and recorded. No funds moved.",
          );
        } catch (e) {
          notice(e.message);
        }
      };
      box.append(btn);
    }
    $("settlements").append(box);
  }
  $("admin-records").textContent = JSON.stringify(
    {
      entries: admin.entries,
      intents: admin.intents,
      grants: admin.grants,
      incidents: view.incidents,
    },
    null,
    2,
  );
}
async function restoreWallet() {
  $("payment-list").replaceChildren();
  $("payment-feedback").textContent = "";
  epoch++;
  $("admin").hidden=true;$("organizer-access-status").hidden=true;$("play-panel").hidden=true;$("wallet").textContent="Checking wallet session…";
  organizerAccessMessage('Checking wallet session and organizer access…');
  cabinet.clear();
  gameReview.clear();
  identity = $("identity").value;
  intent = null;
  run = null;
  notice("Restoring this wallet’s server records…");
  try {await refresh();} catch(error){notice(error.message);return;}
  notice(walletMode?"Arcade session checked.":"Identity restored.");
}
$("identity").onchange=restoreWallet;
click("register", async () => {
  const d = await mutate("intent", {});
  if (d) {
    intent = d.intent;
    notice(
      "NFTree fixture verified. Review the amount, then approve the simulated payment.",
    );
    render();
  }
});
async function pay() {
  if (!intent) return;
  const current = epoch;
  const { digest } = await (
    await fetch("/fixture/digest?id=" + intent.id)
  ).json();
  if (current !== epoch) return;
  await mutate("confirm", { intentId: intent.id, digest });
  intent = null;
  notice(
    "Entry confirmed once. Contender frame and badge entitlements are saved.",
  );
}
click("pay", pay);
click("reconcile", pay);
click("start", async () => {
  const d = await mutate("start", { build: view.build.engine });
  if (d) {
    run = { id: d.runId, capability: d.capability };
    notice("Fresh fixture run ticket issued: three lives, zero continues.");
  }
});
click("finish", async () => {
  await mutate("evidence", {
    runId: run.id,
    capability: run.capability,
    evidence: { fixture: $("outcome").value },
  });
  run = null;
  notice("Evidence recorded on the server. Organizer review is pending.");
});
click("refresh", refresh);
click("finalize", async () => {
  await mutate("finalize", { expectedVersion: view.version, reconciled: true });
  notice(
    "Final standings preserved. Manual obligations and Champion rewards created.",
  );
});
click("awards", async () => {
  await mutate("retry-awards", { expectedVersion: view.version });
  notice(
    "Pending grants delivered to the preview cabinet. Retry is idempotent.",
  );
});
click("incident", async () => {
  const d = await mutate("incident", {
    expectedVersion: view.version,
    incidentId: crypto.randomUUID(),
    start: new Date($("incident-start").value + "Z").toISOString(),
    end: new Date($("incident-end").value + "Z").toISOString(),
    registration: true,
    competition: true,
    reason: $("reason").value,
  });
  if (d) notice(d.announcement);
});
click("cancel", async () => {
  await mutate("cancel", {
    expectedVersion: view.version,
    reason: $("reason").value,
  });
  notice(
    "Event cancelled; full entry-fee refund obligations recorded. Contender rewards retained.",
  );
});
for (const b of document.querySelectorAll("[data-clock]"))
  b.onclick = async () => {
    await fetch("/fixture/clock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phase: b.dataset.clock }),
    });
    await refresh();
    notice("Fixture clock changed.");
  };
let photo = null,
  frame = new Image();
frame.onload = draw;
function loadFrame() {
  frame.src =
    "/assets/profile-studio/canopy-crown-89/" + $("frame").value + ".png";
}
loadFrame();
$("photo").onchange = async () => {
  const file = $("photo").files[0];
  if (!file) return;
  photo = await createImageBitmap(file);
  draw();
};
$("frame").onchange = loadFrame;
["zoom", "photo-x", "photo-y"].forEach((id) => ($(id).oninput = draw));
function draw() {
  if (frame.complete && frame.naturalWidth)
    drawCrownProfile($("portrait"), {
      overlay: frame,
      photo,
      zoom: Number($("zoom").value),
      offsetX: Number($("photo-x").value),
      offsetY: Number($("photo-y").value),
    });
}
$("export").onclick = () => {
  const a = document.createElement("a");
  a.download = "canopy-crown-" + $("frame").value + ".png";
  a.href = $("portrait").toDataURL("image/png");
  a.click();
};
if(walletMode){
 const controls=document.createElement('div');
 for(const [id,label] of [['organizer-signin','Sign in'],['organizer-recheck','Check access again']]){
  const button=document.createElement('button');button.id=id;button.type='button';button.textContent=label;button.hidden=true;controls.append(button);
 }
 const testLink=document.createElement('a');testLink.id='organizer-score-test';testLink.href='/canopy-score-test/';testLink.className='crown-signin';testLink.textContent='Open test run →';testLink.hidden=true;controls.append(testLink);
 $('organizer-access-status').after(controls);
 $('organizer-signin').onclick=()=>$('crown-signin').click();
 $('organizer-recheck').onclick=async()=>{const button=$('organizer-recheck');button.disabled=true;try{await refresh();}catch{}finally{button.disabled=false;}};
 organizerAccessMessage('Checking wallet session and organizer access…');
}
walletUiReady=true;
if(sessionClient){
 let previous=sessionClient.session()?.token;
 setInterval(()=>{const current=sessionClient.session()?.token;if(current!==previous){previous=current;sessionClient.invalidate();void restoreWallet();}},1000);
}
if(walletMode){
 for(const id of ['register','pay','reconcile','start','finish','outcome'])$(id).hidden=true;
 for(const element of document.querySelectorAll('[data-clock]'))element.hidden=true;
 $('admin-lock').textContent='Sign in with an authorized organizer wallet to review records.';
}
try {await refresh();} catch(error) {notice("Tournament status is unavailable. Please retry; entries and payments remain closed.");$("status-retry").hidden=false;}
$("status-retry").onclick=async()=>{ $("status-retry").disabled=true;try{await refresh();$("status-retry").hidden=true;notice("Tournament status checked. Entries and payments remain closed.");}catch{notice("Tournament status is still unavailable. Please try again shortly.");}finally{$("status-retry").disabled=false;} };
if(view)notice(
  view?.review?.canonicalLoginRequired?"Hosted preview ready. Real wallet sign-in can be tested after this review is placed on the official website.":walletMode?"Wallet review ready. Sign in here with your wallet. Payments and official scores remain disabled.":"Review preview ready. Start with Alice or Birch; switch to Organizer to review results.",
);

// Refresh only the entry display so open forms and equipment choices stay intact.
let meterRefreshPending = false;
setInterval(async () => {
  if (document.hidden || meterRefreshPending) return;
  meterRefreshPending = true;
  try {
    const latest = await api("status");
    if (latest) renderPrizeSummary(latest);
  } catch {
    $("prize-meter").querySelector(".meter-next").textContent = "Entry count refresh unavailable. Showing the last verified count.";
  } finally { meterRefreshPending = false; }
}, 30000);
