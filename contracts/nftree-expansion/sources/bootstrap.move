/// Undeployed singleton initialization. No inventory is admitted or deposited.
module nftree_expansion::bootstrap;
use nftree_expansion::{custody,transport::{Self,Bridge}};
use oapp::oapp::{Self,OApp,AdminCap as OAppAdminCap};
use endpoint_v2::{endpoint_v2::EndpointV2,messaging_channel::MessagingChannel};
use utils::bytes32::Bytes32;
use sui::{event, clock::Clock};
use std::{hash,bcs};
use oapp::endpoint_calls;
use call::call::{Call,Void};
use endpoint_v2::message_lib_set_config::SetConfigParam;
use nftree_expansion::custody::Registry;
const DEV: address = @0x485953e2eadf4aa02af950cf8e914fbd2b67523385e73c36118341459d8d45c4;
const NFT_TYPE: vector<u8> = b"f6c6d439ea0da2f3e9ba79e4992a7a4c113215fbf54c442ac9020c315f953705::collection::NFT";
const EDeployer: u64 = 300;
const EDomain: u64 = 301;
const EState: u64 = 302;
const EPeer: u64 = 303;
const EConfig: u64 = 304;
public struct BOOTSTRAP has drop {}
/// Owned, non-store capability binds setup to this exact Bridge. The OApp admin
/// cannot be extracted to bypass one-time peer binding through this module.
public struct SetupCap has key {
 id: UID, bridge: ID, registry: ID, oapp: address, admin: OAppAdminCap,
 registered: bool, bound: bool, configured: bool, config_hash: vector<u8>,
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
 let setup=SetupCap{id:object::new(ctx),bridge,registry,oapp,admin,registered:false,bound:false,configured:false,config_hash:vector[]};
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
 check(s,b);assert!(s.registered&&s.configured&&!s.bound,EState);
 assert!(object::id_address(o)==s.oapp&&e.eid()==30378,EDomain);assert!(!peer.is_zero(),EPeer);
 // BNB peer must be the canonical left-padded 20-byte address.
 let bytes=peer.to_bytes();let mut i=0;while (i < 12){assert!(bytes[i]==0,EPeer);i=i+1};
 o.set_peer(&s.admin,e,ch,30102,peer,ctx);s.bound=true;
 event::emit(Bound{bridge:object::id(b),peer});
}
public fun state(s: &SetupCap): (bool,bool) {(s.registered,s.bound)}
#[test_only]
public fun init_for_testing(ctx: &mut TxContext) {init(BOOTSTRAP{},ctx)}

public struct Configured has copy,drop {bridge: ID, library: address, digest: vector<u8>}
public struct SetupTransferred has copy,drop {bridge: ID, recipient: address}
/// One-time pre-inventory ULN302 configuration. Library validates config bytes;
/// these calls have no drop/store abilities, so all must execute in this PTB.
public fun configure(b: &Bridge,s: &mut SetupCap,r: &Registry,o: &OApp,e: &mut EndpointV2,clock: &Clock,library: address,executor: vector<u8>,send_uln: vector<u8>,receive_uln: vector<u8>,ctx: &mut TxContext): (Call<SetConfigParam,Void>,Call<SetConfigParam,Void>,Call<SetConfigParam,Void>) {
 check(s,b);
 assert!(s.registered&&!s.configured&&!s.bound,EState);
 assert!(object::id(r)==s.registry&&custody::paused(r)&&custody::admitted_count(r)==0&&object::id_address(o)==s.oapp&&e.eid()==30378,EDomain);
 assert!(library!=@0x0&&executor.length()>0&&executor.length()<=4096&&send_uln.length()>0&&send_uln.length()<=4096&&receive_uln.length()>0&&receive_uln.length()<=4096,EConfig);
 endpoint_calls::set_send_library(o,&s.admin,e,30102,library);
 endpoint_calls::set_receive_library(o,&s.admin,e,30102,library,0,clock);
 let mut preimage=bcs::to_bytes(&library);preimage.append(bcs::to_bytes(&executor));preimage.append(bcs::to_bytes(&send_uln));preimage.append(bcs::to_bytes(&receive_uln));
 s.config_hash=hash::sha2_256(preimage);s.configured=true;
 let a=endpoint_calls::set_config(o,&s.admin,e,library,30102,1,executor,ctx);
 let bcall=endpoint_calls::set_config(o,&s.admin,e,library,30102,2,send_uln,ctx);
 let c=endpoint_calls::set_config(o,&s.admin,e,library,30102,3,receive_uln,ctx);
 event::emit(Configured{bridge:object::id(b),library,digest:s.config_hash});(a,bcall,c)
}
public fun configuration(s: &SetupCap): (bool,vector<u8>) {(s.configured,s.config_hash)}
/// Voluntary handoff only; not lost-key recovery. Cannot change peer or flags.
public fun transfer_setup(b: &Bridge,s: SetupCap,r: &Registry,recipient: address) {
 check(&s,b);assert!(object::id(r)==s.registry&&custody::paused(r)&&custody::admitted_count(r)==0,EDomain);
 assert!(recipient!=@0x0,EConfig);event::emit(SetupTransferred{bridge:object::id(b),recipient});transfer::transfer(s,recipient)
}
