import assert from 'node:assert/strict';
import test from 'node:test';
import {
  claimedAmount,
  DAYS_30,
  hasReinvestTag,
  readActivity,
  reinvestedAmount,
} from '../dapp/victory-activity-core.js';
import {
  V2_PACKAGE,
  V2_LP_TYPE,
  VICTORY_TYPE,
  SUI_TYPE,
  TREE_TYPE,
} from '../dapp/earn-transactions-core.js';
import {
  SUIDEX_V3_PACKAGE,
  SUIDEX_V3_POOL,
} from '../dapp/v3-transaction-core.js';
import { VICTORY_REINVEST_TAG } from '../dapp/victory-reinvest-tag.js';

const pure = Buffer.from(
  String.fromCharCode(VICTORY_REINVEST_TAG.length) + VICTORY_REINVEST_TAG,
).toString('base64');
const json = {
  kind: {
    programmableTransaction: {
      inputs: [{ kind: 'PURE', pure }],
      commands: [
        {
          makeMoveVector: {
            elementType: 'vector<u8>',
            elements: [{ kind: 'INPUT' }],
          },
        },
      ],
    },
  },
};
const event = (repr, json) => ({ contents: { type: { repr }, json } });
const swap = event(
  V2_PACKAGE + '::pair::Swap<' + SUI_TYPE + ',' + VICTORY_TYPE + '>',
  { amount1_in: '5000000', amount0_out: '19' },
);
const mint = event(
  V2_PACKAGE + '::pair::LPMint<' + SUI_TYPE + ',' + TREE_TYPE + '>',
  { amount0: '8', amount1: '17', liquidity: '2' },
);
const add = (id) =>
  event(SUIDEX_V3_PACKAGE + '::liquidity::AddLiquidityEvent', {
    pool_id: id,
    amount_x: '10',
    amount_y: '12',
    liquidity: '9',
  });
const transaction = { transactionJson: json, effects: { status: 'SUCCESS' } };
const tip = 1234;
const end = Date.UTC(2026, 11, 8);
const iso = (time) => new Date(time).toISOString();
const range = {
  serviceConfig: {
    availableRange: {
      first: { timestamp: iso(end - DAYS_30 - 1) },
      last: { timestamp: iso(end), sequenceNumber: tip },
    },
  },
};
const page = (nodes, startCursor = null) => ({
  events: {
    nodes,
    pageInfo: { hasPreviousPage: startCursor !== null, startCursor },
  },
});
const previous = {
  checkpoint: 1000,
  trackingCheckpoint: 999,
  trackingSince: iso(end - 1000),
  asOf: iso(end - 100),
  entries: [],
};
const claim = (seq, time = end) => ({
  sequenceNumber: seq,
  contents: { json: { pool_type: V2_LP_TYPE, amount: '123' } },
  transaction: {
    digest: 'claimTx',
    effects: { status: 'SUCCESS', timestamp: iso(time) },
  },
});

test('farm claims use exact pair types and integer precision', () => {
  assert.equal(
    claimedAmount({
      pool_type: V2_LP_TYPE.replace('0x2::', '0002::'),
      amount: '9007199254740993',
    }),
    9007199254740993n,
  );
  assert.equal(claimedAmount({ pool_type: VICTORY_TYPE, amount: '10' }), 0n);
  assert.throws(() => claimedAmount({ pool_type: V2_LP_TYPE, amount: 15 }));
});

test('receipt evidence requires the marker, forward swap, success and exactly one supported liquidity addition', () => {
  assert.equal(hasReinvestTag(json), true);
  assert.equal(
    hasReinvestTag({
      kind: { programmableTransaction: { commands: [], inputs: [] } },
    }),
    false,
  );
  assert.equal(
    hasReinvestTag({
      kind: {
        programmableTransaction: {
          ...json.kind.programmableTransaction,
          inputs: [{ kind: 'PURE', pure: 'AA==' }],
        },
      },
    }),
    false,
  );
  const lock = event(V2_PACKAGE + '::locker::Locked', { amount: '5000000' });
  assert.equal(reinvestedAmount(transaction, [swap, mint, lock]), 5000000n);
  assert.equal(
    reinvestedAmount(transaction, [swap, add(SUIDEX_V3_POOL)]),
    5000000n,
  );
  assert.equal(reinvestedAmount(transaction, [swap, add('wrong pool')]), 0n);
  assert.equal(reinvestedAmount(transaction, [swap, swap, mint]), 0n);
  assert.equal(
    reinvestedAmount(transaction, [
      {
        contents: {
          ...swap.contents,
          json: { amount1_in: '0', amount0_out: '0' },
        },
      },
      mint,
    ]),
    0n,
  );
  assert.equal(
    reinvestedAmount({ ...transaction, effects: { status: 'FAILURE' } }, [
      swap,
      mint,
    ]),
    0n,
  );
  assert.equal(
    reinvestedAmount({ ...transaction, transactionJson: null }, [swap, mint]),
    0n,
  );
});

test('30-day window prunes expired records, deduplicates claims by event and tagged reinvestments by transaction', async () => {
  const old = { key: 'expired', kind: 'claim', time: end - DAYS_30, raw: '99' };
  let lookups = 0;
  const snapshot = await readActivity(
    async (request, args) => {
      if (!args) return range;
      if (args.digest) {
        lookups++;
        return {
          transaction: {
            ...transaction,
            effects: {
              status: 'SUCCESS',
              events: {
                nodes: args.cursor ? [mint] : [swap],
                pageInfo: {
                  hasNextPage: !args.cursor,
                  endCursor: args.cursor ? null : 'next',
                },
              },
            },
          },
        };
      }
      assert.equal(args.after, previous.checkpoint);
      assert.equal(args.before, tip + 1);
      if (args.type.includes('RewardClaimed')) {
        if (args.cursor) return page([claim(0, end - DAYS_30), claim(1)]);
        return page([claim(1), claim(2)], 'older');
      }
      const tx = {
        digest: 'swapTx',
        effects: { status: 'SUCCESS', timestamp: iso(end) },
        kind: { commands: { nodes: [{ __typename: 'MakeMoveVecCommand' }] } },
      };
      return page(
        [0, 1].map((sequenceNumber) => ({
          sequenceNumber,
          transaction: tx,
          contents: swap.contents,
        })),
      );
    },
    { ...previous, entries: [old] },
  );
  assert.deepEqual(snapshot.entries.map((n) => [n.key, n.raw]).sort(), [
    ['claimTx:1', '123'],
    ['claimTx:2', '123'],
    ['swapTx', '5000000'],
  ]);
  assert.equal(lookups, 2);
});

test('initial snapshot backfills claims only and partial history fails closed', async () => {
  const initial = await readActivity(async (query, args) => {
    if (!args) return range;
    assert.match(args.type, /RewardClaimed/);
    assert.equal(args.after, null);
    return page([]);
  });
  assert.equal(initial.trackingCheckpoint, tip);
  await assert.rejects(
    readActivity(async (query, args) => (!args ? range : page([], 'repeat'))),
    /pagination/,
  );
  await assert.rejects(
    readActivity(async () => range, { ...previous, checkpoint: tip + 1 }),
    /behind/,
  );
});
