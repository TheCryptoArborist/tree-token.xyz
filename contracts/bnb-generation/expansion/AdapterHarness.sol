// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import './IndividualAdapter.sol';
/// TEST ONLY: arbitrary delivery, no real LayerZero validation.
contract EndpointFixture {
    uint32 public constant eid=30102;
    function setDelegate(address) external {}
    function deliver(IndividualAdapter a,Origin calldata o,bytes32 guid,bytes calldata message) external payable {
        a.lzReceive{value:msg.value}(o,guid,message,address(0),'');
    }
}
/// TEST ONLY: activation bypass for exercising redemption, never deploy.
contract AdapterFixture is IndividualAdapter {
    constructor(address ep,bytes32 peer,bytes32 r,bytes32 t,bytes32 p)
        IndividualAdapter(ep,30378,30102,56,peer,r,t,p) {}
    function activate(bytes32 n,uint64 g,address buyer) external {pass.activate(n,g,buyer);}
}
