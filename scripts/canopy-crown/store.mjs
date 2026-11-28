// A whole event transition, receipts and audit row commit in one database transaction.
// The version check serializes concurrent requests without losing unrelated progress.
export class CrownStore {
  constructor(rpc) {
    this.rpc = rpc;
  }
  async read() {
    return this.rpc("canopy_crown_read_v1", {});
  }
  async commit(previous, next, receipts, actor, action) {
    return this.rpc("canopy_crown_commit_v1", {
      p_expected_version: previous.version,
      p_state: next,
      p_receipts: receipts,
      p_actor: actor,
      p_action: action,
    });
  }
}
