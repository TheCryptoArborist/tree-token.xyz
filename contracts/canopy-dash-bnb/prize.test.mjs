import assert from 'node:assert/strict';
import test from 'node:test';
import {createPublicClient, custom, parseEther} from 'viem';
import {Ed25519Keypair} from '@mysten/sui/keypairs/ed25519';
import {compileVault, toolchain} from './build.mjs';
import {recipientApproval, suiRecipientMessage} from './recipient.mjs';
import {prepareRecipientLink} from './link.mjs';

const {BrowserProvider, ContractFactory, Wallet} = toolchain('ethers');
const ganache = toolchain('ganache');
const compiled = compileVault();

test('a prefunded BNB award pays the linked winner once across both wallet signatures', async () => {
  const rpc = ganache.provider({chain:{chainId:97},logging:{quiet:true}});
  try {
    const provider = new BrowserProvider(rpc,undefined,{cacheTimeout:-1});
    provider.pollingInterval = 30;
    const operator = await provider.getSigner(0), other = await provider.getSigner(1);
    const factory = new ContractFactory(compiled.abi,compiled.evm.bytecode.object,operator);
    const vault = await factory.deploy(await operator.getAddress());
    await vault.waitForDeployment();
    const amount = parseEther('0.01');
    const day = Math.floor((await provider.getBlock('latest')).timestamp/86400) + 1;
    const settle = async tx => (await tx).wait();
    await assert.rejects(vault.connect(other).fund(day,{value:amount}));
    await assert.rejects(vault.fund(day-1,{value:amount}));
    await settle(vault.fund(day,{value:amount}));
    await assert.rejects(vault.fund(day,{value:amount}));
    await settle(vault.fund(day+1,{value:amount}));
    await settle(vault.refund(day+1));
    await assert.rejects(vault.refund(day+1));
    const winner = Ed25519Keypair.generate(), recipient = Wallet.createRandom();
    const suiWinner = winner.toSuiAddress();
    await assert.rejects(vault.recordWinner(day,suiWinner));
    await rpc.request({method:'evm_increaseTime',params:[86400]});
    await rpc.request({method:'evm_mine',params:[]});
    await assert.rejects(vault.refund(day));
    await rpc.request({method:'evm_increaseTime',params:[86400]});
    await rpc.request({method:'evm_mine',params:[]});
    await assert.rejects(vault.connect(other).recordWinner(day,suiWinner));
    await settle(vault.recordWinner(day,suiWinner));
    await assert.rejects(vault.refund(day));
    const terms = {day:new Date(day*86400000).toISOString().slice(0,10), amountWei:amount,
      chainId:97, vault:vault.target,suiWinner,recipient:recipient.address};
    const signBnb = async input => {
      const {domain,types,message} = recipientApproval(input);
      return recipient.signTypedData(domain,types,message);
    };
    const bnbSignature = await signBnb(terms);
    const bnbClient = createPublicClient({transport:custom(rpc)});
    const {signature:suiSignature} = await winner.signPersonalMessage(suiRecipientMessage(terms));
    const bundle = {terms,bnbSignature,suiSignature,bnbClient};
    const wrongSui = await Ed25519Keypair.generate().signPersonalMessage(suiRecipientMessage(terms));
    await assert.rejects(prepareRecipientLink({...bundle,suiSignature:wrongSui.signature}));
    await assert.rejects(prepareRecipientLink({...bundle,terms:{...terms,recipient:await other.getAddress()}}));
    for (const alternative of [{chainId:56},{amountWei:amount+1n},{day:'2030-01-05'},
      {vault:await other.getAddress()},{suiWinner:Ed25519Keypair.generate().toSuiAddress()}]) {
      const sig = await signBnb({...terms,...alternative});
      await assert.rejects(vault.linkRecipient(day,recipient.address,sig));
    }
    await assert.rejects(vault.connect(other).linkRecipient(day,recipient.address,bnbSignature));
    const link = await prepareRecipientLink(bundle);
    await settle(operator.sendTransaction({to:link.to,data:link.data,value:link.value}));
    await assert.rejects(vault.linkRecipient(day,recipient.address,bnbSignature));
    const before = await provider.getBalance(recipient.address);
    await settle(vault.connect(other).claim(day));
    assert.equal(await provider.getBalance(recipient.address)-before,amount);
    assert.equal((await vault.rounds(day)).state,4n);
    await assert.rejects(vault.claim(day));
  } finally {await rpc.disconnect();}
});
