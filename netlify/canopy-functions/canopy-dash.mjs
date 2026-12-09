import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { verifyPersonalMessageSignature } from '@mysten/sui/verify';
import { SuiGraphQLClient } from '@mysten/sui/graphql';
import { createMaze, step } from '../../dapp/canopy-dash/rules.mjs';
import { fetchCanopyBuy } from '../lib/tree-raffle-buy-verifier.ts';
import { qualifyingUsdCentsFromSuiRaw } from '../lib/tree-raffle-price.ts';
import { fetchFinalizedTreeRaffleClaim } from '../lib/tree-raffle-claim.ts';
import { verifyTreeRaffleClaimTransaction } from '../lib/tree-raffle-sui-draw.ts';
import { CETUS_TREE_POOL_ID } from '../lib/cetus-tree-constants.ts';
import { SUIDEX_V2_TREE_POOL, SUIDEX_V3_TREE_POOL, TREE_TYPE } from '../lib/tree-swap-route.ts';

const chain = new SuiGraphQLClient({ network: 'mainnet', url: 'https://graphql.mainnet.sui.io/graphql' });
const address = /^0x[0-9a-f]{64}$/,
  digestPattern = /^[1-9A-HJ-NP-Za-km-z]{40,64}$/;
const hash = (value) => createHash('sha256').update(value).digest('hex');
const cookieName = '__Host-canopy_dash';
const cookie = (value, seconds) =>
  cookieName + '=' + value + '; Path=/; Max-Age=' + seconds + '; Secure; HttpOnly; SameSite=Strict';
const packageId = '0xf732666a9e373afc1058229a9d6c46cd58ad401471e0c55362b0accca54ae00e';
const json = (data, status = 200, extra = {}) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...extra } });
const messageFor = (origin, wallet, nonce, expires) =>
  [
    'Canopy Dash wallet sign-in',
    origin,
    'Wallet: ' + wallet,
    'Network: Sui mainnet',
    'Authorize checking your TREE purchase and recording your daily score.',
    'This message cannot move funds.',
    'Nonce: ' + nonce,
    'Expires: ' + new Date(expires).toISOString(),
  ].join('\n');

// Value purchases at the last complete one-minute SUI/USD candle before
// finalization. A missing historical quote must never be replaced by today's spot.
export async function purchasePrice(time, fetchImpl = fetch) {
  const bucket = Math.floor(Date.parse(time) / 60000) * 60 - 60;
  const url = new URL('https://api.exchange.coinbase.com/products/SUI-USD/candles');
  url.search = new URLSearchParams({
    granularity: '60',
    start: new Date(bucket * 1000).toISOString(),
    end: new Date((bucket + 60) * 1000).toISOString(),
  });
  const res = await fetchImpl(url, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw Error('Historical exchange rate unavailable.');
  const rows = await res.json(),
    close = rows.find((row) => row[0] === bucket)?.[4];
  if (!Number.isFinite(close) || close <= 0 || close > 10000)
    throw Error('Historical exchange rate unavailable.');
  return BigInt(Math.round(close * 1e8));
}
// Walk backward through this wallet's current UTC round, one bounded page per scan.
export async function recentPurchases(wallet, day, before = null, fetchImpl = fetch) {
  const response = await fetchImpl('https://graphql.mainnet.sui.io/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(7000),
    body: JSON.stringify({
      query:
        'query($wallet:SuiAddress!,$before:String){transactions(last:8,before:$before,filter:{sentAddress:$wallet}){pageInfo{hasPreviousPage startCursor} nodes{digest transactionJson effects{timestamp}}}}',
      variables: { wallet, before },
    }),
  });
  if (!response.ok) throw Error('Recent wallet transactions unavailable.');
  const body = await response.json();
  if (body.errors?.length || !Array.isArray(body.data?.transactions?.nodes))
    throw Error('Recent wallet transactions unavailable.');
  const page = body.data.transactions;
  const pools = [
    CETUS_TREE_POOL_ID,
    SUIDEX_V2_TREE_POOL,
    SUIDEX_V3_TREE_POOL,
    '0xaa133ce1f8fd55d85b6fc87c1b3054cb717d83be477ef3635c661c21fbdfa0ee',
  ];
  const digests = page.nodes
    .filter(
      (tx) =>
        tx.effects?.timestamp?.slice(0, 10) === day &&
        pools.some((pool) => JSON.stringify(tx.transactionJson).includes(pool)),
    )
    .reverse()
    .map((tx) => tx.digest);
  const more = page.pageInfo?.hasPreviousPage && page.nodes.every(tx => tx.effects?.timestamp?.slice(0,10) >= day);
  return { digests, nextCursor: more ? page.pageInfo.startCursor : null };
}
function storeFor(env) {
  const url = env.TREE_RAFFLE_SUPABASE_URL,
    key = env.TREE_RAFFLE_SUPABASE_SECRET_KEY;
  return async (op, token, arg = {}) => {
    const scores = op === 'scores';
    const result = await fetch(new URL('/rest/v1/rpc/' + (scores ? 'canopy_dash_scores_v1' : 'canopy_dash_player_v1'), url), {
      method: 'POST',
      headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify(scores ? { player: arg.wallet ?? null } : { op, token, arg }),
      signal: AbortSignal.timeout(10000),
    });
    if (!result.ok) {
      const err = await result.json().catch(() => ({}));
      throw Error(
        err.code === 'P0002'
          ? 'Session expired. Sign in again.'
          : 'The round or move could not be verified. Refresh and try again.',
      );
    }
    return result.json();
  };
}
export function createDashHandler({
  env = process.env,
  now = Date.now,
  store = storeFor(env),
  buy = fetchCanopyBuy,
  quote = purchasePrice,
  recent = recentPurchases,
  claim = fetchFinalizedTreeRaffleClaim,
  verify = (bytes, sig, wallet) =>
    verifyPersonalMessageSignature(bytes, sig, { address: wallet, client: chain }),
} = {}) {
  return async (req) => {
    const url = new URL(req.url),
      op = url.searchParams.get('action');
    const configured = !!(env.TREE_RAFFLE_SUPABASE_URL && env.TREE_RAFFLE_SUPABASE_SECRET_KEY);
    const entries = configured && env.CANOPY_DASH_RANKED_ENABLED !== 'false';
    const claims = configured && env.CANOPY_DASH_CLAIMS_ENABLED !== 'false';
    if (op === 'config' && req.method === 'GET') return json({ entries, claims });
    if (req.method === 'GET' && (op === 'leaderboard' || op === 'record')) {
      const wallet = op === 'record' ? url.searchParams.get('wallet') : null;
      if (op === 'record' && !address.test(wallet)) return json({ error: 'Invalid wallet.' }, 400);
      try {
        const data = await store('scores', null, { wallet });
        return json(data);
      } catch {
        return json({ error: 'Ranked scores are temporarily unavailable.' }, 503);
      }
    }
    if (!entries && !claims) return json({ error: 'Ranked Challenge is closed.' }, 503);
    if (
      req.method !== 'POST' ||
      req.headers.get('origin') !== url.origin ||
      !['https://tree-token.xyz', 'https://www.tree-token.xyz'].includes(url.origin)
    )
      return json({ error: 'Origin or method unavailable.' }, 403);
    try {
      const text = await req.text();
      if (text.length > 8000) return json({ error: 'Request too large.' }, 413);
      const input = JSON.parse(text),
        wallet = input.wallet;
      const secret = env.TREE_RAFFLE_SUPABASE_SECRET_KEY;
      const stamp = (msg) =>
        createHmac('sha256', secret)
          .update('canopy-dash-auth-v1\n' + msg)
          .digest('hex');
      if (op === 'challenge' || op === 'login') {
        if (!address.test(wallet)) return json({ error: 'Connect a Sui wallet.' }, 400);
        if (op === 'challenge') {
          const nonce = randomBytes(24).toString('hex'),
            expires = now() + 300000,
            msg = messageFor(url.origin, wallet, nonce, expires);
          return json({ nonce, expires, message: msg, proof: stamp(msg) });
        }
        const { nonce, expires, proof, signature } = input;
        if (
          !/^[a-f0-9]{48}$/.test(nonce) ||
          !Number.isSafeInteger(expires) ||
          expires <= now() ||
          expires > now() + 300000 ||
          !/^[a-f0-9]{64}$/.test(proof) ||
          typeof signature !== 'string'
        )
          return json({ error: 'Sign-in expired.' }, 401);
        const msg = messageFor(url.origin, wallet, nonce, expires);
        if (!timingSafeEqual(Buffer.from(proof, 'hex'), Buffer.from(stamp(msg), 'hex')))
          return json({ error: 'Invalid sign-in.' }, 401);
        await verify(new TextEncoder().encode(msg), signature, wallet);
        const session = randomBytes(32).toString('hex');
        await store('session', hash(session), { wallet, nonce });
        return json({ wallet }, 200, { 'Set-Cookie': cookie(session, 3600) });
      }
      const match = req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-canopy_dash=([a-f0-9]{64})(?:;|$)/);
      if (!match) return json({ error: 'Sign in with your Sui wallet.' }, 401);
      if (!address.test(wallet)) return json({ error: 'Connect the Sui wallet used to sign in.' }, 401);
      const token = hash(match[1]);
      if (op === 'logout') {
        await store('logout', token, { wallet });
        return json({}, 200, { 'Set-Cookie': cookie('', 0) });
      }
      if (!entries && ['start', 'move', 'receipt', 'scan'].includes(op))
        return json({ error: 'Ranked play is closed.' }, 403);
      if (op === 'move') {
        const { day, seq, direction, attempt = 1 } = input;
        if (!Number.isInteger(attempt) || attempt < 1 || attempt > 3) throw Error('Invalid move.');
        const run = await store('run', token, { wallet, attempt });
        if (
          day !== run.day ||
          !Number.isInteger(seq) ||
          seq < 1 ||
          !Number.isInteger(direction) ||
          direction < 0 ||
          direction > 4
        )
          throw Error('Invalid move.');
        if (seq <= run.moves.length) {
          const old = run.moves[seq - 1];
          if (old.direction !== direction) throw Error('Move already recorded.');
          return json(old);
        }
        if (seq !== run.moves.length + 1) throw Error('Move out of sequence.');
        const maze = createMaze(run.day);
        for (const m of run.moves) if (!step(maze, m.direction, m.at)) throw Error('Run unavailable.');
        const before = maze.points;
        if (!step(maze, direction, Math.max(0, maze.lastAt + 85))) throw Error('Blocked move.');
        return json(await store('move', token, { wallet, day, attempt, seq, direction, delta: maze.points - before }));
      }
      const state = await store('status', token, { wallet });
      if (op === 'status') return json(state);
      if (op === 'start') {
        const attempt = input.attempt ?? 1;
        if (!Number.isInteger(attempt) || attempt < 1 || attempt > 3 ||
            ((input.attempt !== undefined || input.day !== undefined) && input.day !== state.day))
          throw Error('The round or attempt has changed. Refresh and try again.');
        return json(await store('start', token, { wallet, attempt, day:state.day }));
      }
      if (op === 'scan') {
        if (!state.open || state.runsEarned >= 3) return json(state);
        const cursor = input.day === state.day ? input.cursor ?? null : null;
        if (cursor !== null && (typeof cursor !== 'string' || cursor.length > 1024)) return json({ error: 'Invalid cursor.' }, 400);
        const { digests, nextCursor } = await recent(wallet, state.day, cursor);
        const candidates = await Promise.allSettled(
          digests.map(async (digest) => {
            const tx = await buy(digest);
            if (!tx || tx.txDigest !== digest || tx.buyer !== wallet || tx.finalizedAt.slice(0, 10) !== state.day)
              return null;
            const cents = qualifyingUsdCentsFromSuiRaw(tx.suiSpentRaw, await quote(tx.finalizedAt));
            return cents > 0 ? { wallet, digest, finalized: tx.finalizedAt, cents } : null;
          }),
        );
        let checked = state;
        for (const candidate of candidates) {
          if (candidate.status === 'fulfilled' && candidate.value) {
            checked = await store('receipt', token, candidate.value);
            if (checked.runsEarned >= 3) return json(checked);
          }
        }
        const retry = candidates.some(candidate => candidate.status === 'rejected');
        return json({ ...checked, scanRetry: retry, nextCursor: retry ? cursor : nextCursor });
      }
      if (op === 'receipt') {
        if (!digestPattern.test(input.digest)) throw Error('Enter the finalized Sui transaction digest.');
        const tx = await buy(input.digest);
        if (
          !tx || tx.buyer !== state.wallet ||
          tx.txDigest !== input.digest ||
          tx.finalizedAt.slice(0, 10) !== state.day
        )
          throw Error('Purchase must belong to this wallet and UTC round.');
        const cents = qualifyingUsdCentsFromSuiRaw(tx.suiSpentRaw, await quote(tx.finalizedAt));
        if (cents < 1) throw Error('This purchase has no verified cent value.');
        return json(
          await store('receipt', token, { wallet, digest: tx.txDigest, finalized: tx.finalizedAt, cents }),
        );
      }
      if (op === 'claimed' && claims) {
        const award = state.awards.find(a => a.day === input.day);
        if (!digestPattern.test(input.digest) || !award)
          throw Error('Award not found.');
        const tx = await claim(input.digest);
        if (tx.sender !== state.wallet || tx.digest !== input.digest) throw Error('Claim wallet mismatch.');
        verifyTreeRaffleClaimTransaction({
          transaction: tx,
          packageId,
          onchainDrawId: 'canopy-dash:' + input.day + ':award',
          wallet: state.wallet,
          tokenType: award.prize?.tokenType ?? TREE_TYPE,
          amountRaw: award.prize?.amountRaw ?? '50000000000',
        });
        return json(await store('claimed', token, { wallet, day: input.day, digest: input.digest }));
      }
      return json({ error: 'Unknown action.' }, 400);
    } catch (error) {
      // Expose player-facing conditions, never transport errors or query internals.
      const allowed =
        /^(Sign in|Session expired|The round|Invalid move|Move |Blocked move|Run unavailable|Enter the finalized|Purchase must|This purchase|Award not found|Claim wallet|Historical exchange)/;
      return json(
        {
          error: allowed.test(error.message)
            ? error.message
            : 'Verification unavailable. Please refresh and retry.',
        },
        error.message.startsWith('Session expired') ? 401 : 422,
      );
    }
  };
}
export default createDashHandler();
export const config = {
  path: '/api/canopy-dash',
  method: ['GET','POST'],
  rateLimit: { action: 'rate_limit', aggregateBy: ['domain', 'ip'], windowSize: 60, windowLimit: 850 },
};
