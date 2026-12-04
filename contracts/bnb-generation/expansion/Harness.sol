// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import './IndividualPass.sol';
// LOCAL TEST ONLY: deliberately unauthenticated adapter calls. Never deploy.
contract ExpansionHarness {
 function reserve(IndividualPass p,bytes32 n,bytes32 r,uint64 g) external {p.reserve(n,r,g);}
 function activate(IndividualPass p,bytes32 n,uint64 g,address to) external {p.activate(n,g,to);}
 function ack(IndividualPass p,bytes32 n,uint64 g,bytes32 q,bytes32 to) external {p.acknowledgeReturn(n,g,q,to);}
}
