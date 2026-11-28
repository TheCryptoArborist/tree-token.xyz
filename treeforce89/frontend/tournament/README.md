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
