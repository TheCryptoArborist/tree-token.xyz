import {verifyPersonalMessageSignature} from '@mysten/sui/verify';
import {encodeFunctionData, parseAbi} from 'viem';
import {recipientApproval, suiRecipientMessage} from './recipient.mjs';

const abi = parseAbi([
  'function rounds(uint32 utcDay) view returns (uint256 amount, bytes32 suiWinner, address recipient, address funder, uint8 state)',
  'function linkRecipient(uint32 utcDay, address recipient, bytes approval)',
]);

// Operator-side only. Terms come from the registered award and trusted deployment.
export async function prepareRecipientLink({terms, suiSignature, bnbSignature, suiClient, bnbClient}) {
  const approval = recipientApproval(terms);
  if (await bnbClient.getChainId() !== terms.chainId) throw Error('Wrong BNB network.');
  const [amount,winner,,,state] = await bnbClient.readContract({
    address:approval.domain.verifyingContract,abi,functionName:'rounds',args:[approval.message.utcDay],
  });
  if (state !== 2 || amount !== terms.amountWei || winner.toLowerCase() !== terms.suiWinner.toLowerCase())
    throw Error('The on-chain award does not match this wallet link.');
  await verifyPersonalMessageSignature(suiRecipientMessage(terms), suiSignature,
    {address:terms.suiWinner,client:suiClient});
  if (!await bnbClient.verifyTypedData({...approval,address:approval.message.recipient,signature:bnbSignature}))
    throw Error('The receiving wallet did not approve this prize.');
  return {
    chainId:terms.chainId, to:approval.domain.verifyingContract, value:0n,
    data:encodeFunctionData({abi,functionName:'linkRecipient',
      args:[approval.message.utcDay,approval.message.recipient,bnbSignature]}),
  };
}
