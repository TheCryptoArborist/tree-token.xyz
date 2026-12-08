import {
  TREE_TYPE,
  SuiDailyDrawChain,
  SupabaseDailyDrawStore,
} from './tree-raffle-draw-executor.mjs';

const packageId = '0xf732666a9e373afc1058229a9d6c46cd58ad401471e0c55362b0accca54ae00e';
const poolId = '0x4b46d5f0543b6c036641875145b86d792f858b4315ddc08cc97d4619202438d9';
async function query(document, variables) {
  const response = await fetch('https://graphql.mainnet.sui.io/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: document, variables }),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw Error('Could not read the Canopy Dash prize pool.');
  const body = await response.json();
  if (body.errors?.length || !body.data) throw Error('Incomplete Sui prize evidence.');
  return body.data;
}

// GraphQL may abbreviate framework addresses such as 0x2 inside a Move type.
const canonicalType = type => type.replace(/0x([a-fA-F0-9]{1,64})(?=::)/g,
  (_, hex) => '0x' + hex.toLowerCase().padStart(64, '0'));
export async function availablePrizeRaw(tokenType, read = query) {
  const data = await read('query($id:SuiAddress!){object(address:$id){asMoveObject{contents{json}}}}', {
    id: poolId,
  });
  const bag = data.object?.asMoveObject?.contents?.json?.unreserved_balances?.id;
  if (!/^0x[a-f0-9]{64}$/.test(bag)) throw Error('Invalid pool balance bag.');
  let after = null;
  do {
    const page = await read(
      'query($id:SuiAddress!,$after:String){address(address:$id){dynamicFields(first:50,after:$after){nodes{name{type{repr}} value{...on MoveValue{json}}} pageInfo{hasNextPage endCursor}}}}',
      { id: bag, after },
    );
    const fields = page.address.dynamicFields;
    const token = fields.nodes.find(
      (node) => canonicalType(node.name.type.repr) === packageId + '::prize_pool::TokenKey<' + tokenType + '>',
    );
    if (token) {
      const raw = String(token.value.json);
      if (!/^\d+$/.test(raw)) throw Error('Invalid prize reserve.');
      return raw;
    }
    if (!fields.pageInfo.hasNextPage) return '0';
    if (!fields.pageInfo.endCursor || fields.pageInfo.endCursor === after)
      throw Error('Incomplete prize balances.');
    after = fields.pageInfo.endCursor;
  } while (after);
}

// If the winner claims before the database records registration, the prize field
// is gone. The surviving draw field still points to register_winner's transaction.
async function verifyRegistration(digest, award) {
  const data = await query(
    'query($digest:String!){transaction(digest:$digest){effects{status events(first:50){nodes{contents{type{repr} json}}}}}}',
    { digest },
  );
  const effects = data.transaction?.effects;
  const found = effects?.events.nodes.some(({ contents }) => {
    const event = contents.json;
    if (canonicalType(contents.type.repr) !== packageId + '::prize_pool::WinnerRegistered<' + award.tokenType + '>') return false;
    const id = Buffer.from(
      event.draw_id,
      typeof event.draw_id === 'string' ? 'base64' : undefined,
    ).toString();
    return (
      id === award.onchainDrawId && event.winner === award.wallet && String(event.amount) === award.amountRaw
    );
  });
  if (effects?.status?.toLowerCase() !== 'success' || !found)
    throw Error('Missing matching prize registration.');
}

export async function settleCanopyDash({
  rpc,
  chain,
  available = availablePrizeRaw,
  verify = verifyRegistration,
}) {
  const award = await rpc('next', {});
  if (award) {
    // Historical receipts predate the per-round asset field.
    award.tokenType ??= TREE_TYPE;
    if (
      !/^\d{4}-\d\d-\d\d$/.test(award.day) ||
      award.onchainDrawId !== 'canopy-dash:' + award.day + ':award' ||
      award.totalTickets !== '1' ||
      !/^0x[a-f0-9]{64}::[A-Za-z_][A-Za-z0-9_]*::[A-Za-z_][A-Za-z0-9_]*$/.test(award.tokenType) ||
      !/^[1-9][0-9]{0,19}$/.test(award.amountRaw) || BigInt(award.amountRaw) > 18446744073709551615n ||
      !/^0x[a-f0-9]{64}$/.test(award.wallet) ||
      !/^[a-f0-9]{64}$/.test(award.ledgerCommitment)
    )
      throw Error('Invalid Canopy Dash award.');
    const draw = await chain.executeDraw(award);
    if (draw.winningTicket !== '0') throw Error('Conflicting Canopy Dash draw.');
    let digest = draw.digest;
    if (!draw.winnerRegistered) {
      const prize = await chain.registerWinner(award, award.wallet, award.amountRaw, award.tokenType);
      if (prize.winner !== award.wallet || prize.amountRaw !== award.amountRaw)
        throw Error('Incorrect registered prize.');
      digest = prize.digest;
    }
    await verify(digest, award);
    await rpc('registered', {
      day: award.day,
      winner: award.wallet,
      commitment: award.ledgerCommitment,
      digest,
    });
  }
  const terms = await rpc('terms', {});
  if (!terms?.tokenType || !terms.day) throw Error('Missing round prize terms.');
  await rpc('open', {day:terms.day, tokenType:terms.tokenType, availableRaw:await available(terms.tokenType)});
}

export function configureCanopyDash(env) {
  const store = new SupabaseDailyDrawStore({
    url: env.TREE_RAFFLE_SUPABASE_URL,
    secretKey: env.TREE_RAFFLE_SUPABASE_SECRET_KEY,
  });
  const chain = new SuiDailyDrawChain({
    packageId,
    poolId,
    operatorCapId: env.TREE_RAFFLE_OPERATOR_CAP_ID,
    operatorAddress: env.TREE_RAFFLE_OPERATOR_ADDRESS,
    privateKey: env.TREE_RAFFLE_OPERATOR_PRIVATE_KEY,
  });
  return () => settleCanopyDash({ rpc: (op, arg) => store.rpc('canopy_dash_keeper_v1', { op, arg }), chain });
}
