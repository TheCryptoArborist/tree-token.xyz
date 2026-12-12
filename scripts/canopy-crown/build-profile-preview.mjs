import fs from 'node:fs';
const out = 'production/canopy-profile-review';
fs.mkdirSync(out, { recursive: true });
let html = fs.readFileSync('production/canopy-profile-baseline/index.html', 'utf8');
html = html.replace('/scripts/tree-profile-studio-v20.js', '/canopy-profile-review/studio.mjs').replace('<main>', '<main><p role="note">Canopy Crown integration preview · no rewards issued</p>');
fs.writeFileSync(out + '/index.html', html);
let js = fs.readFileSync('production/canopy-profile-baseline/studio.mjs', 'utf8');
js = js.replaceAll("from './", "from '/scripts/").replace("'/scripts/profile-studio-access-v4.js'", "'/scripts/canopy-crown/profile-studio-access.mjs'");
js = js.replace('renderNFTrees(state);if', 'renderNFTrees(state);renderCrown(state);if');
js = js.replace("if(choice?.monthKey||choice?.nftId)await access.refresh();", "if(choice?.monthKey||choice?.nftId||choice?.crownId||$('border-theme').selectedOptions[0]?.dataset.crownId)await access.refresh();");
// Block export if refreshing ownership reset a selected reward frame.
js = js.replace('const choice=selectedChoice;try{', "const choice=selectedChoice, borderKey=$('border-theme').value;try{");
js = js.replace("if(selectedChoice!==choice||!access.allowed(choice||{}))", "if($('border-theme').value!==borderKey||selectedChoice!==choice||!access.allowed(choice||{}))");
js = js.replace("const file={autumn:", "const crown=access.state.crown?.find(c=>c.kind==='frame'&&c.id===key);if(key.includes(':')&&!crown){$('border-theme').value='gold';borderReady=true;draw();controls();return;}const file={autumn:");
js = js.replace('if(!file){borderReady', 'if(!file&&!crown){borderReady');
js = js.replace("await image('/assets/profile-studio/'+file+'.webp')", "await image(crown?crown.asset:'/assets/profile-studio/'+file+'.webp')");
js += `
function renderCrown(state){
 let section=$('studio-crown-rewards');
 if(!section){section=document.createElement('section');section.id='studio-crown-rewards';section.className='art-category';const title=document.createElement('h3');title.textContent='Canopy Crown ’89';const note=document.createElement('p');note.dataset.crownNote='';note.className='small';const gallery=document.createElement('div');gallery.className='art-gallery';section.append(title,note,gallery);$('art-gallery').append(section);}
 section.querySelector('[data-crown-note]').textContent=state.crownMessage;
 const gallery=section.querySelector('.art-gallery');gallery.replaceChildren();
 for(const [choice] of choiceButtons)if(choice.crownId)choiceButtons.delete(choice);
 for(const c of state.crown||[]){if(c.kind!=='badge')continue;const choice={name:c.label,url:c.asset,crownId:c.id,group:'Canopy Crown'};const b=document.createElement('button');b.className='art-choice';b.type='button';b.setAttribute('aria-label',c.label);b.setAttribute('aria-pressed',String(selectedChoice?.crownId===c.id));const img=document.createElement('img');img.src=c.asset;img.alt='';const label=document.createElement('span');label.textContent=c.label;const small=document.createElement('small');small.textContent='Earned';b.append(img,label,small);b.addEventListener('click',()=>selectArt(choice,b));gallery.append(b);choiceButtons.set(choice,b);}
 const select=$('border-theme'), selected=select.value;
 for(const option of [...select.options])if(option.dataset.crownId)option.remove();
 for(const c of state.crown||[]){if(c.kind!=='frame')continue;const option=new Option(c.label,c.id);option.dataset.crownId=c.id;select.add(option);}
 if([...select.options].some(o=>o.value===selected))select.value=selected;
 else if(selected.includes(':')){select.value='gold';borderVersion++;borderArt=null;borderPhotoClip=null;borderReady=true;draw();controls();}
}
`;
fs.writeFileSync(out + '/studio.mjs', js);
console.log('Built isolated /canopy-profile-review/ using published v20 Profile Studio.');
