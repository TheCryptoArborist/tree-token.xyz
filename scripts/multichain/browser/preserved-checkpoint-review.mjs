import {createNativeBnbReviewOptions} from './bnb-native-host-options.mjs';
import {mountInterruptedBnbCheckpointControls} from './interrupted-bnb-checkpoint-controls.mjs';
// Candidate boundary only. sequence is supplied by a reviewed server observation;
// never infer zero from a new browser session or from native snapshot fields.
export function PreservedCheckpointReview({React,props,kit,sequence}){
 const root=React.useRef(null),latest=React.useRef(props),epoch=React.useRef(0);
 if(latest.current.session!==props.session||latest.current.run!==props.run||latest.current.sequence!==sequence){epoch.current++;}
 latest.current={...props,sequence};
 const available=!!props.run&&Number.isSafeInteger(sequence)&&sequence>0&&sequence<=2147483647;
 React.useEffect(()=>{
  if(!available)return;
  let controls;
  try{
   const options=createNativeBnbReviewOptions({kit,getNativeSession:()=>latest.current.session,getSessionEpoch:()=>epoch.current,origin:window.location.origin});
   controls=mountInterruptedBnbCheckpointControls({...options,enabled:true,root:root.current,
    getInterruptedRun:()=>({nativeRunId:latest.current.session.runId,continuesUsed:latest.current.sequence-1,lives:0,snapshot:latest.current.run}),subscribeChanges:options.subscribeSui});
  }catch{root.current.textContent='Checkpoint review is unavailable for this session.';}
  return()=>controls?.destroy();
 },[available,kit,props.session,props.run,sequence]);
 React.useEffect(()=>()=>{epoch.current++;latest.current={};},[]);
 return React.createElement('section',{'aria-label':'Interrupted run review candidate'},
  !available?React.createElement('p',null,'Checkpoint review needs a verified continuation number. No request was sent.'):null,
  React.createElement('div',{ref:root}),React.createElement('button',{type:'button',onClick:props.onClose},'Close checkpoint review'));
}
