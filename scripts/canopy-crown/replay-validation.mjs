// Server-side replay boundary. The executor must run the pinned game in an
// isolated worker. A browser report, signed score, or event ledger is not one.
import { createHash } from 'node:crypto';
export const REPLAY_PROTOCOL = 'canopy-input-replay-v1';
const hex = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const integer = (value, min, max) => Number.isSafeInteger(value) && value >= min && value <= max;
const exact = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const deny = reason => ({valid: false, reason});
export const evidenceDigest = evidence => createHash('sha256').update(JSON.stringify(evidence)).digest('hex');

// Conservative transport/work budgets for this protocol candidate, not approved
// tournament duration rules. Do not open scoring until full-run sizes are measured.
export const REPLAY_LIMITS = Object.freeze({maxTicks: 216000, maxChanges: 8000, maxBytes: 240000, hz: 60});
export function inspectReplay(run, evidence, evidenceHash, profile) {
  if (!profile || profile.protocol !== REPLAY_PROTOCOL || !hex(profile.packageSha256) || !hex(profile.engineSha256))
    return deny('replay-profile-unavailable');
  if (!run.replay || run.replay.protocol !== profile.protocol || run.replay.packageSha256 !== profile.packageSha256 ||
      run.replay.engineSha256 !== profile.engineSha256 || !integer(run.replay.seed, 0, 0xffffffff))
    return deny('replay-ticket-mismatch');
  if (!exact(evidence, ['protocol','runId','eventId','packageSha256','seed','ticks','inputs']))
    return deny('input-replay-required');
  if (evidence.protocol !== profile.protocol || evidence.runId !== run.id || evidence.eventId !== run.eventId ||
      evidence.packageSha256 !== run.replay.packageSha256 || evidence.seed !== run.replay.seed)
    return deny('replay-binding-mismatch');
  const serialized = JSON.stringify(evidence);
  if (Buffer.byteLength(serialized) > REPLAY_LIMITS.maxBytes) return deny('replay-too-large');
  if (!hex(evidenceHash) || evidenceDigest(evidence) !== evidenceHash) return deny('evidence-hash-mismatch');
  if (!integer(evidence.ticks, 1, REPLAY_LIMITS.maxTicks) || !Array.isArray(evidence.inputs) ||
      evidence.inputs.length < 1 || evidence.inputs.length > REPLAY_LIMITS.maxChanges)
    return deny('replay-budget-exceeded');
  let previous = -1;
  for (const input of evidence.inputs) {
    // A change applies before a fixed simulation tick: horizontal axis, fire,
    // shield, auto-fire. No positions, kills, powerups, score or elapsed time.
    if (!Array.isArray(input) || input.length !== 5 || !integer(input[0], previous + 1, evidence.ticks - 1) ||
        !integer(input[1], -127, 127) || !input.slice(2).every(bit => bit === 0 || bit === 1))
      return deny('invalid-replay-input');
    previous = input[0];
  }
  if (evidence.inputs[0][0] !== 0) return deny('initial-input-required');
  return {valid: false, reason: 'authoritative-replay-required', admissible: true};
}

export function createReplayValidator({profile, executor} = {}) {
  // Copy configuration, so a later caller mutation cannot change the allowlist.
  const pinned = profile && Object.freeze({...profile});
  return async (run, evidence, evidenceHash) => {
    const check = inspectReplay(run, evidence, evidenceHash, pinned);
    if (!check.admissible) return check;
    if (!executor || executor.protocol !== pinned.protocol || executor.packageSha256 !== pinned.packageSha256 ||
        executor.engineSha256 !== pinned.engineSha256 || typeof executor.replay !== 'function')
      return deny('r25-replay-executor-unavailable');
    // No client score enters the worker. Work limits must be enforced by its
    // process supervisor; a Promise timeout alone cannot interrupt a stuck game.
    let result;
    try {
      result = await executor.replay(structuredClone({
        protocol: pinned.protocol, packageSha256: pinned.packageSha256,
        engineSha256: pinned.engineSha256, seed: run.replay.seed,
        hz: REPLAY_LIMITS.hz, maxTicks: evidence.ticks, inputs: evidence.inputs,
        startingLives: 3, continues: 0,
      }));
    } catch { return deny('replay-execution-failed'); }
    if (!exact(result, ['packageSha256','engineSha256','ticks','score','terminal','startingLives','continues','debug']) ||
        result.packageSha256 !== pinned.packageSha256 || result.engineSha256 !== pinned.engineSha256 ||
        result.ticks !== evidence.ticks || !integer(result.score, 0, Number.MAX_SAFE_INTEGER) ||
        !['game-over','campaign-complete'].includes(result.terminal) || result.startingLives !== 3 ||
        result.continues !== 0 || result.debug !== false) return deny('invalid-replay-result');
    return {valid: true, method: REPLAY_PROTOCOL, packageSha256: pinned.packageSha256,
      engineSha256: pinned.engineSha256, seed: run.replay.seed, ticks: result.ticks,
      eventId: run.eventId, runId: run.id, wallet: run.wallet, build: run.build,
      evidenceHash, startingLives: 3, continues: 0, debug: false,
      terminal: result.terminal, score: result.score};
  };
}
