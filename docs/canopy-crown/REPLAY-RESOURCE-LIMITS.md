# Replay resource and input limits — draft

Measured December 6, 2026 (Central). These are engineering proposals, not tournament
rules or deployed enforcement. Official score acceptance remains disabled.

## Measured baseline

Three fresh Node 24.22.3 processes replayed the saved seed-123 campaign, each
reproducing the browser's tick 18,418 victory and 110,696-point terminal result.
The benchmark loads only inputs and derives the result; it does not load the
21.3 MB browser state trace or compare every intermediate state. Source:
[replay-cost-analysis-20261206.json](replay-cost-analysis-20261206.json).

| Measurement | Observed |
| --- | --- |
| End-to-end child process wall time | 1.08–1.32 seconds |
| Worker CPU time (all threads) | 1.57–1.77 seconds |
| Peak resident memory | 112.7–113.4 MiB |
| Simulation loop | 0.89–0.95 seconds |
| Input events | 61,394; maximum 4 in one tick |
| Input JSON size | 6,603,283 bytes (6.30 MiB) |
| Gzipped input size | 190,407 bytes (185.9 KiB) |
| Simulated gameplay | 306.97 seconds |

Run `node scripts/canopy-crown/benchmark-replay.mjs` to reproduce three cold
process samples; `--runs=1` through `--runs=10` controls sample count. Each result
must match the captured campaign and input hash. Measurements include diagnostic
fixture setup and retained presentation logs. They exclude network, queues,
database work, authentication and hosting overhead. CPU time can exceed elapsed
time because Node uses multiple threads. No performance threshold is asserted in
regression tests.

## Candidate limits to stress-test

| Boundary | Proposed initial ceiling | Basis / outstanding work |
| --- | --- | --- |
| Compressed input body | 1 MiB | About 5.5 times this fixture; check hosting ingress before choosing a transport. |
| Decoded input body | 16 MiB | About 2.5 times this fixture; enforce while decompressing, before JSON parsing. |
| Total events | 100,000 | Above this synthetic campaign; validate long normal attempts and accessibility/device patterns. |
| Events per simulation tick | 16 | Four times the fixture peak; preserve original event order and test mixed-device bursts. |
| Simulation ticks | 216,000 | Existing one-hour prototype ceiling; not a confirmed tournament attempt duration. |
| Worker wall time | 15 seconds | Local harness timeout; benchmark the actual host and adversarial cases. |
| V8 old-space heap | 256 MiB | Current benchmark flag; does not cap process RSS. |
| Total worker memory | 512 MiB | Proposed OS/container-enforced ceiling; native allocations must also count. |
| Concurrent jobs | 1 per allocated worker initially | Load-test the real queue/host before raising concurrency. |

These ceilings are independent: an attempt must satisfy every approved ceiling.
Neither gzip ratio nor a plausible score makes input safe. Tick order, integer
ranges, device ownership, allowed fields, duplicate/conflicting edges and finite
coordinates need strict validation. Reject data after the first terminal state;
never accept supplied scene clocks, scores, upgrades or state snapshots. Bind
inputs to a server-issued attempt, seed, complete pinned package and schema version.
A transport format may reduce JSON overhead, but must preserve ordered input
semantics; compact encoding is not yet designed or approved.

The pilot uses mouse/touch callbacks and full-width moves within a tick. Its
frequency and path are diagnostic evidence, not a definition of legal human
input. Define device semantics before using any rate limit to disqualify players.

## Enforcement still to build

The measurement harness bounds decompression, scheduler ticks, V8 old-space and
child runtime. It reads a trusted repository fixture. It is **not** an upload
validator, memory sandbox or production worker; it has normal filesystem/network
access, and its timeout is not an OS CPU quota.

The candidate input-envelope validator is now implemented and tested (below).
Candidate stateful sequence checks are also implemented (below). Next build an
isolated worker with enforced CPU/RSS/network/filesystem constraints. Cover oversized
compressed/decoded bodies, malformed events, dense bursts, maximum-duration
nonterminal traces, hostile seeds, cancellation, queue overload and worker kills.
Keep worker infrastructure failures distinct from gameplay rejection and make
attempt retries idempotent. Measure concurrency and actual host billing only after
this executor exists. A single winning seed cannot establish worst-case limits.

Netlify account credits and demand capacity remain unverified. Local performance
must not be converted directly into a Netlify credit estimate or launch promise.


## Candidate envelope implementation

`scripts/canopy-crown/replay-envelope.mjs` accepts a byte Buffer plus a separately
supplied trusted ticket binding (run, event, complete package hash and seed).
It supports identity JSON up to 16 MiB, or gzip up to 1 MiB compressed and 16 MiB
decoded. Hosting ingress must impose these limits while receiving the body; this
function only bounds a Buffer that has already arrived. Strict UTF-8, depth 16
and duplicate-key checks precede JSON parsing. Unknown envelope/row/event fields,
wrong ticket bindings, unapproved protocol versions, non-integer/out-of-range or
decreasing ticks, excess total events and dense tick batches fail closed.

The version `canopy-ordered-input-candidate-1` preserves diagnostic key, pointer,
controller, pause and touchbar records in application order. Same-tick ordering is
retained. All fields are checked; the returned parsed envelope is deeply frozen.
Valid format returns `trusted:false, reviewOnly:true`. No simulation is imported
or run, and no score field is accepted. Five tests include the full 61,394-event
campaign through both encodings, exact budget boundaries, decompression expansion,
invalid UTF-8, escaped duplicate keys and malformed device records.

This is a separate candidate, not a replacement for `replay-validation.mjs` or a
migration of existing production tickets. It does not authenticate a caller,
verify that a supplied trusted ticket came from storage, enforce pointer/key
lifecycle or pause semantics, detect replay/duplicate attempts, or establish the
first terminal tick. Those checks require the stateful validator, service and
executor. Coordinates preserve the diagnostic ±4096 range pending device policy;
validating shape does not approve synthetic movement or establish human input.
No production route calls this module. Limits remain provisional and are not
published tournament rules.


## Candidate input sequence checks

`replay-input-sequence.mjs` first runs the byte/schema/binding validator and only
then checks the parsed immutable records. Keys, pointer IDs and touchbar presses
have independent state, preserving cross-device order and simultaneous pointers.
Repeated downs and moves without an active pointer are rejected. An active pointer
must retain its device/button identity. Key, pointer and touchbar releases are
idempotent cleanup: a pause/blur bridge may discard an unapplied press but still
emit its release. These releases are retained, not removed from replay.

Pause transitions must alternate and finish resumed within the same next-tick
batch: the scheduler cannot advance while paused. Only releases and neutral or
disconnected controller snapshots are permitted between pause and resume. Raw ESC
key events, controller Start (button 9) and pointer-out events are rejected at this
layer; the browser adapters normalize them to pause transitions or pointer-up.
No synthetic pause duration or client clock is accepted.

Held controls may remain at the end of the input stream. The executor, not this
validator, must prove the first terminal result and reject trailing events or an
incorrect declared duration. Four regression tests preserve the exact inputs of
all ten saved input-bearing browser captures (including the full campaign) and
reject contradictory sequences. No captures were rewritten to make them pass.

These checks describe the candidate normalized event protocol, not all native
hardware behavior. They do not prove physical provenance, controller neutral
rearming, human movement speed, gameplay-dependent permissions or legal scoring.
A single device/button per pointer is the candidate ownership model; multi-button
mouse behavior still needs device testing. Existing service authentication,
attempt replay prevention and production replay schema remain untouched. All
accepted results still carry `trusted:false, reviewOnly:true`.

## Restricted child-process prototype

`replay-worker.mjs` now validates the complete byte envelope and sequence before
spawning a fresh Node process. A content manifest covers the simulation directory,
recovered source assets, diagnostic fixture, runtime scripts and package metadata;
the supplied trusted ticket must match its package SHA-256. The child revalidates
inputs, starts with three lives and the ticket seed, and derives the first terminal
state. A short recording, extra declared ticks or trailing inputs are rejected.
Accepted diagnostic results remain `trusted:false, reviewOnly:true`.

The launcher uses Node permission mode with read access only to the selected
source directories/files, no filesystem writes, no child-process/worker permissions,
a stripped environment, 256 MiB V8 old-space, 64 KiB combined output and a 15-second
wall deadline. Abort or timeout sends SIGKILL. Infrastructure failures are distinct
from malformed input or terminal mismatches. Tests reproduce both the saved earned
loss and full campaign victory, and cover premature/trailing claims, binding and
cancellation. No production route calls this launcher.

This is **process separation, not a complete OS security sandbox**. The host's
`bwrap --unshare-net --unshare-pid ...` probe failed with `setting up uid map:
Read-only file system`. Node permissions do not enforce network isolation, total
RSS or an OS CPU quota. There is no concurrency queue yet. The directory manifest
is checked at launch, but files are read from the mutable workspace; an immutable
content-addressed package is required to eliminate the hash/read race. Node
permissions are defense in depth for trusted code, not a sandbox for hostile code.
These are launch blockers, not reasons to enable a weaker production executor.

The recovered runtime currently accepts the review event ID and v4 run-ID format.
Generic envelope acceptance does not expand those runtime constraints; incompatible
jobs fail closed as worker failures. Final ticket/runtime integration remains open.


## Verified worker snapshots — December 7, 2026

The mutable-workspace launch path above is superseded. The package builder reads
each selected regular source file once (final-component symlinks are refused),
hashes those bytes and copies the same bytes to a fresh private temporary root.
It checks every copied digest, records the manifest, removes file write bits and
seals directories. A mismatch fails before spawn. Node receives read permission
only for that snapshot and launches with it as the working directory. No workspace
read is granted to the child. The parent waits for process closure before removing
the snapshot, including cancellation and timeout paths.

Two added tests verify every digest, file modes, package mismatch rejection and
cleanup, and run actual permission-denial probes for workspace reads, writes and
child process creation. Existing worker tests still reproduce loss and full victory.
This closes the normal source-edit-between-hash-and-execution gap. The private
snapshot is not kernel-immutable: its owning parent/UID can change permissions or
files. A hostile same-UID process, runtime/OS vulnerabilities and network/native
resource access still require container/OS isolation. Do not equate chmod or Node
permissions with that boundary. See WORKER-STAGING.md for the next acceptance gate.
