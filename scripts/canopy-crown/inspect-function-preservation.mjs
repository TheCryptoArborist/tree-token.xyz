import {SITE_ID,readToken} from '../treeforce-local/capture-production-inventory.mjs';
const r=await fetch(`https://api.netlify.com/api/v1/sites/${SITE_ID}/functions?filter=arcade-growth`,{headers:{Authorization:'Bearer '+readToken()}});if(!r.ok)throw Error('Function metadata HTTP '+r.status);const data=await r.json();
console.log(JSON.stringify(data,(k,v)=>/url|token|secret|environment/i.test(k)?'[omitted]':v));

for(const route of [`deploys/6b1abcb4f3db0ba3ad8f632f/functions/arcade-growth`,`sites/${SITE_ID}/functions/arcade-growth/download`]){
 const response=await fetch('https://api.netlify.com/api/v1/'+route,{headers:{Authorization:'Bearer '+readToken()},redirect:'manual'});
 console.log(JSON.stringify({route,status:response.status,type:response.headers.get('content-type'),redirect:response.headers.has('location')}));
}
