/// Undeployed custody kernel. Transport transitions are package-only and have
/// no production caller yet. Do not publish or deposit into this prototype.
module nftree_expansion::custody;
use std::type_name::{Self, TypeName};
use sui::{table::{Self, Table}, dynamic_object_field as dof, event};
const EAdmin: u64 = 1;
const EDuplicate: u64 = 2;
const EType: u64 = 3;
const EState: u64 = 4;
const EMessage: u64 = 5;
const EPaused: u64 = 6;
const EInput: u64 = 7;
public struct AdminCap has key { id: UID, registry: ID }
public struct Registry has key {
    id: UID, collection: TypeName, originals: Table<ID, Allocation>, paused: bool,
}
public struct Allocation has store, drop {
    route: address, destination: u32, peer: address, media_hash: vector<u8>,
    generation: u64, phase: u8, announced: bool, ack_sent: bool,
    request: address, recipient: address,
}
public struct Changed has copy, drop { original: ID, generation: u64, phase: u8 }
public struct Admission has copy, drop { original: ID, route: address, destination: u32, peer: address, media_hash: vector<u8> }
public struct PauseChanged has copy, drop { registry: ID, paused: bool }
// No public constructor: the future transport initializer must create exactly
// one registry and pin its identity on every supported destination.
public(package) fun new<T: key + store>(ctx: &mut TxContext): (Registry, AdminCap) {
    let registry = Registry { id: object::new(ctx), collection: type_name::with_original_ids<T>(), originals: table::new(ctx), paused: true };
    let admin = AdminCap { id: object::new(ctx), registry: object::id(&registry) };
    (registry, admin)
}
fun authorize(r: &Registry, cap: &AdminCap) { assert!(cap.registry == object::id(r), EAdmin) }
public fun set_paused(r: &mut Registry, cap: &AdminCap, paused: bool) {
    authorize(r, cap); r.paused = paused;
    event::emit(PauseChanged { registry: object::id(r), paused });
}
/// Permanent identity admission, including after retirement. Metadata and route
/// cannot be overwritten. A different destination requires a reviewed migration.
public fun admit(r: &mut Registry, cap: &AdminCap, original: ID, route: address, destination: u32, peer: address, media_hash: vector<u8>) {
    authorize(r, cap);
    assert!(original.to_address() != @0x0 && route != @0x0 && destination > 0 && peer != @0x0 && media_hash.length() == 32, EInput);
    assert!(!table::contains(&r.originals, original), EDuplicate);
    event::emit(Admission { original, route, destination, peer, media_hash });
    table::add(&mut r.originals, original, Allocation { route, destination, peer, media_hash, generation: 0, phase: 0, announced: false, ack_sent: false, request: @0x0, recipient: @0x0 });
}
/// Future adapter must combine this with reserve send atomically.
public(package) fun fund<T: key + store>(r: &mut Registry, nft: T) {
    assert!(!r.paused, EPaused);
    assert!(type_name::with_original_ids<T>() == r.collection, EType);
    let original = object::id(&nft);
    assert!(table::contains(&r.originals, original), EInput);
    let a = table::borrow_mut(&mut r.originals, original);
    assert!(a.phase == 0 || a.phase == 3, EState);
    a.generation = a.generation + 1; a.phase = 1;
    a.announced = false; a.ack_sent = false; a.request = @0x0; a.recipient = @0x0;
    event::emit(Changed { original, generation: a.generation, phase: a.phase });
    dof::add(&mut r.id, original, nft);
}
/// Must only be called after a successful transport send in the same transaction.
public(package) fun announced(r: &mut Registry, original: ID, generation: u64) {
    assert!(!r.paused, EPaused);
    let a = table::borrow_mut(&mut r.originals, original);
    assert!(a.phase == 1 && a.generation == generation && !a.announced, EState);
    a.announced = true;
}
/// Authenticated return means destination already locked the pass. Release does
/// not free the allocation; even a returned NFT cannot be funded until burn proof.
public(package) fun release<T: key + store>(r: &mut Registry, original: ID, route: address, destination: u32, peer: address, generation: u64, request: address, recipient: address) {
    assert!(type_name::with_original_ids<T>() == r.collection, EType);
    let a = table::borrow_mut(&mut r.originals, original);
    validate(a, route, destination, peer, generation, request, recipient);
    assert!(a.announced, EState);
    if (a.phase == 2 || a.phase == 3) {
        assert!(a.request == request && a.recipient == recipient, EMessage);
        return
    };
    assert!(a.phase == 1, EState);
    a.phase = 2; a.request = request; a.recipient = recipient;
    let nft: T = dof::remove(&mut r.id, original);
    transfer::public_transfer(nft, recipient);
    event::emit(Changed { original, generation, phase: 2 });
}
fun validate(a: &Allocation, route: address, destination: u32, peer: address, generation: u64, request: address, recipient: address) {
    assert!(a.route == route && a.destination == destination && a.peer == peer && a.generation == generation && request != @0x0 && recipient != @0x0, EMessage);
}
public(package) fun acknowledged(r: &mut Registry, original: ID, generation: u64) {
    let a = table::borrow_mut(&mut r.originals, original);
    assert!(a.phase == 2 && a.generation == generation && !a.ack_sent, EState);
    a.ack_sent = true;
}
/// Only authenticated destination burn completion may retire this allocation.
public(package) fun complete(r: &mut Registry, original: ID, route: address, destination: u32, peer: address, generation: u64, request: address, recipient: address) {
    let a = table::borrow_mut(&mut r.originals, original);
    validate(a, route, destination, peer, generation, request, recipient);
    assert!((a.phase == 2 || a.phase == 3) && a.ack_sent, EState);
    assert!(a.request == request && a.recipient == recipient, EMessage);
    a.phase = 3;
    event::emit(Changed { original, generation, phase: 3 });
}
public fun state(r: &Registry, original: ID): (u64, u8, bool) {
    let a = table::borrow(&r.originals, original);
    (a.generation, a.phase, dof::exists(&r.id, original))
}
