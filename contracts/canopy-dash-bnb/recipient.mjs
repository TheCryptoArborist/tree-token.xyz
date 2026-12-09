import {getAddress, isAddressEqual, zeroAddress} from 'viem';

// The caller supplies the day, Sui winner and amount from the confirmed award.
export function recipientApproval({chainId, vault, day, suiWinner, recipient, amountWei}) {
  if (chainId !== 97 && chainId !== 56) throw Error('Use BNB Smart Chain.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw Error('Invalid UTC round date.');
  const timestamp = Date.parse(day + 'T00:00:00Z');
  if (!Number.isFinite(timestamp) || timestamp < 0 || new Date(timestamp).toISOString().slice(0,10) !== day)
    throw Error('Invalid UTC round date.');
  if (!/^0x[0-9a-f]{64}$/i.test(suiWinner) || BigInt(suiWinner) === 0n) throw Error('Invalid Sui winner.');
  if (typeof amountWei !== 'bigint' || amountWei <= 0n || amountWei >= 2n**256n) throw Error('Invalid prize.');
  const verifyingContract = getAddress(vault);
  const destination = getAddress(recipient);
  if ([verifyingContract,destination].includes(zeroAddress) || isAddressEqual(verifyingContract,destination))
    throw Error('Invalid prize destination.');
  return {
    domain:{name:'Canopy Dash BNB Prize',version:'1',chainId,verifyingContract},
    primaryType:'PrizeRecipient',
    types:{PrizeRecipient:[
      {name:'utcDay',type:'uint32'},{name:'suiWinner',type:'bytes32'},
      {name:'recipient',type:'address'},{name:'amountWei',type:'uint256'},
    ]},
    message:{utcDay:timestamp/86400000,suiWinner,recipient:destination,amountWei},
  };
}

// Human-readable approval for the other side of the wallet link.
export function suiRecipientMessage(terms) {
  const {domain,message} = recipientApproval(terms);
  return new TextEncoder().encode([
    'TREE · Canopy Dash prize recipient', 'Origin: https://tree-token.xyz',
    'Round: ' + terms.day + ' UTC', 'Winning Sui wallet: ' + message.suiWinner,
    'BNB Smart Chain ID: ' + domain.chainId, 'Prize contract: ' + domain.verifyingContract,
    'Receiving wallet: ' + message.recipient, 'Prize (wei): ' + message.amountWei,
    'I approve this wallet to receive this round’s BNB prize.',
  ].join('\n'));
}
