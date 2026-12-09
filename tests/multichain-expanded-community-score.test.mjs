import test from 'node:test';import assert from 'node:assert/strict';
import fs from 'node:fs';import {createHash} from 'node:crypto';
import {validateRun,earnedBadges} from '../docs/multichain/generation-milestone/pass-expansion/community-score/upstream/rules.mjs';
import {expandedCommunityRunId} from '../scripts/multichain/expanded-community-score.mjs';
test('preserved native validation source matches inspected upstream hash',()=>{assert.equal(createHash('sha256').update(fs.readFileSync(new URL('../docs/multichain/generation-milestone/pass-expansion/community-score/upstream/rules.mjs',import.meta.url))).digest('hex'),'aff2a4c41ebc2e1313c73508165cde4e7c6a812b39f4fd5998a42579e94ca2a3');});
test('session UUID deterministically selects its own expanded run',()=>{assert.equal(expandedCommunityRunId('01234567-89ab-cdef-0123-456789abcdef'),'grove-0123456789abcdef0123456789abcdef');assert.throws(()=>expandedCommunityRunId('grove-other'));});
test('community validator keeps client score and derives native badges',()=>{const run=validateRun({runId:'grove-'+'a'.repeat(32),ranked:true,score:50000,kills:1});assert.equal(run.score,50000);assert.deepEqual(earnedBadges(run),['first-blight','canopy-ace']);});
