import {SITE_ID,readToken} from '../treeforce-local/capture-production-inventory.mjs';
const r=await fetch(`https://api.netlify.com/api/v1/sites/${SITE_ID}/functions?filter=arcade-growth`,{headers:{Authorization:'Bearer '+readToken()}});if(!r.ok)throw Error('Function metadata HTTP '+r.status);const data=await r.json();
console.log(JSON.stringify(data,(k,v)=>/url|token|secret|environment/i.test(k)?'[omitted]':v));
