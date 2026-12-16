import {submissionNotice} from './receipt.js'
import {SuiGraphQLClient} from '@mysten/sui/graphql'
import {Transaction} from '@mysten/sui/transactions'
import {getAddress,parseUnits,ZeroAddress} from 'ethers'
import {fetchQuote,createSwapFromSuiMoveCalls} from '@mayanfinance/swap-sdk'
import html from './reverse.html'

const chain='sui:mainnet', feature='sui:signAndExecuteTransaction'
const client=new SuiGraphQLClient({network:'mainnet',url:'https://graphql.mainnet.sui.io/graphql'})
const pad=a=>a.slice(2).toLowerCase().padStart(64,'0')

// Pin the argument positions to Mayan SDK 16.2.0. Blink validates the signed
// order against the destination, refund address and referrers in the SDK.
function validatePlan(tx,order,referrers){
  const {commands,inputs,sender,gasData}=tx.getData()
  if(sender!==order.sender || (gasData.owner && gasData.owner!==sender) ||
     BigInt(gasData.budget)>100000000n ||
     commands.some(c=>['TransferObjects','Publish','Upgrade'].includes(c.$kind)))
    throw Error('Unexpected transaction or gas budget above 0.1 SUI.')
  const calls=commands.map(c=>c.MoveCall).filter(Boolean)
  if(order.blink){
    if(calls.at(-1)?.function!=='open_source_swap')throw Error('Unexpected Blink order.')
    return
  }
  const orderCall=order.q.hasAuction
  const matches=calls.filter(c=>c.function===(orderCall?'prepare_create_order':'prepare_bridge'))
  if(matches.length!==1)throw Error('Unexpected Fast MCTP order.')
  const value=i=>Buffer.from(inputs[matches[0].arguments[i].Input]?.Pure?.bytes||'','base64').toString('hex')
  const fee=orderCall?10:7
  if(value(orderCall?2:3)!==pad(order.dest)||value(fee)!==pad(referrers.evm[0].address)||value(fee+1)!=='0a')
    throw Error('Could not verify the recipient and Tree fee.')
}

export function reversePanel({wallets,chains,referrers,sui,validSui,isBlink,format,styles}){
  const host=document.querySelector('#reverse'), panel=host.attachShadow({mode:'open'})
  panel.innerHTML=styles+html
  const $=id=>panel.getElementById(id)
  const showSubmission=submissionNotice($)
  const network=$('toChain'),token=$('toToken'),amount=$('amount'),recipient=$('recipient')
  const picker=$('wallet'),action=$('action'),note=$('note')
  let list=[],wallet,account,off,quote,revision=0,timer,expiry,locked=false
  function discover(){
    list=wallets.get().filter(w=>w.chains.includes(chain)&&w.features[feature]&&w.features['standard:connect'])
    picker.replaceChildren(...list.map((w,i)=>new Option(w.name,i)))
    if(!list.length)picker.add(new Option('No Sui wallet detected',''))
    if(wallet&&!list.includes(wallet))disconnect()
  }
  wallets.on('register',discover)
  wallets.on('unregister',discover)
  discover()
  function lock(v){
    locked=v
    $('controls').disabled=v
    action.disabled=v||Boolean(account&&!quote?.sender)
    if(v)action.textContent=account?'Preparing swap…':'Connecting…'
    else if(!account)action.textContent='Connect Sui wallet'
  }
  function disconnect(){
    off?.()
    off=wallet=account=null
    $('sender').textContent=''
    $('disconnect').hidden=true
    picker.hidden=false
    refresh()
  }
  function refresh(){
    const id=++revision
    clearTimeout(timer)
    clearTimeout(expiry)
    $('addresses').textContent=''
    quote=null
    $('output').textContent='0'
    $('minimum').textContent=$('route').textContent=note.textContent=''
    action.textContent=!account?'Connect Sui wallet':!amount.value?'Enter SUI amount':'Enter an EVM address'
    action.disabled=locked||!!account
    const toChain=network.value,symbol=token.value,blink=isBlink(toChain)
    const toToken=chains[toChain].tokens[symbol].address
    const sender=account?.address
    let dest,units
    if(recipient.value.trim()){
      try{
        if(!/^0x[\da-f]{40}$/i.test(recipient.value.trim()))throw Error()
        dest=getAddress(recipient.value.trim())
        if(dest===ZeroAddress)throw Error()
      }catch{return void(note.textContent='Enter a valid nonzero EVM address.')}
    }
    if(sender&&dest)$('addresses').textContent='To '+chains[toChain].name+'\n'+dest
    if(!amount.value)return
    try{
      if(!/^\d+(\.\d{0,9})?$/.test(amount.value))throw Error()
      units=parseUnits(amount.value,9)
      if(units<=0n||units>100000000000n)throw Error()
    }catch{if(sender)action.textContent='Check SUI amount';return void(note.textContent='Enter up to 100 SUI with at most 9 decimals.')}
    if(sender&&dest)action.textContent='Getting quote…'
    note.textContent='Checking live price…'
    timer=setTimeout(async()=>{
      try{
        const bound=sender&&dest
        const quotes=await fetchQuote({fromChain:'sui',fromToken:sui,amountIn64:String(units),toChain,toToken,slippageBps:100,
          ...(bound?{swapperAddress:sender,destinationAddress:dest}:{})},
          {referrers,blink,fastMctp:!blink,mctp:false,swift:false,wormhole:false,monoChain:false,gasless:false})
        if(id!==revision)return
        const q=quotes.find(q=>q.type===(blink?'BLINK':'FAST_MCTP')&&!q.gasless&&q.fromChain==='sui'&&
          q.fromToken.contract===sui&&q.toChain===toChain&&q.toToken.contract.toLowerCase()===toToken.toLowerCase()&&
          BigInt(q.effectiveAmountIn64)===units&&q.referrerBps===10&&q.minReceived>0&&q.expectedAmountOut>=q.minReceived)
        if(!q)throw Error('No matching 0.1% route. Try another amount.')
        quote={q,blink,sender:bound?sender:null,dest,units,id,until:Date.now()+60000}
        $('output').textContent=format(q.expectedAmountOut)
        $('minimum').textContent='Minimum received '+q.minReceived+' '+symbol+' · 1 SUI ≈ '+format(q.expectedAmountOut/Number(amount.value))+' '+symbol
        $('route').textContent=blink?'Blink':'Fast MCTP'
        note.textContent=dest?'':'Enter your receiving EVM address.'
        if(bound)action.textContent='Swap SUI for '+symbol
        action.disabled=locked||!bound
        expiry=setTimeout(()=>{if(!locked&&id===revision)refresh()},60000)
      }catch(e){if(id===revision){note.textContent=e.message;if(sender&&dest)action.textContent='Refresh quote'}}
    },420)
  }
  for(const [key,c] of Object.entries(chains))if(key!=='solana')network.add(new Option(c.name,key))
  network.onchange=()=>{
    token.replaceChildren(...Object.keys(chains[network.value].tokens).map(s=>new Option(s,s)))
    recipient.value=''
    refresh()
  }
  network.onchange()
  amount.oninput=recipient.oninput=token.onchange=$('refresh').onclick=refresh
  $('disconnect').onclick=disconnect
  action.onclick=async()=>{
    if(locked)return
    if(!account){
      const w=list[picker.value]
      if(!w){note.textContent='Open this page in a Sui wallet browser or install a Sui Wallet Standard extension.';return}
      lock(true)
      try{
        const result=await w.features['standard:connect'].connect()
        const a=result.accounts.find(a=>a.chains.includes(chain)&&validSui(a.address)&&a.features.includes(feature))
        if(!a||!list.includes(w))throw Error('Select a Sui mainnet account with transaction support.')
        wallet=w
        account=a
        off=w.features['standard:events']?.on('change',e=>{if(e.accounts||e.chains)disconnect()})
        picker.hidden=true
        $('disconnect').hidden=false
        $('sender').textContent=w.name+' · '+a.address
        refresh()
      }catch(e){note.textContent=e.message}finally{lock(false)}
      return
    }
    if(!quote?.sender)return
    const order=quote,w=wallet,a=account
    const description=amount.value+' SUI → '+token.value+' on '+chains[network.value].name
    lock(true)
    clearTimeout(expiry)
    const check=()=>{
      if(order.dest!==getAddress(recipient.value.trim())||order.units!==parseUnits(amount.value,9)||order.q.toChain!==network.value||
         order.q.toToken.contract.toLowerCase()!==chains[network.value].tokens[token.value].address.toLowerCase()||
         order.id!==revision||order.until<Date.now()||account!==a||!w.accounts.some(x=>x.address===order.sender&&x.chains.includes(chain)))
        throw Error('Quote expired or account changed. Refresh and review again.')
    }
    let result
    try{
      check()
      note.textContent='Checking the transaction on Sui…'
      const tx=await createSwapFromSuiMoveCalls(order.q,order.sender,order.dest,referrers,null,client)
      tx.setSender(order.sender)
      const bytes=await tx.build({client})
      const ready=Transaction.from(bytes)
      validatePlan(ready,order,referrers)
      const simulation=await client.core.simulateTransaction({transaction:bytes,include:{balanceChanges:true,effects:true}})
      if(!simulation.Transaction?.status.success)throw Error('Sui simulation failed. Check your balance and refresh.')
      for(const change of simulation.Transaction.balanceChanges){
        if(change.address===order.sender&&BigInt(change.amount)<0n&&
          (!/^0x0*2::sui::SUI$/.test(change.coinType)||-BigInt(change.amount)>order.units+BigInt(ready.getData().gasData.budget)))
          throw Error('Unexpected debit in Sui simulation.')
      }
      check()
      action.textContent='Waiting for wallet…'
      note.textContent='Review the transaction and gas in your wallet.'
      const {digest}=await w.features[feature].signAndExecuteTransaction({account:a,chain,transaction:ready})
      if(!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(digest))throw Error('Missing transaction digest.')
      showSubmission(digest,description,{from:'SUI',to:token.value,source:'Sui',target:chains[network.value].name})
      result=''
    }catch(e){result=e.code===4001?'Cancelled in wallet.':e.message+' Check wallet activity before retrying.'}
    finally{
      amount.value=''
      refresh()
      lock(false)
      note.textContent=result
    }
  }
  return {busy:()=>locked,reset(){amount.value=recipient.value='';disconnect()}}
}
