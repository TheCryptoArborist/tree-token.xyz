import assert from 'node:assert/strict';
import test from 'node:test';
import { prepareVictoryBuy } from '../dapp/victory-buy.js';
import { VICTORY_TYPE, VICTORY_SUI_POOL, SUI_TYPE } from '../dapp/earn-transactions-core.js';
const owner = '0x' + '1'.repeat(64);
function harness(outputs) {
  const calls = [];
  class Transaction {
    pure = {u64: BigInt, u256: BigInt, address: String};
    setSender(address) { assert.equal(address, owner); }
    splitCoins(_, [value]) { assert.equal(value, 10_000_000n); return ['sui']; }
    object(id) { return id; }
    moveCall(call) { calls.push(call); return 'victory'; }
    transferObjects(coins, to) { assert.deepEqual(coins, ['victory']); assert.equal(to, owner); }
    async build() { return new Uint8Array([calls.length]); }
    static from(bytes) { return { bytes }; }
  }
  const client = { core: { simulateTransaction: async ({transaction, checksEnabled}) => {
    assert(checksEnabled);
    assert.equal(transaction[0], calls.length);
    const [address, amount] = outputs.shift();
    return {Transaction:{status:{success:true},balanceChanges:[{address,coinType:VICTORY_TYPE,amount}]}};
  } } };
  return { calls, prepare: (amount = '0.01') => prepareVictoryBuy({Transaction,client,owner,amount}) };
}
test('only the slippage-protected simulated purchase can reach the wallet', async () => {
  const h = harness([[owner,'10000'],[owner,'9998']]);
  const q = await h.prepare();
  assert.deepEqual(Array.from(q.transaction.bytes), [2]);
  assert.equal(q.minimum, 9900n);
  assert.equal(q.expected, 9998n);
  assert.deepEqual(h.calls.map(c=>c.arguments[4]), [1n,9900n]);
  for (const call of h.calls) {
    assert.equal(call.arguments[2], VICTORY_SUI_POOL);
    assert.deepEqual(call.typeArguments, [SUI_TYPE,VICTORY_TYPE]);
    assert.match(call.target, /::router::swap_exact_tokens0_for_tokens1_composable$/);
  }
});
test('fails closed on an incorrect wallet, an unprotected output, or an invalid input', async () => {
  await assert.rejects(harness([['0x2','10000']]).prepare(), /minimum/);
  await assert.rejects(harness([[owner,'10000'],[owner,'9899']]).prepare(), /minimum/);
  await assert.rejects(harness([]).prepare('0.0000000001'), /decimal/);
  await assert.rejects(harness([]).prepare('18446744073.709551616'), /too large/);
});
