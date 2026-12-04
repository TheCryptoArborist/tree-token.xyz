import {test} from 'node:test';import assert from 'node:assert/strict';
import {projectSnapshots,BRANCH} from '../scripts/multichain/check-native-backup-inventory.mjs';
const entry={id:'snapshot-1',source_branch_id:BRANCH,manual:true,created_at:'2026-12-03T00:00:00Z',expires_at:null,timestamp:'2026-12-03T00:00:00Z'};
test('filters exact native branch and strips arbitrary metadata and credentials',()=>{
 const r=projectSnapshots({snapshots:[{...entry,metadata:{secret:'never-export'},connection_string:'never-export'},{...entry,source_branch_id:'production'}]});
 assert.equal(r.totalSnapshots,2);assert.equal(r.snapshots.length,1);assert(!JSON.stringify(r).includes('never-export'));assert.equal(r.coverageVerified,false);assert.equal(r.restoreVerified,false);
});
test('empty inventory does not claim backup coverage',()=>assert.deepEqual(projectSnapshots({snapshots:[]}).snapshots,[]));
test('malformed lists and matching records fail closed',()=>{for(const x of [{},{snapshots:null},{snapshots:[{...entry,id:'bad/id'}]},{snapshots:[{...entry,timestamp:'invalid'}]}])assert.throws(()=>projectSnapshots(x));});
import {projectBranchMapping} from '../scripts/multichain/check-native-backup-inventory.mjs';
import {inspectNativeDatabaseIdentity} from '../scripts/multichain/native-database-audit.mjs';
const conn='postgres://netlifydb_readonly:do-not-export@fixture.db.netlify.com/netlifydb';
const identity=inspectNativeDatabaseIdentity(conn).identity;
const native={branch_id:'br-test-native',connection_string:conn,metadata:{secret:'do-not-export'}};
test('binds listed identifier by exact database identity and strips credentials',()=>{
 const mapping=projectBranchMapping({branches:[native,{branch_id:'other',connection_string:'postgres://x:y@other.db.netlify.com/netlifydb'}]},{connection_string:conn},identity);
 assert.equal(mapping.listedBranchId,'br-test-native');assert(!JSON.stringify(mapping).includes('do-not-export'));
 assert.equal(projectSnapshots({snapshots:[{...entry,source_branch_id:'br-test-native'}]},mapping.sourceIds).snapshots.length,1);
});
test('missing, duplicate, wrong binding and owner connection fail closed',()=>{
 for(const branches of [[],[native,native]])assert.throws(()=>projectBranchMapping({branches},{connection_string:conn},identity));
 assert.throws(()=>projectBranchMapping({branches:[native]},{connection_string:conn},'wrong'));
 assert.throws(()=>projectBranchMapping({branches:[native]},{connection_string:conn.replace('netlifydb_readonly','netlifydb_owner')},identity));
});
