# Worker staging acceptance — historical prototype

**Paused by user direction December 7, 2026.** No new hosting services. Actual
Netlify function feasibility has now passed; follow
[NETLIFY-WINNER-CHECK.md](NETLIFY-WINNER-CHECK.md) instead. The requirements below
apply to the custom container prototype, not a mandate to purchase a staging host.

Current status: verified private package snapshots and restricted Node child
processes pass local tests. Official scoring remains disabled. No staging service
has been deployed by this step.

## Package and host requirements

- Build an image from the verified worker manifest, preserving relative paths.
  Pin the image by digest, including the Node binary and OS libraries. A source
  package hash alone does not pin the runtime or operating system.
- Use an unprivileged UID, a read-only image root and no host workspace mount.
  Supply no wallet keys, application secrets, cloud credentials or host sockets.
- Deny outbound and inbound network access for the replay process. Keep the
  authenticated job queue/collector outside that sandbox.
- Enforce a 512 MiB cgroup memory ceiling, an OS CPU budget, process/thread limits,
  and a 15-second externally enforced deadline. CPU shares or a V8 heap cap alone
  do not enforce those budgets. Start with one replay job per worker allocation.
- Use a size-bounded private temporary filesystem for per-job snapshots if retaining
  this launcher. Do not give workers write access to the shared artifact store.
- Enforce compressed/request limits while receiving input, before allocating the
  entire body. Keep the existing decoded, event and tick budgets as well.

## Evidence required on the chosen host

1. Reproduce the saved loss and complete campaign result from the pinned image.
2. Demonstrate denial of outbound connections, DNS, host/credential reads,
   filesystem writes outside permitted scratch space and child-process escape.
3. Exercise CPU, native-memory, output and input-expansion exhaustion; show that
   the supervisor kills the job and releases its slot and temporary files.
4. Cancel queued and active jobs, restart a worker, and retry using an idempotent
   attempt identifier. Infrastructure failure must not become a player loss or
   a trusted score. Record the first terminal result only once.
5. Measure queue backpressure, real concurrency and host cost using multiple
   seeds and worst-case-duration jobs. Local campaign speed is not a capacity plan.

Direct bwrap UID-map setup fails with a read-only-filesystem error. Docker is
available, and a local digest-pinned image has now been built (details below).
However, its rootless daemon runs without cgroups, so it cannot satisfy the worker
resource gate. No qualified staging provider or production integration is verified. Those are
remaining launch inputs/engineering gates, not a request to enable scoring with
weaker isolation. Netlify capacity and credits remain a separate unresolved check.


## Reproducible local preparation and host qualification

Run `node scripts/canopy-crown/prepare-worker-image.mjs` to create a fresh local
build context from a verified package. The Dockerfile pins Node 24.22.3's runtime
image by digest, runs as UID 10001, and starts the worker with Node permission mode.
No repository-wide Docker context, credentials or workspace mount is included.
Build the returned context using `docker build --network=none --iidfile <file>
<context>`, then inspect the image label against the package hash. This does not
publish an image or deploy a service. The built local image ID and package digest
are recorded in [worker-image-analysis-20261207.json](worker-image-analysis-20261207.json).
An image ID is local content identity, not proof of registry publication.

Run `node scripts/canopy-crown/probe-worker-host.mjs` for bounded diagnostic probes.
It uses the pinned base image with no network, a read-only root, no capabilities,
no-new-privileges, UID 10001, 512 MiB memory/no swap, one CPU quota, 64 processes
and a 10-second CPU-time limit. It reads the effective cgroup values inside the
container, tests a write and outbound connection, and cleans up its named container.
The helper's `qualified` field is a configuration preflight only: success does not
replace the workload, exhaustion, queueing or escape tests listed above. The helper
never runs replay or enables scores. A probe execution error is not a passing result.

Observed here: network `ENETUNREACH`, writes `EROFS`, UID 10001, zero capabilities,
no-new-privileges and CPU-time limit 10 seconds. But the daemon reports cgroup
driver `none`; the container sees 16 GiB memory, unlimited swap/processes and a
four-CPU quota instead of requested limits. Configuration preflight fails closed.
See [worker-host-analysis-20261207.json](worker-host-analysis-20261207.json).
Do not run memory/process exhaustion tests on this unqualified shared host.

Next required environment: a dedicated cgroup-v2-enabled staging worker host that
can enforce the documented quotas. Rebuild/pin the package image there and run the
full acceptance sequence before integrating authenticated jobs. Netlify credits
and game-serving capacity are still separate, unverified launch inputs.
