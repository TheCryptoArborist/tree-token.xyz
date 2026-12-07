# Worker staging acceptance — December 7, 2026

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

The current environment cannot provide this evidence: its bwrap UID-map setup
fails with a read-only-filesystem error. No staging provider, account configuration,
immutable image digest or production worker integration is verified yet. Those are
remaining launch inputs/engineering gates, not a request to enable scoring with
weaker isolation. Netlify capacity and credits remain a separate unresolved check.
