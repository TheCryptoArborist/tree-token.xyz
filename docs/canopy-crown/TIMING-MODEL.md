# Tournament timing requirements

December 6, 2026. Engineering design constraints; not an accepted score protocol.

The recovered r25 browser uses three gameplay-affecting clocks: scene timestamps,
smoothed frame deltas and a separate tween wall clock. Recorded-clock experiments
reproduce two first-wave browser runs, but a fixed 60 Hz replay changes the held-fire
score. Supplying all three clocks from a player's journal explains the difference;
it does not prove that those clocks describe an honest attempt.

## Proposed next implementation

Prototype a shared deterministic scheduler in the isolated tournament candidate.
Advance simulation by integer ticks, derive scene time and tween time from the
same declared epoch, and use the same fixed delta in browser and server. Rendering
may interpolate positions, but must not advance gameplay, timers or random draws.
Pin the scheduler version with the engine hash in the run ticket. Keep diagnostic
recorded-frame stepping separate from the official replay interface.

Apply input changes at a declared tick boundary, in stable order. Record only
validated device state changes and pause transitions. Specify key repeat,
controller edges, simultaneous buttons, touch cancellation and focus loss. Neither
render frame rate nor input callback timing may change the number of simulation
steps. The browser must record the exact input sequence it actually applied.

Pause must freeze the simulation's time, physics and tweens together. Resume must
not inject elapsed wall time or catch-up combat. Keep attempt expiration on the
server's clock: pausing must not extend ticket validity or the submission deadline.
Specify a bounded backlog policy for slow/background devices; never silently drop
simulation ticks and accept a score computed under different rules.

Server replay must derive the schedule independently, authenticate the ticket,
validate event ordering and bounds, limit duration/event count/CPU/memory, and
recompute terminal state. Reject arbitrary scene timestamps, frame deltas or tween
origins as scoring authority. Server wall-time checks can constrain an attempt's
age; they cannot prove that client-supplied frame timing was honest.

## Acceptance gates before selecting this model

- Compare the shared scheduler in the real browser and isolated replay at multiple
  render rates, with frame stalls, pause/resume and background/focus transitions.
- Verify keyboard, mouse, touch and controller sequences, including held inputs
  across pause, on desktop and mobile browsers.
- Compare complete losses and victories, all waves/bosses, captures/rescues,
  upgrades, shields, bonuses and terminal transition ordering.
- Review any gameplay differences from approved r25 explicitly. Current evidence
  does not establish that replacing native timing preserves approved game feel.
- Exercise tampered timing, impossible input sequences, expired/reused tickets,
  truncated journals and resource-exhaustion attempts with rejection tests.

If fixed scheduling cannot preserve the approved experience, evaluate a separately
versioned tournament build or a server-paced session design before accepting any
paid score. Merely bounding three independently supplied client clocks is not a
substitute for this decision. Registration/payment opening remains gated on the
chosen model and its completed verification.

## Prototype implemented December 6

`treeforce89/frontend/tournament/fixed-scheduler.mjs` now defines version
`canopy-fixed60-prototype-1`. Both rendering-host and replay entry points invoke
the same callback with tick-derived scene, delta and integer tween clocks. The
rendering host accumulates integer microseconds at 60 ticks per second; fractional
credit survives frames and pauses. Replay accepts bounded tick counts, never
render timestamps. The two modes cannot mix on one scheduler instance.

Prototype limits are a 250 ms active rendering gap, 600 ticks per replay batch,
and 216,000 total ticks (one hour). Excessive backlog or callback failure stops
execution; no elapsed active time is silently discarded. These are experimental
engineering bounds, not approved tournament duration or background-device policy.
Pause resets the rendering timestamp baseline while retaining fractional credit.
The host must explicitly freeze/resume scheduling; a resumed first frame establishes
its new baseline. No simulation steps occur during this host pause.

Five regression tests cover identical full diagnostic game-over attempts at
simulated 30/60/120/144 Hz versus replay, a five-second host pause, fractional
credit, bounded stalls, callback failure, reentrancy, invalid/mixed clocks and
budget exhaustion. The integrated fixture uses recovered combat/physics/tweens
with inert presentation. These are Node tests with synthetic rendering timestamps,
not real-browser scheduler integration or a new comparison against native r25.

Next: bind the scheduler to an isolated real-browser candidate and verify that
Phaser does not independently advance gameplay. Route input and pause UI through
explicit tick boundaries, record applied transitions, and compare browser states
to replay. The current fixture passes frames through the diagnostic driver; the
production replay interface still needs a dedicated versioned binding. No hosted
payload, input protocol, ticket acceptance or paid scoring was changed.

### Browser binding experiment

The first isolated real-browser binding now passes prescribed held-fire comparison
against derived replay; see `fixed-browser-analysis-20261206.json`. It intercepts
only the game scene's Systems.step and gives the original tween manager the exact
recovered getDelta method with a private clock. Rendering continues independently.
A 30-render-frame startup warm-up freezes gameplay before scheduling starts; this
is an experimental startup policy, not a verified solution for all devices.

The next gate is routing actual device events and pause UI to tick boundaries.
Current capture injects a fixed Z keydown at tick three. Other real input callbacks
remain unbound to the scheduler, so the probe must not be promoted as a playable
or trusted tournament build. Do not infer native-r25 behavior preservation from
browser-versus-replay equality under the new schedule.

### Live keyboard and pause experiment

The isolated keyboard mode now records actual applied key transitions and pause
state changes. Gameplay keys apply before a simulation tick; pause state changes
use the previous completed tick boundary, with resume at that same boundary.
Replay applies those pause transitions before the next gameplay tick. The browser
comparison records no client-derived clocks as replay scheduling authority.

The existing pause UI requires input-plugin preUpdate to register its newly added
interactive buttons even while the gameplay scene is frozen. This narrow input
registration step is now exercised by an actual Resume button click. The saved
keyboard capture passes state/terminal comparison. This prototype journal is not
a validated public input schema: simultaneous inputs, focus-loss releases, gamepad
polling, touch/mouse gameplay, guide transitions and adversarial journal cases
still need implementation and verification before any promotion.

### Focus recovery policy in the prototype

Window blur or document hiding pauses the scheduler without changing simulation
time. Unapplied keyboard presses are discarded; previously applied held keys get
release transitions on the next simulation tick. Explicit resume remains required.
Repeated loss-of-focus notifications preserve this state rather than toggling it.
The applied-input journal records the pause and actual key releases, allowing the
replay to reproduce the resulting state without replaying wall-time absence.

An injected-blur browser capture and unit tests cover this behavior; real tab
hiding, OS focus changes and device lifecycle events still require verification.
Pointer/touch/controller state must acquire equivalent cancellation semantics
before this policy can be treated as complete.

### Native desktop background evidence

A headed Chromium Canvas capture now verifies real, trusted visibility events
during native window minimize/restore, not injected DOM events. The scheduler
remains frozen while hidden and after return until explicit resume. Applied
releases and the resumed game match independently derived replay. See
`background-browser-analysis-20261206.json` and `BROWSER-BACKGROUND-CHECK.md`.
This short desktop check does not close mobile suspension, prolonged throttling,
WebGL context recovery or pointer/controller cancellation gates.

### Canvas touch experiment

Pointer callbacks now have an isolated queue with immutable event snapshots,
ordered tick application and cancellation releases. A pause hook discards pending
motion and releases active pointers. Pointer coordinates use the original logical
canvas space; interactive HUD/pause objects do not start gameplay drags.

The first touch capture uses the recovered device default of Auto Fire enabled
and a previously seen guide. Replay explicitly mirrors that configuration. This
is experimental scenario setup, not permission to trust client-selected initial
state: any accepted tournament protocol must bind or independently derive the
allowed initial control configuration. DOM touchbar actions, first-time guide,
multi-touch and controller state still need the same scheduling/cancellation
boundary and browser comparisons. See `touch-browser-analysis-20261206.json`.

### Mobile action-button experiment

The isolated DOM touchbar now uses explicit down/up/auto/shield actions applied at
tick boundaries. Browser and replay invoke the same recovered gameplay methods.
Touch cancellation, loss of pointer capture, blur and resize release paths enqueue
release actions; pause cancels pending actions and releases firing. The recorded
browser scenario verifies manual Fire cancellation, Auto Fire toggles and charged
Shield activation with controlled stage/charge preconditions.

Moving focus between in-page controls must not be confused with window focus loss.
The capture-phase blur listener now filters by the event target; actual window
blur and document hiding still pause. The new action vocabulary is diagnostic, not
an accepted public score protocol. Cross-device event ordering and ticket-bound
initial configuration remain acceptance requirements.

### Controller experiment

Controller state is sampled before rendering-host advancement and copied into the
next simulation tick. The original game sees only that published snapshot, not a
second independent navigator poll. Start-button edges are separate pause controls;
bit 9 is cleared from gameplay snapshots. The bridge continues polling while
paused, and suppresses held gameplay controls until neutral after resuming.
Disconnect clears the input; reconnect starts a new sample. These are prototype
semantics and still need physical-device/experience review.

The browser regression uses an injected Gamepad-shaped source with real rendering
and game logic. It does not prove native Gamepad API permission/exposure behavior
or controller compatibility. The next integration gate is one ordered application
path for mixed keyboard, canvas pointer, DOM action and controller inputs; isolated
per-device comparisons do not establish cross-device event ordering.

### Mixed input ordering evidence

Replay now consumes the applied-input journal sequentially instead of regrouping
events by type. This matters for shared fireHeld state: key-down followed by Auto
Fire toggle has a different result from the reverse order. The current browser
prototype flushes keyboard, canvas pointer, DOM action and controller queues in
that fixed sequence; pause transitions are recorded at the preceding boundary.
That application policy is explicit and matches the saved mixed-input capture.
It is not a promise to preserve cross-device wall-time arrival order.

The helper remains diagnostic. It is not a complete atomic input validator or
authenticated journal protocol. Any final protocol must specify event schemas,
tick/order bounds, queue limits, initial state and malformed-batch rejection before
promoting this comparison path to official scoring. First-time guide/startup,
physical devices and full campaign parity remain acceptance gates.

### Initially paused scenes

Scene creation can show the first-time touch guide before scheduler installation.
The scheduler must inherit that pause, register the guide's interactive objects,
and remain at tick zero. The initial pause and explicit Start Mission resume are
recorded at the same next-tick boundary. No wall-time spent in the guide becomes
gameplay time or catch-up work. The fresh-context capture verifies this behavior
and guide completion storage. See `guide-browser-analysis-20261206.json`.
Broader wave and full-campaign comparisons remain required; this startup check
does not close the native-r25 behavior approval or official replay protocol gates.

### Later-wave scope

Controlled wave-2 and wave-10 captures extend browser/replay comparison to earlier
enemy fire, boss behavior and loss results at later wave indices. Wave index and
boss count are now checked alongside existing state where captured. These cases
start directly at the selected wave; they do not cover accumulated upgrades, RNG
state or timers carried through prior waves. Consecutive clears, bonus rounds and
full victory/loss paths must still be compared before claiming full-run parity.
See `later-wave-browser-analysis-20261206.json`.

### Controlled transition evidence

The captured browser and replay now agree on ordinary clear-card timing, full
Challenge and Windfall rounds, subsequent combat, and the delayed final-clear
report. Bonus states, object positions, scores and protected lives are included
in the comparison. These scenarios prepare a cleared-wave state before tick one;
they do not validate state carried through earning earlier clears. Consecutive
combat, accumulated upgrades/RNG state, earned boss defeat and complete campaign
acceptance remain required. See `transition-browser-analysis-20261206.json`.

### Earned consecutive-play evidence

The `earned-run` diagnostic starts from the fresh seed-123, three-life scene.
It alternates Right/Left every 90 ticks and releases/represses Z every 30 ticks
through original keyboard callbacks. No scene resets, forced hits, cleared-wave
setup, invincibility or upgrades are applied. This is prescribed test input,
not a human keyboard event or an official input protocol. Browser-applied edges
are recorded and replayed independently with the original input probe.

Two combat waves are cleared naturally, followed by the Challenge round and
wave-three combat through loss. Per-tick phase, score, lives, upgrades, bonus
state, positions and final report are compared. This covers carried state across
those earned transitions; earned Windfall access, later waves, boss defeat and
full campaign victory remain open. See `earned-browser-analysis-20261206.json`.

### Full campaign diagnostic scope

The `campaign` capture consumes a fixed saved input sequence generated by
`generate-campaign-inputs.mjs`. The test pilot reads simulated enemy/projectile
positions, aims at nearby targets and chooses a pointer position that avoids
predicted collisions. It sends mouse firing and touch drag callbacks only. Each
attempt starts from seed 123 with three lives; there are no state resets, forced
hits, invincibility, free upgrades or prepared clears.

This deliberately synthetic pilot can move across the full playfield in a tick.
It is not evidence of human playability, physical mobile input, or an approved
input-rate policy. The browser consumes the saved sequence without running the
pilot or reading its simulation state. Replay independently applies the recorded
pointer events through the original callbacks. All ten earned clears, Challenge,
Windfall, the boss and terminal victory are within the comparison scope. See
`campaign-browser-analysis-20261206.json` for the observed evidence.

This path reaches stages 0–2; stages 3–4 still need browser coverage.
One seed and one automated winning path do not establish all-path parity. Native
r25 game-feel acceptance, broader seeds, device checks, authenticated tickets,
canonical input rules and bounded authoritative execution remain open. This
capture does not make a client-submitted score trusted.
