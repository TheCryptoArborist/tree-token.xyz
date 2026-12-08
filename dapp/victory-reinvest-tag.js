// Public receipt label. The marker contains no account or financial amount.
export const VICTORY_REINVEST_TAG = 'tree-token.xyz:victory-reinvest:v1';
export function tagVictoryReinvest(transaction) {
  transaction.makeMoveVec({
    type: 'vector<u8>',
    elements: [transaction.pure.string(VICTORY_REINVEST_TAG)],
  });
}
