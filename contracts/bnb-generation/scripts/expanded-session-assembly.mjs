// No published handler imports this factory. Same-database auth is mandatory.
import {createExpandedReviewAssembly} from './expanded-review-assembly.mjs';
import {createExpandedExistingAuth} from '../../../scripts/multichain/expanded-existing-auth.mjs';
import {createExpandedSessionCoordinator} from '../../../scripts/multichain/expanded-session-coordinator.mjs';
import {createExpandedResultRecovery} from '../../../scripts/multichain/expanded-result-recovery.mjs';
import {createExpandedSessionHttp} from '../../../scripts/multichain/expanded-session-http.mjs';
export function createExpandedSessionAssembly({pool,binding,bnbDeployment,suiDeployment,requestBnb,querySui,admit}){
 const auth=createExpandedExistingAuth(pool);
 const review=createExpandedReviewAssembly({binding,bnbDeployment,suiDeployment,requestBnb,querySui,readSession:auth.readSession});
 const coordinator=createExpandedSessionCoordinator({pool,binding,review,lockCredential:auth.lockCredential});
 const recover=createExpandedResultRecovery({pool,binding,lockCredential:auth.lockCredential});
 return createExpandedSessionHttp({coordinator,admit,recover});
}

import {createExpandedGameBoundary} from '../../../scripts/multichain/expanded-game-boundary.mjs';
// Trusted game verifier is deliberately not supplied by the browser/HTTP handler.
export function createExpandedGameAssembly({pool,binding,bnbDeployment,suiDeployment,requestBnb,querySui,verifyAction}){
 const auth=createExpandedExistingAuth(pool);
 const review=createExpandedReviewAssembly({binding,bnbDeployment,suiDeployment,requestBnb,querySui,readSession:auth.readSession});
 return createExpandedGameBoundary({pool,binding,review,lockCredential:auth.lockCredential,verifyAction});
}

import {createExpandedCommunityScore} from '../../../scripts/multichain/expanded-community-score.mjs';
export function createExpandedCommunityAssembly({pool,binding,bnbDeployment,suiDeployment,requestBnb,querySui}){
 const auth=createExpandedExistingAuth(pool);
 const review=createExpandedReviewAssembly({binding,bnbDeployment,suiDeployment,requestBnb,querySui,readSession:auth.readSession});
 return createExpandedCommunityScore({pool,binding,review,lockCredential:auth.lockCredential});
}

import {createExpandedCommunityHttp} from '../../../scripts/multichain/expanded-community-http.mjs';
export function createExpandedCommunityHost({pool,binding,bnbDeployment,suiDeployment,requestBnb,querySui,admit}){
 const auth=createExpandedExistingAuth(pool);
 const review=createExpandedReviewAssembly({binding,bnbDeployment,suiDeployment,requestBnb,querySui,readSession:auth.readSession});
 const dependencies={pool,binding,review,lockCredential:auth.lockCredential};
 return createExpandedCommunityHttp({coordinator:createExpandedSessionCoordinator(dependencies),community:createExpandedCommunityScore(dependencies),admit});
}
