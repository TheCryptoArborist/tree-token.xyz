// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;
import {ERC721} from '@openzeppelin/contracts/token/ERC721/ERC721.sol';
import {Base64} from '@openzeppelin/contracts/utils/Base64.sol';
import {Strings} from '@openzeppelin/contracts/utils/Strings.sol';
/// @notice Undeployed allocation/metadata component. Not an authenticated bridge or sale.
contract IndividualPass is ERC721 {
    enum Phase { Missing, Admitted, Ready, Active, Locked, Retired }
    struct Original { bytes32 route; bytes32 mediaHash; string image; uint64 generation; Phase phase; bytes32 request; bytes32 recipient; }
    struct Token { bytes32 original; uint64 generation; }
    mapping(bytes32 => Original) private originals;
    mapping(uint256 => Token) public provenance;
    address public immutable controller;
    address public immutable adapter;
    bytes32 public immutable collection;
    bool public paused = true;
    error Invalid();
    event Admitted(bytes32 indexed original, bytes32 indexed route, bytes32 mediaHash, string image);
    event Transition(bytes32 indexed original, uint64 generation, Phase phase);
    event Paused(bool paused);
    constructor(address verifier, bytes32 collectionId) ERC721('NFTree Backed Game Pass Prototype','TREEIND') {
        if(verifier.code.length==0 || collectionId==0) revert Invalid();
        adapter=verifier; controller=msg.sender; collection=collectionId;
    }
    modifier onlyAdapter(){if(msg.sender!=adapter)revert Invalid();_;}
    function setPaused(bool value) external {if(msg.sender!=controller)revert Invalid();paused=value;emit Paused(value);}
    function admit(bytes32 original,bytes32 route,bytes32 mediaHash,string calldata image) external {
        if(msg.sender!=controller || original==0 || route==0 || mediaHash==0 || originals[original].phase!=Phase.Missing)revert Invalid();
        bytes memory uri=bytes(image);
        // Bounded, JSON-safe IPFS reference. CID/content verification remains an admission obligation.
        if(uri.length<8 || uri.length>200 || keccak256(bytes(image[:7]))!=keccak256('ipfs://'))revert Invalid();
        for(uint i=7;i<uri.length;i++){
            uint8 c=uint8(uri[i]);if(!((c>=48&&c<=57)||(c>=65&&c<=90)||(c>=97&&c<=122)||c==45||c==46||c==47||c==95))revert Invalid();
        }
        originals[original]=Original(route,mediaHash,image,0,Phase.Admitted,0,0);
        emit Admitted(original,route,mediaHash,image);
    }
    function reserve(bytes32 original,bytes32 route,uint64 generation) external onlyAdapter {
        Original storage o=originals[original];
        if(o.phase==Phase.Missing||o.route!=route||generation==0)revert Invalid();
        if(generation==o.generation)return; // Exact reserve retry never resets phase/lock.
        if(generation!=o.generation+1||(o.phase!=Phase.Admitted&&o.phase!=Phase.Retired))revert Invalid();
        o.generation=generation;o.phase=Phase.Ready;o.request=0;o.recipient=0;
        emit Transition(original,generation,o.phase);
    }
    function tokenId(bytes32 original,uint64 generation) public view returns(uint256){return uint256(keccak256(abi.encode(block.chainid,address(this),original,generation)));}
    function activate(bytes32 original,uint64 generation,address buyer) external onlyAdapter {
        Original storage o=originals[original];
        if(paused||o.phase!=Phase.Ready||o.generation!=generation||buyer==address(0))revert Invalid();
        uint256 id=tokenId(original,generation);o.phase=Phase.Active;provenance[id]=Token(original,generation);
        _safeMint(buyer,id);emit Transition(original,generation,o.phase);
    }
    function requestReturn(uint256 id,bytes32 suiRecipient) external returns(bytes32 request){
        Token memory t=provenance[id];Original storage o=originals[t.original];
        if(ownerOf(id)!=msg.sender||o.phase!=Phase.Active||o.generation!=t.generation||suiRecipient==0)revert Invalid();
        request=keccak256(abi.encode(block.chainid,address(this),o.route,t.original,t.generation,msg.sender,suiRecipient));
        o.phase=Phase.Locked;o.request=request;o.recipient=suiRecipient;
        emit Transition(t.original,t.generation,o.phase);
    }
    function acknowledgeReturn(bytes32 original,uint64 generation,bytes32 request,bytes32 recipient) external onlyAdapter {
        Original storage o=originals[original];
        if(o.generation!=generation||request==0||o.request!=request||o.recipient!=recipient)revert Invalid();
        if(o.phase==Phase.Retired)return;
        if(o.phase!=Phase.Locked)revert Invalid();
        o.phase=Phase.Retired;_burn(tokenId(original,generation));emit Transition(original,generation,o.phase);
    }
    function allocation(bytes32 original) external view returns(Original memory){return originals[original];}
    function tokenURI(uint256 id) public view override returns(string memory){
        _requireOwned(id);Token memory t=provenance[id];Original storage o=originals[t.original];
        return string.concat('data:application/json;base64,',Base64.encode(bytes(string.concat(
            '{"name":"NFTree-backed game pass","description":"Game pass backed by an original NFTree on Sui. No additional artwork rights.","image":"',o.image,
            '","external_url":"https://tree-token.xyz/play/","original_collection":"',Strings.toHexString(uint256(collection),32),
            '","original_object":"',Strings.toHexString(uint256(t.original),32),'","source_chain":"sui","destination_chain_id":',Strings.toString(block.chainid),
            ',"generation":',Strings.toString(t.generation),',"media_sha256":"',Strings.toHexString(uint256(o.mediaHash),32),'"}'
        ))));
    }
    function _update(address to,uint256 id,address auth) internal override returns(address){
        address from=_ownerOf(id);
        if(from!=address(0)&&to!=address(0)){
            Token memory t=provenance[id];Original storage o=originals[t.original];
            if(paused||o.phase!=Phase.Active||o.generation!=t.generation)revert Invalid();
        }
        return super._update(to,id,auth);
    }
}
