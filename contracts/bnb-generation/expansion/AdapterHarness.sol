// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import './IndividualAdapter.sol';
import {MessagingParams, MessagingFee, MessagingReceipt} from '@layerzerolabs/lz-evm-protocol-v2/contracts/interfaces/ILayerZeroEndpointV2.sol';
/// TEST ONLY: arbitrary delivery, no real LayerZero validation.
contract EndpointFixture {
    uint32 public constant eid=30102;
    uint public mode;
    uint64 public sends;
    bytes public lastMessage;
    bytes32 public lastReceiver;
    address public lastRefund;
    function setMode(uint m) external {mode=m;}
    function quote(MessagingParams calldata,address) external view returns(MessagingFee memory){return MessagingFee(mode==1?0:100,mode==2?1:0);}
    function send(MessagingParams calldata p,address refund) external payable returns(MessagingReceipt memory){
        require(mode!=3);sends++;lastMessage=p.message;lastReceiver=p.receiver;lastRefund=refund;
        require(p.dstEid==30378&&!p.payInLzToken);
        return MessagingReceipt(mode==4?bytes32(0):bytes32(uint256(sends)),sends,MessagingFee(msg.value,0));
    }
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
