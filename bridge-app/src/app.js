import './navigation.js'
import {submissionNotice} from './receipt.js'
import './polyfills.js'
import bs58 from 'bs58'
import {PublicKey, Connection, VersionedTransaction, MessageV0} from '@solana/web3.js'
import {createSwapFromSolanaInstructions, fetchQuote, getSdkVersion, getSwapFromEvmTxPayload, isEvmSwapAllowanceEnough, getEvmSwapApproval, addresses} from '@mayanfinance/swap-sdk'
import {BrowserProvider, getAddress, parseUnits, toQuantity, Interface, ZeroAddress} from 'ethers'
import {getWallets} from '@wallet-standard/app'
import chains from './chains.json'
import panelTemplate from './panel.html'
import sceneStyles from './living.css'
const template=panelTemplate.replace('</style>',()=>sceneStyles+'</style>')

const root = document.querySelector('#tree-swap')
const status = document.querySelector('#tree-status')
const {suiReferrer,evmReferrer} = root.dataset
const sui = '0x2::sui::SUI'
const validSui = s => /^0x[0-9a-f]{64}$/i.test(s) && BigInt(s) > 0n
if (!validSui(suiReferrer) || !/^0x[0-9a-f]{40}$/i.test(evmReferrer) ||
    !BigInt(evmReferrer) || !getAddress(evmReferrer)) throw Error('Check Tree fee recipients')
const solReferrer=new PublicKey(root.dataset.solReferrer).toBase58()
const referrers = {solana:[{address:solReferrer,bps:10}],sui:[{address:suiReferrer,bps:10}],evm:[{address:evmReferrer,bps:10}]}
const panel = root.attachShadow({mode:'open'})
panel.innerHTML = template
const $ = id => panel.getElementById(id)
const chain = $('chain'), token = $('token'), amount = $('amount'), recipient = $('recipient')
const showSubmission=submissionNotice($)
const action = $('action'), note = $('note')
$('version').textContent = getSdkVersion().replaceAll('_','.')
status.hidden = true
const format = n => Number(n).toLocaleString('en-US',{maximumSignificantDigits:8})
let account, wallet, current, inverse = false, revision = 0, busy = false, timer, expiry
const sol=()=>chain.value==='solana'
const solProviders=()=>({phantom:window.phantom?.solana || (window.solana?.isPhantom?window.solana:null),solflare:window.solflare})
let solConnected=false
const sources = new Map()
window.addEventListener('eip6963:announceProvider',({detail})=>{
  if (!detail?.provider?.request || sources.has(detail.info.uuid)) return
  sources.set(detail.info.uuid,detail.provider)
  $('provider').add(new Option(detail.info.name,detail.info.uuid))
  $('provider').hidden = sol() || sources.size < 2
})
window.dispatchEvent(new Event('eip6963:requestProvider'))
const wallets = getWallets()
const mainnet='solana:mainnet'
const metaWallet=()=>wallets.get().find(w=>/^metamask(?: solana)?$/i.test(w.name) &&
  w.chains.includes(mainnet) && w.features['standard:connect'])
let unsubscribeMeta
async function connectMetaMask(){
  const source=metaWallet()
  if(!source){
    if(isMobileBrowser() && !/MetaMask/i.test(navigator.userAgent) && !window.ethereum?.isMetaMask)return openWalletLinks()
    throw Error('MetaMask did not expose a Solana wallet. Update MetaMask, enable a Solana account and reopen this page in MetaMask or its desktop extension.')
  }
  const {accounts}=await source.features['standard:connect'].connect()
  const selected=accounts.find(a=>a.chains.includes(mainnet))
  if(!selected || new PublicKey(selected.publicKey).toBase58()!==selected.address)
    throw Error('Select a Solana mainnet account in MetaMask.')
  const send=source.features['solana:signAndSendTransaction']
  const sign=source.features['solana:signTransaction']
  const supports=f=>f && (!f.supportedTransactionVersions || f.supportedTransactionVersions.includes(0))
  const active=()=>source.accounts.find(a=>a.address===selected.address && a.chains.includes(mainnet))
  function input(tx){
    const currentAccount=active()
    if(!currentAccount)throw Error('Reconnect your Solana account in MetaMask.')
    return {account:currentAccount,chain:mainnet,transaction:tx.serialize(),options:{preflightCommitment:'confirmed',skipPreflight:false}}
  }
  const adapter={get publicKey(){return active()?.address}}
  if(supports(send)){
    adapter.signAndSendTransaction=async tx=>{
      const [result]=await send.signAndSendTransaction(input(tx))
      if(result?.signature?.length!==64)throw Error('Check MetaMask activity before retrying. No valid signature returned.')
      return bs58.encode(result.signature)
    }
  }else if(supports(sign)){
    adapter.signTransaction=async tx=>{
      const [result]=await sign.signTransaction(input(tx))
      return VersionedTransaction.deserialize(result.signedTransaction)
    }
  }else throw Error('Update MetaMask to support versioned Solana transactions.')
  if(!active())throw Error('Reconnect your Solana account in MetaMask.')
  connect(adapter,selected.address)
  unsubscribeMeta=source.features['standard:events']?.on('change',event=>{
    if(wallet===adapter && event.accounts && event.accounts[0]?.address!==selected.address)disconnect()
  })
}
function loadDestinations(){
  const list = wallets.get().filter(w=>w.chains.includes('sui:mainnet') && w.features['standard:connect'])
  $('suiWallet').replaceChildren(new Option('Use wallet…',''))
  list.forEach((w,i)=>$('suiWallet').add(new Option(w.name,String(i))))
  $('suiWallet').hidden = !list.length
  $('suiWallet').onchange = async e=>{
    if(!e.target.value) return
    const w=list[e.target.value]
    e.target.value=''
    try{
      const {accounts}=await w.features['standard:connect'].connect()
      const selected=accounts.find(a=>a.chains.includes('sui:mainnet') && validSui(a.address))
      if(!selected) throw Error('No Sui mainnet account found.')
      if(!busy){ recipient.value=selected.address; refresh() }
    } catch(err){note.textContent=err.message}
  }
}
loadDestinations()
wallets.on('register',loadDestinations)
wallets.on('unregister',loadDestinations)
for(const [name,c] of Object.entries(chains))chain.add(new Option(c.name,name))
function changeChain(){
  $('flip').disabled=sol()
  $('oneWay').hidden=!sol()
  $('flip').title=sol()?'Solana is available only as a sending network':'Send from Sui'
  token.replaceChildren(...Object.keys(chains[chain.value].tokens).map(t=>new Option(t,t)))
  $('gas').textContent=token.value
  amount.value=''
  $('provider').hidden=sol() || sources.size<2
  $('solWallet').hidden=!sol()
  if(sol() && !account)$('solWallet').value=new URLSearchParams(location.search).get('treeWallet')==='metamask' || metaWallet()?'metamask':solProviders().solflare && !solProviders().phantom?'solflare':'phantom'
  if(account && solConnected!==sol())disconnect()
  else refresh()
}
chain.onchange=changeChain
token.onchange=()=>{amount.value='';refresh()}
amount.oninput=recipient.oninput=()=>refresh()
$('refresh').onclick=()=>refresh()
function rate(){
  if(!current) return
  const price=current.q.expectedAmountOut/Number(amount.value)
  $('rate').textContent=inverse?'1 SUI ≈ '+format(1/price)+' '+token.value:'1 '+token.value+' ≈ '+format(price)+' SUI'
}
$('rate').onclick=()=>{inverse=!inverse;rate()}
const limits={SOL:"0.2",ETH:'0.01',WETH:'0.01',BNB:'0.05',AVAX:'3',POL:'300',USDC:'10',USDT:'10',USDG:'10'}
const asset=()=>chains[chain.value].tokens[token.value]
const isNative=()=>asset().address===ZeroAddress
const isBlink=(network=chain.value)=>['bsc','robinhood'].includes(network)
const cap=()=>parseUnits(limits[token.value],asset().decimals)
const limit=()=>limits[token.value]+' '+token.value
function updateAction(){
  $('limit').textContent=limit()
  const dest=recipient.value.trim()
  const readyAddress=account&&validSui(dest)
  $('addresses').hidden=!readyAddress
  $('addresses').textContent=readyAddress?'From '+account+'\nTo '+dest:''
  $('warning').hidden=!readyAddress
  $('warning').textContent=!sol()&&!isNative()?'If needed, approve only '+amount.value+' '+token.value+' in your wallet. Then check the new quote and tap Swap.':'Verify the recipient before signing.'
  action.disabled=busy || Boolean(account && !current?.bound)
  if(busy)action.textContent=account?'Preparing swap…':'Connecting…'
  else if(!account)action.textContent='Connect Wallet'
  else if(!amount.value)action.textContent='Enter '+token.value+' amount'
  else if(Number(amount.value)>Number(limits[token.value]))action.textContent='Limit is '+limit()
  else if(!readyAddress)action.textContent='Enter a Sui address'
  else if(!current?.bound)action.textContent=note.textContent.startsWith('Checking')?'Getting quote…':'Check amount or refresh'
  else action.textContent='Swap '+token.value+' for SUI'
  $('disconnect').hidden=!account
  $('disconnect').textContent=account?'Disconnect '+account.slice(0,6)+'…'+account.slice(-4):'Disconnect wallet'
  $('solWallet').disabled=$('provider').disabled=!!account
}
function refresh(){
  const id=++revision
  clearTimeout(timer); clearTimeout(expiry)
  current=null
  $('output').textContent='0'
  $('details').hidden=true
  note.textContent=''
  updateAction()
  const fromChain=chain.value, symbol=token.value, dest=recipient.value.trim()
  const {address,decimals}=chains[fromChain].tokens[symbol]
  if(dest && !validSui(dest)){note.textContent='Use a full Sui address with 64 hexadecimal digits after 0x.';return}
  if(!amount.value)return
  let units
  try{
    if(!/^\d*\.?\d+$/.test(amount.value)) throw Error()
    units=parseUnits(amount.value,decimals)
    if(units<=0n)throw Error()
  }catch{note.textContent='Enter a positive amount with up to '+decimals+' decimal places.';return}
  note.textContent='Checking live price…'
  updateAction()
  timer=setTimeout(async()=>{
    try{
      const blink=isBlink(fromChain)
      const bound=!!(account && dest && units<=cap())
      const quotes=await fetchQuote({
        fromChain,fromToken:address,amountIn64:units.toString(),toChain:'sui',toToken:sui,slippageBps:100,
        ...(bound?{swapperAddress:account,destinationAddress:dest}:{})
      },{referrers,blink,fastMctp:!blink,mctp:false,swift:false,wormhole:false,monoChain:false,gasless:false})
      if(id!==revision)return
      const q=quotes.find(q=>q.fromChain===fromChain && q.toChain==='sui' && q.toToken.contract===sui &&
        (fromChain==='solana'?q.fromToken.contract===address:q.fromToken.contract.toLowerCase()===address.toLowerCase()) && q.fromToken.symbol===symbol &&
        BigInt(q.effectiveAmountIn64)===units && q.referrerBps===10 && !q.gasless &&
        q.type===(blink?'BLINK':'FAST_MCTP') && q.expectedAmountOut>0 && q.minReceived>0 && q.minReceived<=q.expectedAmountOut)
      if(!q)throw Error('No matching quote with the Tree fee. Try another amount.')
      current={q,bound,account,dest,id,expires:Date.now()+30000}
      $('output').textContent=format(q.expectedAmountOut)
      $('route').textContent=blink?'Blink':'Fast MCTP'
      $('minimum').textContent=q.minReceived+' SUI'
      $('details').hidden=false
      rate()
      note.textContent=units>cap()?'Enter up to '+limit()+' for a live swap.':''
      updateAction()
      expiry=setTimeout(()=>{if(!busy && revision===id)refresh()},30000)
    }catch(err){
      if(id===revision){note.textContent=err.message||'Quote unavailable. Please retry.';updateAction()}
    }
  },420)
}
function connect(source,addr){
  account=sol()?new PublicKey(addr).toBase58():getAddress(addr)
  solConnected=sol()
  if(solConnected)source.on?.('accountChanged',disconnect)
  wallet=source
  if(!solConnected){
    wallet.on?.('accountsChanged',disconnect)
    wallet.on?.('chainChanged',networkChanged)
  }
  wallet.on?.('disconnect',disconnect)
  refresh()
}
function disconnect(){
  unsubscribeMeta?.()
  unsubscribeMeta=undefined
  if(solConnected){
    const remove=wallet?.off || wallet?.removeListener
    remove?.call(wallet,'accountChanged',disconnect)
    remove?.call(wallet,'disconnect',disconnect)
    solConnected=false
  }
  wallet?.removeListener?.('disconnect',disconnect)
  wallet?.removeListener?.('accountsChanged',disconnect)
  wallet?.removeListener?.('chainChanged',networkChanged)
  wallet=account=null
  refresh()
}
function networkChanged(){
  if(!busy)refresh()
}
$('disconnect').onclick=disconnect
function lock(value){
  busy=value
  $('controls').disabled=value
  updateAction()
}
function isMobileBrowser(){
  return navigator.userAgentData?.mobile || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1)
}
$('closeApps').onclick=()=>$('apps').close()
function openWalletLinks(){
  if(location.protocol!=='https:')throw Error('Open Tree on its HTTPS website to use mobile wallet links.')
  // Reconstruct the destination without arbitrary query strings, fragments or user input.
  const pair=chain.value+'-'+token.value
  const target=location.host+location.pathname+'?treePair='+encodeURIComponent(pair)
  $('metamask').hidden=false
  $('solflare').hidden=!sol()
  $('solflare').href='https://solflare.com/ul/v1/browse/'+encodeURIComponent('https://'+target)+'?ref='+encodeURIComponent(location.origin)
  $('metamask').href='https://link.metamask.io/dapp/'+target+(sol()?'&treeWallet=metamask':'')
  $('phantom').href='https://phantom.com/ul/browse/'+encodeURIComponent('https://'+target)+'?ref='+encodeURIComponent(location.origin)
  $('appPair').textContent=token.value+' on '+chains[chain.value].name+' → SUI'
  $('apps').showModal()
}
action.onclick=async()=>{
  if(busy)return
  if(account){
    if(!current?.bound || Date.now()>=current.expires){refresh();return}
    return submitSwap()
  }
  lock(true)
  try{
    if(sol()){
      if($('solWallet').value==='metamask')return await connectMetaMask()
      const source=solProviders()[$('solWallet').value]
      if(!source && isMobileBrowser())return openWalletLinks()
      if(!source?.connect)throw Error('Open this page in the selected wallet browser or install its extension.')
      const result=await source.connect()
      const key=source.publicKey || result?.publicKey
      if(!key)throw Error('No Solana account selected.')
      connect(source,key.toString())
      return
    }
    window.dispatchEvent(new Event('eip6963:requestProvider'))
    const source=sources.get($('provider').value)||window.ethereum||window.phantom?.ethereum
    if(!source && isMobileBrowser()){
      openWalletLinks()
      return
    }
    if(!source)throw Error('Open this page in a browser with MetaMask or another injected EVM wallet.')
    const [addr]=await source.request({method:'eth_requestAccounts'})
    connect(source,addr)
  }catch(err){note.textContent=err.message}
  finally{lock(false)}
}
async function submitSwap(){
  const order=current
  if(!order?.bound || busy)return
  lock(true)
  const network=chains[chain.value]
  const requireFresh=()=>{
    if(order.q.type!==(isBlink()?'BLINK':'FAST_MCTP') || order.q.fromChain!==chain.value || order.q.referrerBps!==10 ||
       (sol()?order.q.fromToken.contract!==asset().address:order.q.fromToken.contract.toLowerCase()!==asset().address.toLowerCase()) || order.q.toToken.contract!==sui ||
       order.dest!==recipient.value.trim() || !validSui(order.dest) ||
       BigInt(order.q.effectiveAmountIn64)>cap() || parseUnits(amount.value,asset().decimals)!==BigInt(order.q.effectiveAmountIn64) ||
       order!==current || order.account!==account || Date.now()>=order.expires)
      throw Error('Quote or wallet changed. Refresh and review again.')
  }
  const description=amount.value+' '+token.value+' on '+network.name+' → SUI'
  let sent=false
  try{
    requireFresh()
    let hash
    if(sol()){
      note.textContent='Preparing Solana mainnet transaction…'
      const rpc=new Connection('https://solana-rpc.publicnode.com','confirmed')
      // PublicNode accepts up to ten accounts per call. Preserve SDK lookup order.
      const lookup=rpc.getMultipleAccountsInfo.bind(rpc)
      rpc.getMultipleAccountsInfo=async(keys,config)=>{
        const batches=[]
        for(let i=0;i<keys.length;i+=10)batches.push(lookup(keys.slice(i,i+10),config))
        return (await Promise.all(batches)).flat()
      }
      const {instructions,lookupTables,signers}=await createSwapFromSolanaInstructions(order.q,account,order.dest,referrers,rpc)
      if(order.q.type==='FAST_MCTP'){
        // SDK 16.2.0 FastMctpOrderLedgerLayout. The CPI proxy preserves instruction data.
        const ledger=instructions.find(ix=>ix.programId.toBase58()===addresses.CPI_PROXY_PROGRAM_ID &&
          ix.keys[0]?.pubkey.toBase58()===addresses.FAST_MCTP_PROGRAM_ID && ix.data.length===180)
        const bytes=ledger && Buffer.from(ledger.data)
        if(!bytes || bytes.subarray(8,40).toString('hex')!==order.dest.slice(2).toLowerCase() ||
           bytes.subarray(135,167).toString('hex')!==suiReferrer.slice(2).toLowerCase() || bytes[167]!==10)
          throw Error('Could not verify the Fast MCTP recipient and fee. No transaction requested.')
      }
      const directUsdc=token.value==='USDC' && order.q.type==='FAST_MCTP'
      const {blockhash}=await rpc.getLatestBlockhash()
      requireFresh()
      if(!solConnected || wallet.publicKey?.toString()!==account || signers.length!==(directUsdc?1:0) || !instructions.length)
        throw Error('Check your Solana wallet and refresh the quote.')
      const message=MessageV0.compile({payerKey:new PublicKey(account),recentBlockhash:blockhash,instructions,addressLookupTableAccounts:lookupTables})
      const tx=new VersionedTransaction(message)
      // Mayan creates a fresh CCTP message account for a direct USDC order.
      // Only that account may partially sign. The connected wallet remains fee payer.
      if(message.header.numRequiredSignatures!==1+signers.length ||
         message.staticAccountKeys[0].toBase58()!==order.account ||
         (directUsdc && !message.staticAccountKeys[1].equals(signers[0].publicKey)) || tx.serialize().length>1232)throw Error('Unsupported Solana transaction. Refresh your quote.')
      if(directUsdc)tx.sign(signers)
      action.textContent='Waiting for wallet…'
      note.textContent='Review the swap in your Solana wallet.'
      if(wallet.signAndSendTransaction){
        const result=await wallet.signAndSendTransaction(tx,{skipPreflight:false,preflightCommitment:'confirmed'})
        hash=result?.signature || result
      }else{
        const original=message.serialize()
        const signed=await wallet.signTransaction(tx)
        if(!Buffer.from(original).equals(Buffer.from(signed.message.serialize())))throw Error('Wallet changed the transaction.')
        hash=await rpc.sendRawTransaction(signed.serialize(),{skipPreflight:false,preflightCommitment:'confirmed'})
      }
      if(typeof hash!=='string' || !/^[1-9A-HJ-NP-Za-km-z]{64,88}$/.test(hash))throw Error('Check wallet activity before retrying. No signature returned.')
    }else{
    const target='0x'+network.id.toString(16)
    if(Number(await wallet.request({method:'eth_chainId'}))!==network.id){
      action.textContent='Switch to '+network.name+' in wallet'
      await wallet.request({method:'wallet_switchEthereumChain',params:[{chainId:target}]})
    }
    action.textContent='Preparing swap…'
    const provider=new BrowserProvider(wallet)
    if(Number((await provider.getNetwork()).chainId)!==network.id)throw Error('Switch to '+network.name+' and retry.')
    requireFresh()
    const native=isNative(), blink=isBlink(), units=BigInt(order.q.effectiveAmountIn64)
    const forwarder=getAddress(addresses.MAYAN_FORWARDER_CONTRACT)
    const send=async(to,data,value,message)=>{
      const request={from:order.account,to,data,value:toQuantity(value),chainId:target}
      const gas=await provider.estimateGas(request)
      const [active]=await wallet.request({method:'eth_accounts'})
      if(!active || getAddress(active)!==order.account || Number(await wallet.request({method:'eth_chainId'}))!==network.id)
        throw Error('Reconnect your wallet on '+network.name+'.')
      requireFresh()
      action.textContent=to===targetContract?'Waiting for wallet…':'Approve '+token.value+' in wallet'
      note.textContent=message
      return wallet.request({method:'eth_sendTransaction',params:[{...request,gas:toQuantity(gas*110n/100n)}]})
    }
    note.textContent='Checking swap details…'
    const tx=await getSwapFromEvmTxPayload(order.q,order.account,order.dest,referrers,order.account,network.id,null,null,{evmProvider:provider,allowBlinkEvmDirectTransfer:false})
    requireFresh()
    const targetContract=getAddress(tx.to)
    // Blink validates the recipient, referrers and registered router in the signed order.
    if(targetContract===ZeroAddress || BigInt(tx.value??0)!==(native?units:0n) ||
       !tx.data?.startsWith('0x') || tx.data.length<10 ||
       (tx.chainId!=null && Number(tx.chainId)!==network.id) ||
       (!blink && (targetContract!==forwarder ||
        !tx.data.toLowerCase().includes(order.dest.slice(2).toLowerCase()) ||
        !tx.data.toLowerCase().includes(suiReferrer.slice(2).toLowerCase()))))
      throw Error('Unexpected swap details. No swap requested.')
    if(!native && !await isEvmSwapAllowanceEnough(order.q,order.account,provider)){
      requireFresh()
      const info=await getEvmSwapApproval(order.q,order.account,provider)
      if(!info || getAddress(info.spender)!==targetContract || getAddress(info.token)!==getAddress(asset().address) ||
        info.approveAmount!==units)throw Error('Unexpected approval details. No approval requested.')
      requireFresh()
      const data=new Interface(['function approve(address,uint256)']).encodeFunctionData('approve',[targetContract,units])
      const approval=await send(asset().address,data,0n,'Approve only '+amount.value+' '+token.value+' in your wallet.')
      const link=document.createElement('p')
      link.style.overflowWrap='anywhere'
      link.textContent=token.value+' approval on '+network.name+' · '+approval
      $('history').prepend(link)
      action.textContent='Waiting for approval…'
      note.textContent='Waiting for approval. The swap still needs your confirmation.'
      for(let i=0;i<45;i++){
        if(order!==current)return
        const receipt=await wallet.request({method:'eth_getTransactionReceipt',params:[approval]})
        if(receipt){
          if(Number(receipt.status)!==1)throw Error('Approval failed. No swap submitted.')
          link.textContent=token.value+' approved on '+network.name+' · Review the new quote to swap'
          refresh()
          return
        }
        await new Promise(resolve=>setTimeout(resolve,1500))
      }
      throw Error('Check approval in your wallet before retrying. No swap submitted.')
    }
    requireFresh()
    hash=await send(targetContract,tx.data,tx.value??0n,'Review the swap and gas in your wallet.')
    }
    if(!sol()&&!/^0x[0-9a-f]{64}$/i.test(hash))throw Error('Missing transaction hash. Check wallet activity before retrying.')
    sent=true
    amount.value=''
    refresh()
    showSubmission(hash,description,{from:token.value,to:'SUI',source:network.name,target:'Sui'})
  }catch(err){
    note.textContent=err.code===4001?'Cancelled in wallet.':err.code==='INSUFFICIENT_FUNDS'?'Check your token balance and keep gas funds on the selected network for gas.':err.shortMessage||err.message||'Swap interrupted. Check your wallet before retrying.'
  }finally{
    if(!sent && current===order){
      const message=note.textContent
      amount.value=''
      refresh()
      note.textContent=message
    }
    lock(false)
  }
}
const [requestedChain,requestedToken]=new URLSearchParams(location.search).get('treePair')?.split('-')||[]
const restore=Object.hasOwn(chains,requestedChain) && Object.hasOwn(chains[requestedChain].tokens,requestedToken)
if(restore)chain.value=requestedChain
changeChain()
if(restore)token.value=requestedToken

import {reversePanel} from './reverse.js'
import {listTokens} from "./tokens.js"
listTokens(chains,false)
const reverse=reversePanel({wallets,chains,referrers,sui,validSui,isBlink,format,styles:template.split('</style>')[0]+'</style>'})
const intro=['.bridgeIntro h1','.bridgeIntro>p','.bridgeHelp p','.bridgeTop strong'].map(s=>document.querySelector(s))
const original=intro.map(e=>e.textContent)
const outboundCopy=['Send from Sui','Send native SUI to 8 EVM networks.',
  'Keep SUI for gas. Use a receiving address you control on the selected network. Check the token and network before signing.',
  'Swap from SUI']
function direction(out){
  if(busy||reverse.busy()||$('apps').open||root.hidden===out)return
  if(out&&sol())return
  amount.value=recipient.value=''
  disconnect()
  reverse.reset()
  const target=document.querySelector('#reverse')
  const back=id=>target.shadowRoot.getElementById(id)
  if(out){
    back('toChain').value=chain.value
    back('toChain').onchange()
    back('toToken').value=token.value
    back('toToken').onchange()
  }else{
    chain.value=back('toChain').value
    changeChain()
    token.value=back('toToken').value
    refresh()
  }
  root.hidden=out
  target.hidden=!out
  const banner=document.querySelector('.livingBanner .livingScene')
  const visible=out?target:root
  banner.dataset.direction=out?'out':'in'
  banner.dataset.state=visible.shadowRoot.querySelector('.receipt')?.dataset.state||'idle'
  listTokens(chains,out)
  intro.forEach((e,i)=>e.textContent=(out?outboundCopy:original)[i])
  ;(out?back:$)('flip').focus({preventScroll:true})
}
$('flip').onclick=()=>direction(true)
document.querySelector('#reverse').shadowRoot.getElementById('flip').onclick=()=>direction(false)
