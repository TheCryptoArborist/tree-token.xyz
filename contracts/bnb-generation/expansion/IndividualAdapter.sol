// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
import {IndividualPass} from './IndividualPass.sol';
import {ExpansionWire} from './ExpansionWire.sol';
import {Origin, MessagingParams, MessagingFee, MessagingReceipt, ILayerZeroEndpointV2} from '@layerzerolabs/lz-evm-protocol-v2/contracts/interfaces/ILayerZeroEndpointV2.sol';
import {ILayerZeroReceiver} from '@layerzerolabs/lz-evm-protocol-v2/contracts/interfaces/ILayerZeroReceiver.sol';
import {ReentrancyGuard} from '@openzeppelin/contracts/utils/ReentrancyGuard.sol';
/// Undeployed receive boundary. No sale or activation entry point.
contract IndividualAdapter is ILayerZeroReceiver, ReentrancyGuard {
    ILayerZeroEndpointV2 public immutable endpoint;
    uint32 public immutable suiEid;
    uint32 public immutable destinationEid;
    uint256 public immutable destinationChain;
    bytes32 public immutable suiPeer;
    bytes32 public immutable registry;
    bytes32 public immutable collectionTypeHash;
    bytes32 public immutable collectionPackage;
    address public immutable binder;
    IndividualPass public pass;
    mapping(bytes32 => bytes32) public delivered;
    error Invalid();
    event PassBound(address indexed pass);
    event MessageApplied(bytes32 indexed guid, bytes32 indexed original, uint64 generation, uint8 kind);
    constructor(address ep,uint32 source,uint32 destination,uint256 chain,bytes32 sourcePeer,bytes32 registryId,bytes32 typeHash,bytes32 packageId) {
        if(ep.code.length==0||source==0||destination==0||source==destination||chain!=block.chainid||sourcePeer==0||registryId==0||typeHash==0||packageId==0)revert Invalid();
        endpoint=ILayerZeroEndpointV2(ep);
        if(endpoint.eid()!=destination)revert Invalid();
        suiEid=source;destinationEid=destination;destinationChain=chain;suiPeer=sourcePeer;registry=registryId;collectionTypeHash=typeHash;collectionPackage=packageId;binder=msg.sender;
        endpoint.setDelegate(msg.sender);
    }
    function bindPass(IndividualPass p) external {
        if(msg.sender!=binder||address(pass)!=address(0)||address(p).code.length==0||p.adapter()!=address(this)||p.controller()!=binder||p.collection()!=collectionPackage)revert Invalid();
        pass=p;emit PassBound(address(p));
    }
    function allowInitializePath(Origin calldata origin) external view returns(bool){
        return origin.srcEid==suiEid&&origin.sender==suiPeer&&address(pass)!=address(0);
    }
    function nextNonce(uint32,bytes32) external pure returns(uint64){return 0;}
    function lzReceive(Origin calldata origin,bytes32 guid,bytes calldata message,address,bytes calldata) external payable nonReentrant {
        if(msg.sender!=address(endpoint)||origin.srcEid!=suiEid||origin.sender!=suiPeer||origin.nonce==0||guid==0||msg.value!=0||address(pass)==address(0)||block.chainid!=destinationChain)revert Invalid();
        ExpansionWire.Message memory m=ExpansionWire.decode(message);
        if(m.sui_eid!=suiEid||m.destination_eid!=destinationEid||m.registry!=registry||m.collection!=collectionTypeHash||m.peer!=bytes32(uint256(uint160(address(this)))))revert Invalid();
        IndividualPass.Original memory o=pass.allocation(m.original);
        if(o.phase==IndividualPass.Phase.Missing||m.route!=o.route||m.media_hash!=o.mediaHash||m.image_hash!=sha256(bytes(o.image)))revert Invalid();
        bytes32 digest=keccak256(message);
        if(delivered[guid]!=0&&delivered[guid]!=digest)revert Invalid();
        // Revalidate lifecycle even on retries, including after a newer generation.
        if(m.kind==1)pass.reserve(m.original,m.route,m.generation);
        else if(m.kind==3)pass.acknowledgeReturn(m.original,m.generation,m.request,m.recipient);
        else revert Invalid();
        delivered[guid]=digest;
        emit MessageApplied(guid,m.original,m.generation,m.kind);
    }
    /// Fixed payload derived from state; cannot invent a release recipient.
    function outboundPayload(bytes32 original,uint8 kind) public view returns(bytes memory){
        if(address(pass)==address(0))revert Invalid();
        IndividualPass.Original memory o=pass.allocation(original);
        if(kind==2){if(o.phase!=IndividualPass.Phase.Locked)revert Invalid();}
        else if(kind==4){if(o.phase!=IndividualPass.Phase.Retired)revert Invalid();}
        else revert Invalid();
        return ExpansionWire.encode(ExpansionWire.Message(kind,suiEid,destinationEid,registry,collectionTypeHash,original,o.route,bytes32(uint256(uint160(address(this)))),o.mediaHash,sha256(bytes(o.image)),o.generation,o.request,o.recipient));
    }
    event MessageSent(bytes32 indexed guid, bytes32 indexed original, uint8 kind);
    function receiveOptions() public pure returns(bytes memory){
        return abi.encodePacked(uint16(3),uint8(1),uint16(17),uint8(1),uint128(30_000_000));
    }
    function quote(bytes32 original,uint8 kind) external view returns(MessagingFee memory){
        MessagingFee memory fee=endpoint.quote(MessagingParams(suiEid,suiPeer,outboundPayload(original,kind),receiveOptions(),false),address(this));
        if(fee.nativeFee==0||fee.lzTokenFee!=0)revert Invalid();return fee;
    }
    /// Permissionless sponsorship/retry; no caller-supplied recipient or payload.
    function send(bytes32 original,uint8 kind) external payable nonReentrant returns(MessagingReceipt memory receipt){
        MessagingParams memory params=MessagingParams(suiEid,suiPeer,outboundPayload(original,kind),receiveOptions(),false);
        MessagingFee memory fee=endpoint.quote(params,address(this));
        if(fee.nativeFee==0||fee.lzTokenFee!=0||msg.value!=fee.nativeFee)revert Invalid();
        receipt=endpoint.send{value:msg.value}(params,msg.sender);
        if(receipt.guid==0||receipt.nonce==0||receipt.fee.lzTokenFee!=0||receipt.fee.nativeFee>msg.value)revert Invalid();
        emit MessageSent(receipt.guid,original,kind);
    }
}
