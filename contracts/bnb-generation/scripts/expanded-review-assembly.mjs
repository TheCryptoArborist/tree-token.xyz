// Source-only composition: actual BNB and Sui readers, no gameplay or storage grant.
import {createExpandedBnbReader} from './expanded-pass-reader.mjs';
import {createExpandedSuiReader} from '../../../scripts/multichain/expanded-sui-reader.mjs';
import {createExpandedPassReview} from '../../../scripts/multichain/expanded-pass-review.mjs';
export function createExpandedReviewAssembly({binding,bnbDeployment,suiDeployment,requestBnb,querySui,readSession,clock=Date.now,timeoutMs=4500}){
 // Fail during setup rather than accepting independently configured reader domains.
 for(const key of ['pass','adapter','registry','collectionHash']){
  if(binding?.[key]!==bnbDeployment?.[key])throw Error('expanded-deployment-mismatch');
 }
 if(binding?.registry!==suiDeployment?.registry||bnbDeployment?.suiPeer!==suiDeployment?.package||bnbDeployment?.collectionPackage!=='0xf6c6d439ea0da2f3e9ba79e4992a7a4c113215fbf54c442ac9020c315f953705')throw Error('expanded-deployment-mismatch');
 const readBnb=createExpandedBnbReader({deployment:bnbDeployment,request:requestBnb,clock,timeoutMs});
 const readSui=createExpandedSuiReader({deployment:suiDeployment,query:querySui,clock,timeoutMs});
 return createExpandedPassReview({binding,readBnb,readSui,readSession,clock,timeoutMs});
}
