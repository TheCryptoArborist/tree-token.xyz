import {createInterruptedBnbCheckpointController} from './interrupted-bnb-checkpoint-controller.mjs';
// Review-only controls. No checkout, signer, scene callback or production mount.
export function mountInterruptedBnbCheckpointControls({root,enabled=false,...options}){
 if(typeof enabled!=='boolean')throw Error('explicit-checkpoint-controls-policy-required');
 if(!enabled)return Object.freeze({refresh:()=>{},destroy:()=>{}});
 const doc=root.ownerDocument,section=doc.createElement('section'),heading=doc.createElement('h3'),status=doc.createElement('p'),notice=doc.createElement('p');
 heading.textContent='Review interrupted run';status.setAttribute('role','status');status.setAttribute('aria-live','polite');
 notice.textContent='This saves your interrupted run for a BNB review. It does not request a wallet signature, take payment or resume the game.';
 const save=doc.createElement('button'),retry=doc.createElement('button'),cancel=doc.createElement('button');
 for(const b of [save,retry,cancel])b.type='button';
 save.textContent='Save run for review';retry.textContent='Retry review';cancel.textContent='Cancel review';
 section.append(heading,notice,status,save,retry,cancel);root.append(section);
 let controller,disposed=false,failed=false;
 const messages={idle:'Ready to save this interrupted run.',saving:'Saving the run and checking review access…',context:'Checking review access…',ready:'Run saved and review access checked. No payment was taken and the game has not resumed.',
  'review-required':'The review could not finish. Retry uses the same interrupted run. Do not pay again.',cancelled:'Review cancelled. A run already saved on the server is not undone.'};
 const render=()=>{
  if(disposed)return;
  const phase=failed?'unavailable':controller?.state().phase??'idle',busy=['saving','context'].includes(phase);
  status.textContent=messages[phase]??'Review is unavailable for this session.';
  section.setAttribute('aria-busy',String(busy));save.disabled=phase!=='idle';retry.disabled=phase!=='review-required';cancel.disabled=phase==='cancelled'||failed;
 };
 try{
  controller=createInterruptedBnbCheckpointController({...options,enabled:true,subscribeChanges:listener=>options.subscribeChanges(()=>{listener();render();})});
 }catch{failed=true;}
 const act=async retrying=>{
  if(disposed||failed)return;
  try{const pending=retrying?controller.retry():controller.prepare();render();await pending;}catch{/* Only fixed, non-sensitive status text is rendered. */}
  render();
 };
 const start=()=>{void act(false);},again=()=>{void act(true);},stop=()=>{controller?.destroy();render();};
 save.addEventListener('click',start);retry.addEventListener('click',again);cancel.addEventListener('click',stop);render();
 return Object.freeze({refresh:render,destroy:()=>{if(disposed)return;disposed=true;controller?.destroy();save.removeEventListener('click',start);retry.removeEventListener('click',again);cancel.removeEventListener('click',stop);section.remove();}});
}
