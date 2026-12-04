// Offline encoder, not a live deployment verifier or transaction builder.
import {bcs} from '@mysten/sui/bcs';
import {createHash} from 'node:crypto';
const U64_MAX=(1n<<64n)-1n;
const Executor=bcs.struct('ExecutorConfig',{max_message_size:bcs.u64(),executor:bcs.Address});
const Uln=bcs.struct('OAppUlnConfig',{use_default_confirmations:bcs.bool(),use_default_required_dvns:bcs.bool(),use_default_optional_dvns:bcs.bool(),uln_config:bcs.struct('UlnConfig',{confirmations:bcs.u64(),required_dvns:bcs.vector(bcs.Address),optional_dvns:bcs.vector(bcs.Address),optional_dvn_threshold:bcs.u8()})});
function requireThat(ok,message){if(!ok)throw Error(message);}
function shape(value,keys,label){requireThat(value&&Object.getPrototypeOf(value)===Object.prototype&&!Object.keys(value).some(k=>!keys.includes(k))&&keys.every(k=>Object.hasOwn(value,k)),`Invalid ${label} fields`);}
function address(value){requireThat(typeof value==='string'&&/^0x[0-9a-fA-F]{64}$/.test(value)&&!/^0x0{64}$/.test(value),'Expected nonzero full Sui address');return value.toLowerCase();}
function integer(value){requireThat(typeof value==='string'&&/^[1-9][0-9]*$/.test(value),'Expected positive canonical decimal u64 string');const n=BigInt(value);requireThat(n<=U64_MAX,'u64 overflow');return n;}
function dvns(values){requireThat(Array.isArray(values)&&values.length>=2&&values.length<=127,'Policy requires 2–127 required DVNs');const a=values.map(address).sort();requireThat(new Set(a).size===a.length,'Duplicate DVN');return a;}
const hex=bytes=>'0x'+Buffer.from(bytes).toString('hex');
const sha=bytes=>hex(createHash('sha256').update(bytes).digest());
function direction(value,policy){
 shape(value,['confirmations','requiredDvns'],'direction');shape(policy,['minConfirmations','requiredDvns'],'direction policy');
 const confirmations=integer(value.confirmations),floor=integer(policy.minConfirmations);
 requireThat(confirmations>=floor,'Insufficient confirmations');
 const required=dvns(value.requiredDvns),expected=dvns(policy.requiredDvns);
 requireThat(JSON.stringify(required)===JSON.stringify(expected),'Required DVNs differ from policy');
 return {use_default_confirmations:false,use_default_required_dvns:false,use_default_optional_dvns:false,uln_config:{confirmations:String(confirmations),required_dvns:required,optional_dvns:[],optional_dvn_threshold:0}};
}
export function encodeSecurityConfiguration(input,policy){
 shape(input,['library','executor','maxMessageSize','send','receive'],'configuration');
 shape(policy,['library','executor','maxMessageSize','send','receive'],'policy');
 const library=address(input.library),executor=address(input.executor);
 requireThat(library===address(policy.library)&&executor===address(policy.executor),'Library/executor differs from policy');
 const size=integer(input.maxMessageSize),limit=integer(policy.maxMessageSize);
 requireThat(size>=306n&&size<=limit,'Message size cannot carry v4 or exceeds policy');
 const execValue={max_message_size:String(size),executor},send=direction(input.send,policy.send),receive=direction(input.receive,policy.receive);
 const encoded=[Executor.serialize(execValue).toBytes(),Uln.serialize(send).toBytes(),Uln.serialize(receive).toBytes()];
 requireThat(encoded.every(b=>b.length>0&&b.length<=4096),'Bootstrap config size limit');
 // Matches bootstrap::configure: BCS(address) || BCS(vector<u8>) for each config.
 const preimage=Buffer.concat([bcs.Address.serialize(library).toBytes(),...encoded.map(bytes=>bcs.vector(bcs.u8()).serialize(Array.from(bytes)).toBytes())]);
 return {schema:'tree-expansion-security.v1',destinationEid:30102,library,executor,
  decoded:{executor:execValue,send,receive},calls:encoded.map((b,i)=>({configType:i+1,bytes:hex(b)})),
  configHash:sha(preimage),liveVerified:false,transactionBuilt:false};
}
