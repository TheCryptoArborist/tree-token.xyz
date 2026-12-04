/// Expansion-only wire v4. Parsing is NOT transport authentication.
module nftree_expansion::wire;
use sui::address;
const EInvalid: u64 = 100;
public struct Message has copy, drop, store { kind: u8, sui_eid: u32, destination_eid: u32, registry: address, collection: address, original: address, route: address, peer: address, media_hash: address, image_hash: address, generation: u64, request: address, recipient: address }
public fun new(kind: u8, sui_eid: u32, destination_eid: u32, registry: address, collection: address, original: address, route: address, peer: address, media_hash: address, image_hash: address, generation: u64, request: address, recipient: address): Message {
    let m = Message { kind, sui_eid, destination_eid, registry, collection, original, route, peer, media_hash, image_hash, generation, request, recipient }; validate(&m); m
}
fun validate(m: &Message) {
    assert!(m.kind >= 1 && m.kind <= 4 && m.sui_eid > 0 && m.destination_eid > 0 && m.sui_eid != m.destination_eid && m.generation > 0, EInvalid);
    assert!(m.registry != @0x0 && m.collection != @0x0 && m.original != @0x0 && m.route != @0x0 && m.peer != @0x0 && m.media_hash != @0x0 && m.image_hash != @0x0, EInvalid);
    if (m.kind == 1) { assert!(m.request == @0x0 && m.recipient == @0x0, EInvalid) }
    else { assert!(m.request != @0x0 && m.recipient != @0x0, EInvalid) };
}
public fun encode(m: &Message): vector<u8> {
    validate(m);
    let mut out = vector[4u8, m.kind];
    append_number(&mut out, m.sui_eid as u64, 4);
    append_number(&mut out, m.destination_eid as u64, 4);
    out.append(m.registry.to_bytes());
    out.append(m.collection.to_bytes());
    out.append(m.original.to_bytes());
    out.append(m.route.to_bytes());
    out.append(m.peer.to_bytes());
    out.append(m.media_hash.to_bytes());
    out.append(m.image_hash.to_bytes());
    append_number(&mut out, m.generation, 8);
    out.append(m.request.to_bytes()); out.append(m.recipient.to_bytes()); out
}
public fun decode(b: &vector<u8>): Message {
    assert!(b.length() == 306 && b[0] == 4, EInvalid);
    new(b[1], number(b, 2, 4) as u32, number(b, 6, 4) as u32,
        word(b, 10), word(b, 42), word(b, 74), word(b, 106), word(b, 138), word(b, 170), word(b, 202), number(b, 234, 8), word(b, 242), word(b, 274))
}
fun append_number(out: &mut vector<u8>, n: u64, bytes: u8) {
    let mut i = bytes;
    while (i > 0) { i = i - 1; out.push_back(((n >> (i * 8)) & 255) as u8) };
}
fun number(b: &vector<u8>, offset: u64, bytes: u64): u64 {
    let mut n = 0u64; let mut i = 0;
    while (i < bytes) { n = (n << 8) | (b[offset + i] as u64); i = i + 1 }; n
}
fun word(b: &vector<u8>, offset: u64): address {
    address::from_bytes(vector::tabulate!(32, |i| b[offset + i]))
}

public fun kind(m: &Message): u8 { m.kind }
public fun sui_eid(m: &Message): u32 { m.sui_eid }
public fun destination_eid(m: &Message): u32 { m.destination_eid }
public fun registry(m: &Message): address { m.registry }
public fun collection(m: &Message): address { m.collection }
public fun original(m: &Message): address { m.original }
public fun route(m: &Message): address { m.route }
public fun peer(m: &Message): address { m.peer }
public fun media_hash(m: &Message): address { m.media_hash }
public fun image_hash(m: &Message): address { m.image_hash }
public fun generation(m: &Message): u64 { m.generation }
public fun request(m: &Message): address { m.request }
public fun recipient(m: &Message): address { m.recipient }
