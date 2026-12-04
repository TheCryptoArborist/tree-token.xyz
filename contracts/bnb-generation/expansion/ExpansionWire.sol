// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;
/// @notice Expansion-only v4. A valid message does not establish who sent it.
library ExpansionWire {
    error InvalidWire();
    struct Message { uint8 kind; uint32 sui_eid; uint32 destination_eid; bytes32 registry; bytes32 collection; bytes32 original; bytes32 route; bytes32 peer; bytes32 media_hash; bytes32 image_hash; uint64 generation; bytes32 request; bytes32 recipient; }
    function validate(Message memory m) internal pure {
        if(m.kind<1||m.kind>4||m.sui_eid==0||m.destination_eid==0||m.sui_eid==m.destination_eid||m.generation==0||m.registry==0||m.collection==0||m.original==0||m.route==0||m.peer==0||m.media_hash==0||m.image_hash==0) revert InvalidWire();
        if(m.kind==1 ? (m.request!=0||m.recipient!=0) : (m.request==0||m.recipient==0)) revert InvalidWire();
    }
    function encode(Message memory m) internal pure returns(bytes memory) {
        validate(m); return abi.encodePacked(uint8(4), m.kind, m.sui_eid, m.destination_eid, m.registry, m.collection, m.original, m.route, m.peer, m.media_hash, m.image_hash, m.generation, m.request, m.recipient);
    }
    function decode(bytes calldata b) internal pure returns(Message memory m) {
        if(b.length!=306||uint8(b[0])!=4)revert InvalidWire();
        m.kind=uint8(b[1]); m.sui_eid=uint32(bytes4(b[2:6])); m.destination_eid=uint32(bytes4(b[6:10]));
        m.registry=bytes32(b[10:42]);
        m.collection=bytes32(b[42:74]);
        m.original=bytes32(b[74:106]);
        m.route=bytes32(b[106:138]);
        m.peer=bytes32(b[138:170]);
        m.media_hash=bytes32(b[170:202]);
        m.image_hash=bytes32(b[202:234]);
        m.generation=uint64(bytes8(b[234:242])); m.request=bytes32(b[242:274]); m.recipient=bytes32(b[274:306]);
        validate(m);
    }
}
