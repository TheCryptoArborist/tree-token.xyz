/// Undeployed authenticated transport. Bootstrap owns package-only creation.
module nftree_expansion::transport;
use nftree_expansion::{custody::{Self, Registry}, wire};
use call::{call::{Self, Call, Void}, call_cap::CallCap};
use oapp::oapp::OApp;
use endpoint_v2::{lz_receive::LzReceiveParam, endpoint_send::SendParam,
    endpoint_quote::QuoteParam, messaging_receipt::MessagingReceipt, messaging_fee::MessagingFee};
use sui::{table::{Self, Table}, coin::Coin, sui::SUI};
use std::hash;
const EDomain: u64 = 200;
const EDelivery: u64 = 201;
const EReplay: u64 = 202;
const EReceipt: u64 = 203;
const OPTIONS: vector<u8> = x"00030100110100000000000000000000000000030d40";
public struct Bridge has key {
    id: UID, registry: ID, oapp: address, cap: CallCap,
    delivered: Table<address, vector<u8>>,
}
/// Cannot be dropped/stored/transferred: send and checked completion must occur
/// in one PTB. Binding to the call prevents substituting a different receipt.
public struct Pending {
    bridge: ID, call: address, original: ID, generation: u64, kind: u8, budget: u64,
}
public(package) fun new(r: &Registry, cap: CallCap, oapp: &OApp, ctx: &mut TxContext): Bridge {
    new_for_oapp(r,cap,object::id_address(oapp),ctx)
}
public(package) fun new_for_oapp(r: &Registry, cap: CallCap, oapp: address, ctx: &mut TxContext): Bridge {
    Bridge { id: object::new(ctx), registry: object::id(r), oapp, cap, delivered: table::new(ctx) }
}
fun validate(b: &Bridge, r: &Registry, o: &OApp) {
    assert!(b.registry == object::id(r) && b.oapp == object::id_address(o), EDomain)
}
public fun receive<T: key + store>(b: &mut Bridge, r: &mut Registry, o: &OApp, incoming: Call<LzReceiveParam, Void>) {
    validate(b, r, o);
    // Pinned OApp checks endpoint caller, call-cap callee and configured peer.
    let param = o.lz_receive(&b.cap, incoming);
    let (src, sender, nonce, guid, message, _, _, value) = param.destroy();
    assert!(nonce > 0 && !guid.is_zero() && value.is_none(), EDelivery); value.destroy_none();
    let id = guid.to_address(); let digest = hash::sha2_256(message);
    if (table::contains(&b.delivered, id)) { assert!(*table::borrow(&b.delivered, id) == digest, EReplay) };
    // Do not bypass lifecycle checks on a previously delivered GUID.
    custody::receive_message<T>(r, src, sender.to_address(), &message);
    if (!table::contains(&b.delivered, id)) { table::add(&mut b.delivered, id, digest) };
}
fun checked_payload(b: &Bridge, r: &Registry, o: &OApp, original: ID, kind: u8): (vector<u8>, u32, u64) {
    validate(b, r, o);
    let bytes = custody::outbound(r, original, kind); let m = wire::decode(&bytes);
    assert!(o.get_peer(wire::destination_eid(&m)).to_address() == wire::peer(&m), EDomain);
    (bytes, wire::destination_eid(&m), wire::generation(&m))
}
public fun quote(b: &Bridge, r: &Registry, o: &OApp, original: ID, kind: u8, ctx: &mut TxContext): Call<QuoteParam, MessagingFee> {
    let (bytes, dst, _) = checked_payload(b,r,o,original,kind);
    o.quote(&b.cap, dst, bytes, OPTIONS, false, ctx)
}
public fun confirm_quote(b: &Bridge, r: &Registry, o: &OApp, c: Call<QuoteParam, MessagingFee>): (QuoteParam, MessagingFee) {
    validate(b,r,o); o.confirm_quote(&b.cap,c)
}
public fun deposit_and_send<T: key + store>(b: &Bridge, r: &mut Registry, o: &mut OApp, nft: T, fee: Coin<SUI>, ctx: &mut TxContext): (Call<SendParam, MessagingReceipt>, Pending) {
    validate(b,r,o); let original = object::id(&nft);
    custody::fund(r,nft); send(b,r,o,original,1,fee,ctx)
}
/// Permissionless retry/sponsorship with fixed identity, recipient and options.
public fun send(b: &Bridge, r: &Registry, o: &mut OApp, original: ID, kind: u8, fee: Coin<SUI>, ctx: &mut TxContext): (Call<SendParam, MessagingReceipt>, Pending) {
    let (bytes,dst,generation) = checked_payload(b,r,o,original,kind);
    let budget = fee.value(); assert!(budget > 0, EReceipt);
    let c = o.lz_send(&b.cap,dst,bytes,OPTIONS,fee,option::none(),option::some(ctx.sender()),ctx);
    let pending = Pending { bridge: object::id(b), call: call::id(&c), original, generation, kind, budget };
    (c,pending)
}
public fun confirm_send(b: &Bridge, r: &mut Registry, o: &mut OApp, c: Call<SendParam, MessagingReceipt>, pending: Pending): (SendParam, MessagingReceipt) {
    validate(b,r,o);
    let Pending { bridge, call, original, generation, kind, budget } = pending;
    assert!(bridge == object::id(b) && call == call::id(&c), EReceipt);
    let (param,receipt) = o.confirm_lz_send(&b.cap,c);
    assert!(!receipt.guid().is_zero() && receipt.nonce() > 0 && receipt.messaging_fee().zro_fee() == 0 && receipt.messaging_fee().native_fee() <= budget, EReceipt);
    custody::record_send(r,original,generation,kind);
    (param,receipt)
}
#[test_only]
public fun share_for_testing(b: Bridge) { transfer::share_object(b) }
#[test_only]
public fun register_for_testing(b: &Bridge, endpoint: &mut endpoint_v2::endpoint_v2::EndpointV2, ctx: &mut TxContext) {
    endpoint.register_oapp(&b.cap, vector[], ctx);
}

public(package) fun publish(b: Bridge) {transfer::share_object(b)}
public(package) fun register(b: &Bridge, endpoint: &mut endpoint_v2::endpoint_v2::EndpointV2, ctx: &mut TxContext): address {
    let info=nftree_expansion::receiver_metadata::encode(utils::package::original_package_of_type<Bridge>(),object::id_address(b),b.registry.to_address(),b.oapp);
    endpoint.register_oapp(&b.cap, info, ctx)
}
public fun registry_id(b: &Bridge): ID {b.registry}
public fun oapp_address(b: &Bridge): address {b.oapp}
