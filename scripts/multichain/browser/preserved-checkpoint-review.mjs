import {createNativeBnbReviewOptions} from './bnb-native-host-options.mjs';
import {mountConnectedCheckpointReview} from './connected-checkpoint-review.mjs';
// Counter comes only from authenticated server bootstrap, never a browser prop.
export function PreservedCheckpointReview({React,props,kit}){
 const root=React.useRef(null),latest=React.useRef(props),epoch=React.useRef(0);
 if(latest.current.session!==props.session||latest.current.run!==props.run)epoch.current++;
 latest.current=props;
 React.useEffect(()=>{
  if(!props.run){root.current.textContent='An interrupted run is required for this review.';return;}
  let controls;
  try{
   const options=createNativeBnbReviewOptions({kit,getNativeSession:()=>latest.current.session,getSessionEpoch:()=>epoch.current,origin:window.location.origin});
   controls=mountConnectedCheckpointReview({...options,root:root.current,getSnapshot:()=>latest.current.run});
  }catch{root.current.textContent='Checkpoint review is unavailable for this session.';}
  return()=>controls?.destroy();
 },[kit,props.session,props.run]);
 React.useEffect(()=>()=>{epoch.current++;latest.current={};},[]);
 return React.createElement('section',{'aria-label':'Interrupted run review candidate'},React.createElement('div',{ref:root}),React.createElement('button',{type:'button',onClick:props.onClose},'Close checkpoint review'));
}
