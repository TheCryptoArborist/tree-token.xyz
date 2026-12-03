// Disposable owner-privilege model. Never connect this helper to a hosted database.
import assert from 'node:assert/strict';
export async function checkObservedOwnerGuards({owner,checks}) {
 const db=await owner.connect();
 try {
  const memberships=(await db.query(`select parent.rolname as role,m.admin_option from pg_auth_members m
   join pg_roles parent on parent.oid=m.roleid join pg_roles child on child.oid=m.member
   where child.rolname=current_user order by parent.rolname`)).rows;
  assert.deepEqual(memberships,[{role:'neon_superuser',admin_option:false},{role:'netlifydb_readonly',admin_option:true}]);
  const guards=[
   ['arcade_continue_reservations_v2','reservation_immutable','sequence'],
   ['arcade_continue_resolutions_v2','resolution_immutable','payment_id'],
   ['arcade_native_checkpoints_v2','checkpoint_immutable','sequence'],
   ['arcade_native_sui_payments','native_evidence_immutable','received'],
  ];
  for(const [table,trigger,column] of guards){
   for(const sql of [`update private.${table} set ${column}=${column}`,`delete from private.${table}`,`truncate private.${table} cascade`]){
    await assert.rejects(db.query(sql),/immutable/);
   }
   // Explicitly demonstrate the owner boundary; transaction rollback restores it.
   await db.query('begin');
   await db.query(`alter table private.${table} disable trigger ${trigger}`);
   await db.query(`update private.${table} set ${column}=${column}`);
   await db.query('rollback');
   await assert.rejects(db.query(`delete from private.${table}`),/immutable/);
  }
  checks.push('PG18 BYPASSRLS owner ordinary update/delete/truncate rejected by all four history guards');
  checks.push('owner can disable history triggers; rolled-back DDL restores guards, proving owner is not an application sandbox');
  checks.push('observed direct membership and admin-option model matches hosted catalog; provider neon_superuser powers are not emulated');
 } finally {await db.query('rollback');db.release();}
}
