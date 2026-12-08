import {
  V2_PACKAGE,
  V2_LP_TYPE,
  VICTORY_TYPE,
  SUI_TYPE,
  TREE_TYPE,
} from './earn-transactions-core.js';
import { SUIDEX_V3_POOL, SUIDEX_V3_PACKAGE } from './v3-transaction-core.js';
import { VICTORY_REINVEST_TAG } from './victory-reinvest-tag.js';

export const DAYS_30 = 30 * 86400000;
const claimType = V2_PACKAGE + '::farm::RewardClaimed';
const swapType =
  V2_PACKAGE + '::pair::Swap<' + SUI_TYPE + ',' + VICTORY_TYPE + '>';
const mintType =
  V2_PACKAGE + '::pair::LPMint<' + SUI_TYPE + ',' + TREE_TYPE + '>';
const addType = SUIDEX_V3_PACKAGE + '::liquidity::AddLiquidityEvent';
const norm = (type) =>
  type
    .replace(/\s+/g, '')
    .replace(
      /(?:0x)?([0-9a-f]{1,64})(?=::)/gi,
      (_, hex) => '0x' + BigInt('0x' + hex).toString(16)
    );
const raw = (value) => {
  if (typeof value !== 'string' || !/^\d+$/.test(value))
    throw Error('Invalid on-chain amount');
  return BigInt(value);
};

export function claimedAmount(json) {
  if (typeof json?.pool_type !== 'string')
    throw Error('Missing farm pool type');
  return norm(json.pool_type) === norm(V2_LP_TYPE) ? raw(json.amount) : 0n;
}

export function hasReinvestTag(json) {
  const ptb = json?.kind?.programmableTransaction;
  const vec = ptb?.commands?.at(-1)?.makeMoveVector;
  if (vec?.elementType !== 'vector<u8>' || vec.elements?.length !== 1)
    return false;
  const ref = vec.elements[0];
  if (ref?.kind !== 'INPUT') return false;
  const input = ptb.inputs?.[ref.input ?? 0];
  // BCS uses a one-byte length prefix for this short ASCII marker.
  return (
    input?.kind === 'PURE' &&
    input.pure ===
      btoa(
        String.fromCharCode(VICTORY_REINVEST_TAG.length) + VICTORY_REINVEST_TAG
      )
  );
}

export function reinvestedAmount(tx, events) {
  if (tx.effects.status !== 'SUCCESS' || !hasReinvestTag(tx.transactionJson))
    return 0n;
  const typed = (type) =>
    events
      .filter((e) => norm(e.contents.type.repr) === norm(type))
      .map((e) => e.contents.json);
  const swaps = typed(swapType).filter(
    (e) => raw(e.amount1_in) > 0n && raw(e.amount0_out) > 0n
  );
  const v2 = typed(mintType).filter(
    (e) => raw(e.amount0) > 0n && raw(e.amount1) > 0n && raw(e.liquidity) > 0n
  );
  const v3 = typed(addType).filter(
    (e) =>
      e.pool_id === SUIDEX_V3_POOL &&
      raw(e.amount_x) > 0n &&
      raw(e.amount_y) > 0n &&
      raw(e.liquidity) > 0n
  );
  if (swaps.length !== 1 || v2.length + v3.length !== 1) return 0n;
  return raw(swaps[0].amount1_in);
}

export async function readActivity(query, previous) {
  const { serviceConfig } = await query(
    '{serviceConfig{availableRange(type:"Query",field:"events",filters:["type"]){first{timestamp} last{sequenceNumber timestamp}}}}'
  );
  const range = serviceConfig.availableRange;
  const tip = range.last.sequenceNumber;
  const end = Date.parse(range.last.timestamp),
    start = end - DAYS_30;
  if (
    !Number.isFinite(end) ||
    !(Date.parse(range.first.timestamp) <= start) ||
    !Number.isSafeInteger(tip)
  )
    throw Error('Incomplete event history');
  if (
    previous &&
    (tip < previous.checkpoint || end < Date.parse(previous.asOf))
  )
    throw Error('Indexer behind snapshot');
  const entries = new Map(
    (previous?.entries || [])
      .filter((row) => row.time > start)
      .map((row) => [row.key, row])
  );
  const trackedAfter = previous?.trackingCheckpoint ?? tip;
  const trackedSince = previous?.trackingSince ?? range.last.timestamp;

  async function scan(kind, type, after) {
    if (after === tip) return;
    const extra =
      kind === 'reinvest'
        ? 'kind{... on ProgrammableTransaction{commands(last:1){nodes{__typename}}}}'
        : '';
    const request = `query($type:String!,$after:UInt53,$before:UInt53!,$cursor:String){
      events(last:50,before:$cursor,filter:{type:$type,afterCheckpoint:$after,beforeCheckpoint:$before}){
        nodes{sequenceNumber contents{json} transaction{digest effects{status timestamp} ${extra}}} pageInfo{hasPreviousPage startCursor}}}`;
    let cursor = null;
    for (let page = 0; page < 2000; page++) {
      const { events } = await query(request, {
        type,
        after,
        before: tip + 1,
        cursor,
      });
      for (const e of [...events.nodes].reverse()) {
        const tx = e.transaction,
          time = Date.parse(tx.effects.timestamp);
        if (!Number.isFinite(time) || time > end)
          throw Error('Invalid event timestamp');
        if (time <= start) return;
        if (tx.effects.status !== 'SUCCESS') continue;
        let amount;
        const key =
          kind === 'claim' ? tx.digest + ':' + e.sequenceNumber : tx.digest;
        if (entries.has(key)) continue;
        if (kind === 'claim') amount = claimedAmount(e.contents.json);
        else {
          if (
            raw(e.contents.json.amount1_in) === 0n ||
            tx.kind?.commands?.nodes?.[0]?.__typename !== 'MakeMoveVecCommand'
          )
            continue;
          const receiptQuery =
            'query($digest:String!,$cursor:String){transaction(digest:$digest){transactionJson effects{status events(first:50,after:$cursor){nodes{contents{type{repr} json}} pageInfo{hasNextPage endCursor}}}}}';
          const { transaction } = await query(receiptQuery, {
            digest: tx.digest,
            cursor: null,
          });
          if (!transaction) throw Error('Missing transaction');
          if (!hasReinvestTag(transaction.transactionJson)) continue;
          const receiptEvents = [...transaction.effects.events.nodes];
          let receiptPage = transaction.effects.events.pageInfo;
          const seenCursors = new Set();
          while (receiptPage.hasNextPage) {
            const cursor = receiptPage.endCursor;
            if (!cursor || seenCursors.has(cursor))
              throw Error('Incomplete tagged receipt');
            seenCursors.add(cursor);
            const response = await query(receiptQuery, {
              digest: tx.digest,
              cursor,
            });
            const page = response.transaction.effects.events;
            receiptEvents.push(...page.nodes);
            receiptPage = page.pageInfo;
          }
          amount = reinvestedAmount(transaction, receiptEvents);
        }
        if (amount > 0n)
          entries.set(key, { key, kind, time, raw: amount.toString() });
      }
      if (!events.pageInfo.hasPreviousPage) return;
      const next = events.pageInfo.startCursor;
      if (!next || next === cursor) throw Error('Incomplete event pagination');
      cursor = next;
    }
    throw Error('Event scan limit reached');
  }
  await Promise.all([
    scan('claim', claimType, previous?.checkpoint ?? null),
    scan(
      'reinvest',
      swapType,
      Math.max(trackedAfter, previous?.checkpoint ?? 0)
    ),
  ]);
  return {
    checkpoint: tip,
    asOf: range.last.timestamp,
    trackingCheckpoint: trackedAfter,
    trackingSince: trackedSince,
    entries: [...entries.values()],
  };
}

export async function mainnetQuery(query, variables = {}) {
  const res = await fetch('https://graphql.mainnet.sui.io/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw Error('Sui history temporarily unavailable');
  const response = await res.json();
  if (response.errors?.length || !response.data)
    throw Error(response.errors?.[0]?.message || 'Incomplete historical query');
  return response.data;
}
