import { HISTORY_ENDPOINT, MAINNET_CHAIN } from "./settlement-history.mjs";
import { RECIPIENT, CrownError, walletOK } from "./domain.mjs";
import { TERMS } from "../arcade-events/core.mjs";

const range = `{ chainIdentifier checkpoint { timestamp sequenceNumber }
  checkpoints(first:1) { nodes { timestamp sequenceNumber } } }`;
const page = `query Payments($sender:SuiAddress!, $end:UInt53!, $cursor:String) {
  chainIdentifier
  transactions(last:10,before:$cursor,filter:{sentAddress:$sender,beforeCheckpoint:$end}) {
    pageInfo { hasPreviousPage startCursor }
    nodes { digest sender { address } effects { timestamp status checkpoint { sequenceNumber }
      balanceChanges(first:20) { pageInfo { hasNextPage }
        nodes { amount coinType { repr } owner { ... on Address { address } } }
      }
    } }
  }
}`;
function check(ok) {
  if (!ok) throw new CrownError("incomplete-payment-history", 409);
}
// Pin every page to the same exclusive upper checkpoint. Only a complete
// search covering the checkout can clear it. Candidates still require memo verification.
export async function searchPayments(intent, {fetchImpl=fetch, signal=AbortSignal.timeout(12000)}={}) {
  async function query(query, variables) {
    const response = await fetchImpl(HISTORY_ENDPOINT, {method:"POST", redirect:"error", signal,
      headers:{"Content-Type":"application/json"}, body:JSON.stringify({query,variables})});
    check(response.ok);
    const body = await response.json();
    check(!body.errors && body.data?.chainIdentifier === MAINNET_CHAIN);
    return body.data;
  }
  const start = Date.parse(intent.createdAt), expiry = Date.parse(intent.expiresAt);
  check(walletOK(intent.wallet) && start < expiry);
  const bounds = await query(range);
  const head = bounds.checkpoint, first = bounds.checkpoints?.nodes?.[0];
  check(first?.sequenceNumber === 0 && Date.parse(first.timestamp) < start &&
    Number.isSafeInteger(head?.sequenceNumber) && head.sequenceNumber > 0 &&
    Date.parse(head.timestamp) > expiry);
  let cursor = null, previous = head.sequenceNumber, previousTime = Date.parse(head.timestamp);
  const digests = [], seen = new Set();
  for (let n=0; n<10; n++) {
    const {transactions:t} = await query(page,{sender:intent.wallet,end:head.sequenceNumber,cursor});
    check(Array.isArray(t?.nodes) && t.nodes.length <= 10 &&
      typeof t.pageInfo?.hasPreviousPage === "boolean");
    for (const tx of [...t.nodes].reverse()) {
      const e=tx?.effects, seq=e?.checkpoint?.sequenceNumber, at=Date.parse(e?.timestamp);
      check(tx?.sender?.address === intent.wallet && Number.isSafeInteger(seq) &&
        seq > 0 && seq < head.sequenceNumber && seq <= previous && at <= previousTime &&
        /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(tx.digest) && !seen.has(tx.digest));
      seen.add(tx.digest);
      previous=seq;
      previousTime=at;
      if (at < start || e.status === "FAILURE") continue;
      const b=e.balanceChanges;
      check(e.status === "SUCCESS" && b?.pageInfo?.hasNextPage === false && Array.isArray(b.nodes));
      let received=0n;
      for (const c of b.nodes) {
        check(typeof c?.coinType?.repr === "string");
        if (c.coinType.repr !== TERMS.coinType) continue;
        check(walletOK(c.owner?.address) && /^-?\d+$/.test(c.amount));
        if (c.owner.address === RECIPIENT) received+=BigInt(c.amount);
      }
      if (received>0n) digests.push(tx.digest);
    }
    if (previousTime < start || !t.pageInfo.hasPreviousPage)
      return {intentId:intent.id,wallet:intent.wallet,through:head.timestamp,
        beforeCheckpoint:head.sequenceNumber,digests,source:"Sui mainnet"};
    check(t.nodes.length && t.pageInfo.startCursor && cursor !== t.pageInfo.startCursor);
    cursor=t.pageInfo.startCursor;
  }
  check(false);
}
