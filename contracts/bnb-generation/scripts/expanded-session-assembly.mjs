// No published handler imports this factory. Same-database auth is mandatory.
import {createExpandedReviewAssembly} from './expanded-review-assembly.mjs';
import {createExpandedExistingAuth} from '../../../scripts/multichain/expanded-existing-auth.mjs';
import {createExpandedSessionCoordinator} from '../../../scripts/multichain/expanded-session-coordinator.mjs';
import {createExpandedSessionHttp} from '../../../scripts/multichain/expanded-session-http.mjs';
export function createExpandedSessionAssembly({pool,binding,bnbDeployment,suiDeployment,requestBnb,querySui,admit}){
 const auth=createExpandedExistingAuth(pool);
 const review=createExpandedReviewAssembly({binding,bnbDeployment,suiDeployment,requestBnb,querySui,readSession:auth.readSession});
 const coordinator=createExpandedSessionCoordinator({pool,binding,review,lockCredential:auth.lockCredential});
 return createExpandedSessionHttp({coordinator,admit});
}
