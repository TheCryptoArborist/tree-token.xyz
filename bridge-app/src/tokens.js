import SUI from './tokens/SUI.png'
import USDC from './tokens/USDC.png'
import ETH from './tokens/ETH.png'
import SOL from './tokens/SOL.png'
import USDT from './tokens/USDT.png'
import AVAX from './tokens/AVAX.png'
import POL from './tokens/POL.png'
import BNB from './tokens/BNB.png'
import WETH from './tokens/WETH.png'
import USDG from './tokens/USDG.png'

const icons={SUI,USDC,ETH,SOL,USDT,AVAX,POL,BNB,WETH,USDG}
export function logo(symbol){
  if(!Object.hasOwn(icons,symbol))return null
  const img=document.createElement('img')
  img.src=icons[symbol]
  img.alt=''
  img.className='coinIcon'
  img.width=img.height=28
  return img
}

export function listTokens(chains,out){
  const grid=document.querySelector('#bridgeTokens')
  const networks=Object.entries(chains).filter(([key])=>!out||key!=='solana')
  grid.replaceChildren()
  for(const symbol of Object.keys(icons)){
    const available=networks.filter(([,c])=>Object.hasOwn(c.tokens,symbol)).map(([,c])=>c.name)
    if(!available.length)continue
    const item=document.createElement('li')
    item.title=available.join(', ')
    item.append(logo(symbol),symbol)
    grid.append(item)
  }
  document.querySelector('#treeNext').hidden=out
}
