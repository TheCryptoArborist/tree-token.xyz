# Recovered r25 source for tournament simulation work

`r25-game.mjs` is the recovered regular-game module, separated from Phaser's
bundled initializer. `r25-rules.mjs` contains 24 existing gameplay bindings with
descriptive export aliases. These are generated baseline files, not a completed
tournament simulation. They are not used by the approved hosted review yet.

Reproduce from the captured, hash-verified r25 source (repository root):

```sh
node scripts/canopy-crown/consolidate-source.mjs
node --test tests/canopy-crown-source.test.mjs
```

The generator uses the existing pinned Acorn and TypeScript packages in
`vendor/arcade-events/node_modules`; no dependency migration is required. It emits
the source files here, the provenance report at
`docs/canopy-crown/consolidated-source.json`, and a local module package under
`release/canopy-crown-consolidated`. That partial package must never replace a
production release. Relative runtime helpers are assembled there from the
captured snapshot. Do not import the browser module directly from this source
folder; the rules module alone is independently importable in Node.

Formatting is checked for AST equivalence. Tests compare every recovered game
and rule declaration against the original release and verify the Phaser
initializer separately. Executable comparisons use the original rule expressions,
including their error behavior, rather than copied expected values. Declaration
parity does not establish browser initialization or full gameplay equivalence.

The regular-game source still includes its original title, debug and paid-continue
paths. The currently published tournament review excludes those through a separate
build. This recovery candidate is deliberately not wired into that preview.

Next: separate simulation from Phaser clocks, physics/tweens, rendering callbacks
and direct input actions, retaining this baseline for comparisons. Do not regenerate
over a hand-edited simulation: make deliberate simulation modules alongside these
baseline files, and preserve the equivalence tests as the reference.

## Experimental simulation clock

After source consolidation, run:

```sh
node scripts/canopy-crown/prepare-simulation-time.mjs
node --test tests/canopy-crown-time.test.mjs
```

`phaser-time.mjs` preserves the released Clock and TimerEvent module bodies plus
30 total transitive modules, each pinned in `docs/canopy-crown/simulation-time.json`.
It imports in Node without a browser or DOM. `simulation-time.mjs` provides a
manually stepped driver and per-scene clock binding. It defaults to the scene's
original clock unless explicitly bound. The driver invokes the released
preUpdate/update phases and does not emulate their implementation.

The generated `r25-timed-game.mjs` in the local consolidated release package
redirects 46 gameplay-scene references from `this.time` to the clock boundary.
No other expressions are changed. This includes both gameplay and lesson timers;
it is a clock-dependency boundary, not a completed separation of presentation.
No runtime factory currently binds this driver into the hosted game.

Preserved timing semantics include insertion order, next-update activation of
nested timers, repeats, scaling, cancellation, and paused timers. In the released
Clock, `now` advances even when paused while event elapsed times freeze. The
candidate intentionally preserves that distinction; deciding different pause
rules requires full gameplay evaluation, not an incidental scheduler rewrite.
The clock driver does not advance physics, tweens or gameplay updates. Those
phases and their order remain the next simulation work. The tests of capture and
captor-raid callbacks use real recovered methods and timers with stubbed visual
objects; they are not evidence of complete gameplay or collision parity.

## Experimental motion boundary

Build in order (each stage consumes the previous local candidate):

```sh
node scripts/canopy-crown/consolidate-source.mjs
node scripts/canopy-crown/prepare-simulation-time.mjs
node scripts/canopy-crown/prepare-simulation-motion.mjs
node --test tests/canopy-crown-motion.test.mjs
```

`phaser-motion.mjs` contains 230 verbatim released module bodies: TweenManager,
CubicBezier, Vector2 and their dependencies. Each runtime instance has a private
`Date.now` provider and module cache. It does not patch the process or browser's
Date. `simulation-motion.mjs` supplies monotonic integer milliseconds to the
original manager; easing, startup, callback dispatch, pause/resume, and lag
smoothing remain the released implementation. Integer milliseconds reflect the
resolution of the original wall clock; selecting the complete simulation's
sampling and phase order remains unfinished.

The generated `r25-motion-game.mjs` redirects 33 scene tween accesses, on top of
the clock candidate. All other expressions are unchanged. All tween accesses
are redirected, including visual effects; this is a dependency boundary, not a
completed separation of visual and gameplay work. Binding is explicit, and no
hosted-game factory currently uses it. Phaser Arcade physics is not driven here.

Tests execute recovered r25 flyEntry, executeDive and returnToFormation methods
with the released curves/tweens and actual flight-facing helper. Original and
redirected methods match at every sampled step for multiple waves, entry patterns,
and dive types, including firing and captor-raid continuation. Separate cases
cover destroyed enemies and direct manager pause/lag behavior. Sprite objects are
minimal data objects in these tests: no complete collision or rendered gameplay
parity is claimed. Remaining motion cases include boss/capture/bonus interactions
in the integrated full-run harness, followed by physics phase ordering.

## Experimental physics boundary

After the three build commands above, run:

```sh
node scripts/canopy-crown/prepare-simulation-physics.mjs
node --test tests/canopy-crown-physics.test.mjs
```

`phaser-physics.mjs` contains 69 verbatim released modules, including Arcade World
and Body. The dependency extractor resolves the lexical module-loader symbol;
this matters because the bundled spatial tree has nested functions using the
same minified name. Real dynamic loader calls remain an error.

`simulation-physics.mjs` exposes the real World and overlap registration, body
attachment, and explicit update/postUpdate advancement. A generated candidate
redirects 20 scene physics accesses after the time/motion boundaries, with every
other expression preserved. A game-object factory must be supplied for sprite
and group creation; those methods deliberately fail without it. Existing body
attachment is tested on minimal transform objects, not a substitute renderer.

The tests invoke the released bindCollisions, hitEnemy and damagePlayer methods
against actual World overlaps. They cover ordinary/piercing scores, repeated
contacts, bonus/pickup/hazard ordering, same-update invulnerability, branch bullet
clearing, body movement, pausing and world-bound events. Presentation/drop helpers
are stubbed, and test object dimensions are explicit. These tests do not validate
actual texture-derived body geometry, complete pickup/drop behavior or entire runs.

Next: supply the real game-object/group adapter, verify body geometry against the
approved art/render paths, and assemble the actual scene lifecycle order with
input, timer, tween, physics and scene updates. The current physics driver invokes
World update/postUpdate as a standalone subsystem; its integration order has not
yet been demonstrated equivalent to the running browser game. No preview or
production factory uses these simulation bindings, and scoring stays closed.
