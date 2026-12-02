import {createNativeBnbReviewOptions} from './bnb-native-host-options.mjs';
import {mountConnectedBnbRecovery} from './connected-bnb-recovery-mount.mjs';
// Disabled candidate entry; never starts a run or opens a payment checkout.
export function PreservedBnbRecoveryEntry({React,session,kit,blocked=false,enabled=false}){
 if(!enabled)return null;
 return React.createElement(Entry,{React,session,kit,blocked});
}
function Entry({React,session,kit,blocked}){
 const root=React.useRef(null),latest=React.useRef(session),epoch=React.useRef(0);
 if(latest.current!==session){latest.current=session;epoch.current++;}
 const [opened,setOpened]=React.useState(null),open=!!session&&opened===session&&!blocked;
 React.useEffect(()=>{
  if(!open)return;
  const options=createNativeBnbReviewOptions({kit,getNativeSession:()=>latest.current,getSessionEpoch:()=>epoch.current,origin:window.location.origin});
  const mount=mountConnectedBnbRecovery({...options,root:root.current});return()=>mount.destroy();
 },[open,kit,session]);
 React.useEffect(()=>{if(blocked)setOpened(null);},[blocked]);
 React.useEffect(()=>()=>{epoch.current++;latest.current=null;},[]);
 return React.createElement('div',{'aria-label':'BNB receipt recovery'},
  React.createElement('button',{type:'button',disabled:blocked||!session||session.expiresAt<=Date.now(),onClick:()=>setOpened(open?null:session),'aria-expanded':open},open?'Close receipt recovery':'Recover BNB payment'),
  open?React.createElement('div',{ref:root}):null);
}
