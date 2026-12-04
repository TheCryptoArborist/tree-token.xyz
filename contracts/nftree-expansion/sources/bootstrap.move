/// Undeployed singleton initialization. No inventory is admitted or deposited.
module nftree_expansion::bootstrap;
use nftree_expansion::{custody,transport::{Self,Bridge}};
use oapp::oapp::{Self,OApp,AdminCap as OAppAdminCap};
use endpoint_v2::{endpoint_v2::EndpointV2,messaging_channel::MessagingChannel};
use utils::bytes32::Bytes32;
use sui::event;
const DEV: address = @0x485953e2eadf4aa02af950cf8e914fbd2b67523385e73c36118341459d8d45c4;
const NFT_TYPE: vector<u8> = b"f6c6d439ea0da2f3e9ba79e4992a7a4c113215fbf54c442ac9020c315f953705::collection::NFT";
const EDeployer: u64 = 300;
const EDomain: u64 = 301;
const EState: u64 = 302;
const EPeer: u64 = 303;
public struct BOOTSTRAP has drop {}
/// Owned, non-store capability binds setup to this exact Bridge. The OApp admin
/// cannot be extracted to bypass one-time peer binding through this module.
public struct SetupCap has key {
 id: UID, bridge: ID, registry: ID, oapp: address, admin: OAppAdminCap,
 registered: bool, bound: bool,
}
public struct Created has copy,drop {registry: ID,bridge: ID,oapp: address,owner: address}
public struct Registered has copy,drop {bridge: ID,channel: address}
public struct Bound has copy,drop {bridge: ID,peer: Bytes32}
fun init(witness: BOOTSTRAP, ctx: &mut TxContext) {
 assert!(ctx.sender()==DEV,EDeployer);
 let (call_cap,admin,oapp)=oapp::new(&witness,ctx);
 let (r,cap)=custody::new_for_type(NFT_TYPE,ctx);
 let b=transport::new_for_oapp(&r,call_cap,oapp,ctx);
 let registry=object::id(&r);let bridge=object::id(&b);
 let setup=SetupCap{id:object::new(ctx),bridge,registry,oapp,admin,registered:false,bound:false};
 event::emit(Created{registry,bridge,oapp,owner:DEV});
 custody::publish(r,cap,DEV);transport::publish(b);transfer::transfer(setup,DEV);
}
fun check(s: &SetupCap,b: &Bridge) {
 assert!(s.bridge==object::id(b)&&s.registry==transport::registry_id(b)&&s.oapp==transport::oapp_address(b),EDomain)
}
public fun register(b: &Bridge,s: &mut SetupCap,e: &mut EndpointV2,ctx: &mut TxContext) {
 check(s,b);assert!(!s.registered&&!s.bound,EState);assert!(e.eid()==30378,EDomain);
 let channel=transport::register(b,e,ctx);s.registered=true;event::emit(Registered{bridge:object::id(b),channel});
}
public fun bind(b: &Bridge,s: &mut SetupCap,o: &mut OApp,e: &EndpointV2,ch: &mut MessagingChannel,peer: Bytes32,ctx: &mut TxContext) {
 check(s,b);assert!(s.registered&&!s.bound,EState);
 assert!(object::id_address(o)==s.oapp&&e.eid()==30378,EDomain);assert!(!peer.is_zero(),EPeer);
 // BNB peer must be the canonical left-padded 20-byte address.
 let bytes=peer.to_bytes();let mut i=0;while (i < 12){assert!(bytes[i]==0,EPeer);i=i+1};
 o.set_peer(&s.admin,e,ch,30102,peer,ctx);s.bound=true;
 event::emit(Bound{bridge:object::id(b),peer});
}
public fun state(s: &SetupCap): (bool,bool) {(s.registered,s.bound)}
#[test_only]
public fun init_for_testing(ctx: &mut TxContext) {init(BOOTSTRAP{},ctx)}
