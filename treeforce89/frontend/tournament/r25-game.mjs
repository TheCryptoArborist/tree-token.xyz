// Generated from verified r25 by scripts/canopy-crown/consolidate-source.mjs.
// Recovery candidate only: not an approved tournament simulation or replay engine.
import n from "./phaser-runtime.mjs";
import { r, i, a, o, s, c, l, u, d, h, g, _, v, y, b, x, S, C, w, A, M, N, P, F } from "./r25-rules.mjs";
import { createTitlePolish } from "./title-polish-r25.mjs";
import { arborwingMount } from "./arborwing-mounts-r23.mjs";
import { installDesktopRenderReview } from "./desktop-render-review-r24.mjs";
import { installSeedlingTexture } from "./arborwing-hd-review-r24.mjs";
import { beginHolidayScene, installHolidaySelector } from "./holiday-mode-r21.js";
import { setupChristmasLook } from "./christmas-look-r16.js";
import { enemyImpact } from "./impact-effects-r15.js";
function enemyDeathFx(scene, x, y, kind, boss) { if (boss)
    return Q(scene, x, y, 38); return enemyImpact(scene, x, y, kind, (a, b) => n.Math.Between(a, b)); }
import { isolateTouchbarInput } from "./touchbar-input-r13.js";
import { clearCardMs, markBonusIntro, introPhaseTime, wavePoints, challengePoints } from "./round-presentation-r12.js";
import { faceFlightPath, animateEnemy, setupCombatLook } from "./enemy-animation-r14.js";
import { CanopyScore, IdentityMixer } from "./sound-identity-r21.js";
import { AudioLifecycle } from "./audio-lifecycle-r8.js";
import { applyEnemyFeedback, setDiveWarning, flashEnemyHit } from "./enemy-feedback-r7.js";
import { CueMixer as FeedbackCueMixer } from "./combat-feedback-r6.js";
import { N as e, j as t } from "./bundle-interop.mjs";
var f = (e, t = `triangle`, n = .075, r = 2) => Object.freeze({ notes: Object.freeze(e), type: t, step: n, priority: r }), p = Object.freeze({ windfallIntro: f([294, 440, 587, 880], `triangle`, .14, 4), ready: f([440], `sine`, .12, 4), go: f([880, 1175], `sine`, .08, 4), seed: f([660, 990]), core: f([440, 660, 880], `sine`), upgrade: f([392, 494, 587, 784], `square`, .09, 3), growth: f([330, 440, 554, 660]), turbo: f([740, 988, 1480], `sawtooth`, .065), boom: f([120, 70, 45], `sawtooth`, .1, 3), shieldReady: f([523, 659, 1047], `sine`, .1, 3), shieldOn: f([196, 392, 784], `sine`, .09, 3), shieldOff: f([392, 262], `sine`, .08, 3), damage: f([185, 110, 73], `sawtooth`, .08, 3), lifeLost: f([392, 294, 196, 98], `square`, .12, 4), sector: f([294, 370, 440, 587], `triangle`, .12, 4), wave: f([440, 554, 660], `triangle`, .09, 3), challenge: f([392, 523, 659, 784, 1047], `square`, .1, 4), perfect: f([523, 659, 784, 1047, 784, 1047], `triangle`, .12, 4), clear: f([392, 494, 587, 784], `triangle`, .1, 3), boss: f([147, 139, 147, 196], `sawtooth`, .18, 4), bossPhase: f([220, 277, 330], `sawtooth`, .12, 3), victory: f([392, 494, 587, 784, 988, 1175], `triangle`, .15, 4), resume: f([330, 440, 660, 880], `sine`, .09, 4), rescue: f([392, 523, 659, 1047], `triangle`, .12, 3) }), m = class {
    constructor() { this.voices = [], this.last = new Map, this.duckUntil = 0, this.sfxVolume = .7, this.musicVolume = .55; }
    play(e, t) { let n = p[t]; return n ? this.schedule(e, n, t) : !1; }
    shot(e, t, n = .05, r = .04) { return this.schedule(e, { notes: [t, t * .72], type: t < 170 ? `sawtooth` : `square`, step: n / 2, priority: 0, volume: r }, `shot`, .065); }
    schedule(e, t, n, r = .12) { let i = e.currentTime; if (!this.sfxVolume || i - (this.last.get(n) ?? -1 / 0) < r || (this.voices = this.voices.filter(e => e.until > i), t.priority === 0 && (this.voices.length >= 4 || i < this.duckUntil)))
        return !1; if (t.priority > 0) {
        for (let e of [...this.voices])
            if (e.priority < t.priority) {
                try {
                    e.osc.stop(i);
                }
                catch { }
                this.voices.splice(this.voices.indexOf(e), 1);
            }
    } return this.voices.length + t.notes.length > 10 ? !1 : (this.last.set(n, i), t.priority >= 3 && (this.duckUntil = i + t.notes.length * t.step + .1), t.notes.forEach((n, r) => { let a = i + r * t.step, o = e.createOscillator(), s = e.createGain(); o.type = t.type, o.frequency.setValueAtTime(n, a), s.gain.setValueAtTime(.001, a), s.gain.exponentialRampToValueAtTime((t.volume ?? .075) * this.sfxVolume, a + .008), s.gain.exponentialRampToValueAtTime(.001, a + t.step * .9), o.connect(s), s.connect(e.destination), o.start(a), o.stop(a + t.step); let c = { osc: o, until: a + t.step, priority: t.priority }; this.voices.push(c), o.onended = () => { o.disconnect(), s.disconnect(), this.voices = this.voices.filter(e => e !== c); }; }), !0); }
    stop() { for (let e of this.voices)
        try {
            e.osc.stop();
        }
        catch { } this.voices = []; }
};
function T(e, t) { let n = w(t, e.controllerState); return e.controllerState = n, e.controllerFireHeld = n.fire, n.pausePressed ? (e.togglePause(), n) : (e.paused || (n.shieldPressed && e.prune(), n.firePressed && e.fire(!0)), n); }
function E({ managed: e, requestNewRun: t, startOffline: n, onPending: r = () => { }, onError: i = () => { } }) { let a = !1; return async function (o) { if (a)
    return !1; if (![`game`, `title`].includes(o))
    throw Error(`Invalid destination`); a = !0, r(!0); try {
    if (e) {
        if (typeof t != `function`)
            throw Error(`Reconnect your wallet to start a new run.`);
        await t(o);
    }
    else
        await n(o);
    return !0;
}
catch (e) {
    return i(e instanceof Error ? e.message : `A new run could not be confirmed. Please retry.`), !1;
}
finally {
    a = !1, r(!1);
} }; }
var D = { RUN_STARTED: `RUN_STARTED`, WAVE_STARTED: `WAVE_STARTED`, ENEMY_KILLED: `ENEMY_KILLED`, WEAPON_UPGRADED: `WEAPON_UPGRADED`, PLAYER_GREW: `PLAYER_GREW`, PLAYER_PRUNED: `PLAYER_PRUNED`, PLAYER_DAMAGED: `PLAYER_DAMAGED`, PERFECT_PRUNE: `PERFECT_PRUNE`, CHAIN_CHANGED: `CHAIN_CHANGED`, RUN_ENDED: `RUN_ENDED` }, O = `0.7.3`, k = { css: { bg: `#06110d`, bgSoft: `#0c2017`, panel: `#09170f`, cyan: `#9a68ff`, gold: `#f2c94c`, green: `#65dc79`, text: `#fff7df`, muted: `#b9c9b6`, danger: `#ff6b62` }, hex: { bg: 397581, bgSoft: 794647, panel: 595727, cyan: 10119423, gold: 15911244, green: 6675577, text: 16775135, muted: 12175798, danger: 16739170 } }, j = h, { css: I, hex: L } = k, R = (e = 12, t = I.text) => ({ fontFamily: `Verdana, Arial, sans-serif`, fontSize: `${Math.max(e, 11)}px`, fontStyle: `bold`, color: t, stroke: `#020906`, strokeThickness: e >= 15 ? 3 : 2 }), z, B = !1, V, H = 0, U = new IdentityMixer;
const canopyScore = new CanopyScore;
const audioLifecycle = new AudioLifecycle({ mixer: U, muted: () => B, releaseContext: () => { const old = z; z = undefined; H = 0; canopyScore.reset(); if (old && old.state !== "closed")
        void old.close().catch(() => { }); } });
function W(e) { if (!audioLifecycle.blocked())
    try {
        U.play(K(), e);
    }
    catch { } }
var G = [294, 294, 349, 440, 466, 440, 349, 294, 262, 294, 349, 392, 440, 392, 349, 294], ee = [73, 73, 73, 73, 65, 65, 58, 58, 73, 73, 73, 73, 65, 65, 58, 58];
function K() { let e = window.AudioContext || window.webkitAudioContext; return z ??= new e, z.state === `suspended` && z.resume().catch(() => { }), z; }
function q(...args) { audioLifecycle.tone(...args); }
function J() { audioLifecycle.start(() => canopyScore.tick(audioLifecycle, K(), U)); }
function Y() { audioLifecycle.stop(); }
var te = class extends n.Scene {
    constructor() { super(`boot`); }
    preload() { this.load.image(`proportions-hd-review`, `/assets/arborwing-r23/proportions-hd.png`); this.load.image(`hero-photo`, `/play/treeforce89/assets/hero/tree-hero-canonical.jpg`), this.load.image(`forest-back`, `/play/treeforce89/assets/backgrounds/first-canopy-backdrop.png`), this.load.image(`forest-mid`, `/play/treeforce89/assets/backgrounds/first-canopy-midground.png`), this.load.image(`forest-front`, `/play/treeforce89/assets/backgrounds/first-canopy-foreground.png`), this.load.image(`victoryTurbo`, `/play/treeforce89/assets/powerups/dex-reward-token.jpeg`), this.load.image(`boomLogo`, `/play/treeforce89/assets/powerups/boom-token.png`), this.load.spritesheet(`playerSheet`, `/play/treeforce89/assets/arborwing/tree-hero-arborwing-stages-v2.png`, { frameWidth: 128, frameHeight: 160 }); }
    create() { X(this); installSeedlingTexture(this); let e = this.game.registry.get(`paidContinueResume`); e ? this.scene.start(`game`, { resume: e }) : this.scene.start(this.game.registry.get(`initialScene`) || `title`); }
}, ne = class extends n.Scene {
    constructor() { super(`title`); }
    create() { if (this.game.registry.get(`homeOnly`)) {
        createTitlePolish(this, Z, R, L, I);
        return;
    } Z(this), this.add.rectangle(240, 360, 480, 720, L.bg, .54), this.add.rectangle(240, 360, 412, 626, L.bg, .68).setStrokeStyle(2, L.green, .75), this.add.rectangle(240, 41, 408, 34, L.panel, .92).setStrokeStyle(1, L.gold, .72), this.add.text(240, 41, `TREE ARCADE PRESENTS`, R(10, I.gold)).setOrigin(.5).setLetterSpacing(2), this.add.text(240, 96, `TREE FORCE ’89`, R(34, I.green)).setOrigin(.5).setShadow(4, 4, I.cyan, 4), this.add.text(240, 137, `CANOPY COMMAND`, R(18, I.gold)).setOrigin(.5).setLetterSpacing(2), this.add.text(240, 169, `GROW. SHIELD. DEFEND THE CANOPY.`, R(10, I.text)).setOrigin(.5), this.add.line(240, 190, 44, 0, 436, 0, L.green, .7).setLineWidth(1), [78, 154, 326, 402].forEach((e, t) => { let n = this.add.sprite(e, 252 + t % 2 * 20, `bat`).setScale(1.15).setDepth(4); this.tweens.add({ targets: n, y: n.y + (t % 2 ? 10 : -10), angle: t % 2 ? 7 : -7, duration: 680 + t * 90, yoyo: !0, repeat: -1, ease: `Sine.inOut` }); }); let e = this.add.sprite(240, 408, `playerSheet`, 0).setScale(1.72).setDepth(5); this.tweens.add({ targets: e, y: 400, scaleX: 1.78, scaleY: 1.78, duration: 760, yoyo: !0, repeat: -1, ease: `Sine.inOut` }); let t = this.add.text(240, 510, `ARBORWING READY`, R(11, I.green)).setOrigin(.5); this.tweens.add({ targets: t, alpha: .42, duration: 620, yoyo: !0, repeat: -1 }), this.add.rectangle(240, 552, 360, 48, L.panel, .9).setStrokeStyle(1, L.gold, .8), this.add.text(240, 541, `3 LIVES  //  10 WAVES  //  FINAL BOSS`, R(10, I.text)).setOrigin(.5), this.add.text(240, 561, `CLEAR THE CANOPY. DEFEND THE GROVE.`, R(9, I.muted)).setOrigin(.5); let n = this.add.text(240, 622, this.sys.game.device.input.touch ? `TAP TO START` : `PRESS START  •  SPACE / ENTER`, R(15, I.gold)).setOrigin(.5).setDepth(6); this.tweens.add({ targets: n, alpha: .28, duration: 500, yoyo: !0, repeat: -1 }), this.add.text(240, 666, `© 1989 TREE FORCE LABS  •  1 PLAYER`, R(8, `#5c7b8b`)).setOrigin(.5); let r = !1, i = () => { r || (r = !0, J(), this.scene.start(`game`)); }; this.input.once(`pointerdown`, i), this.input.keyboard?.once(`keydown-SPACE`, i), this.input.keyboard?.once(`keydown-ENTER`, i), this.time.addEvent({ delay: 120, loop: !0, callback: () => { let e = typeof navigator < `u` ? Array.from(navigator.getGamepads?.() || []).find(e => !!e) : void 0; e && (e.buttons[9]?.pressed || e.buttons[0]?.pressed) && i(); } }); }
}, re = class extends n.Scene {
    player;
    shots;
    enemies;
    bullets;
    branches;
    pickups;
    stage = 0;
    weaponLevel = 0;
    growth = 0;
    pruneCharge = 0;
    lives = 3;
    chain = 0;
    chainUntil = 0;
    lastShot = 0;
    lastAutoShot = 0;
    turboUntil = 0;
    invulnUntil = 0;
    pruneKills = 0;
    waveSpawned = 0;
    waveStart = 0;
    waveKillsStart = 0;
    waveClearing = !1;
    waveDamage = !1;
    nextDiveAt = 0;
    nextEnemyFireAt = 0;
    captureUsed = !1;
    capturedStage = 0;
    grafted = !1;
    paused = !1;
    dragging = !1;
    dragLast = 0;
    dragPointerId = -1;
    firePointerId = -1;
    fireHeld = !1;
    controllerFireHeld = !1;
    controllerState = w(void 0);
    guideClose;
    gamepadTaught = !1;
    autoFire = !1;
    invincible = !1;
    hitboxes = !1;
    debug = !1;
    coords = !1;
    showFps = !1;
    pruneTaught = !1;
    pruneReadyAnnounced = !1;
    seedTaught = !1;
    coreTaught = !1;
    turboTaught = !1;
    boomTaught = !1;
    killsSinceSeed = 0;
    killsSinceCore = 0;
    killsSinceTurbo = 0;
    killsSinceBoom = 0;
    volley = 0;
    attackSerial = 0;
    rushTargets = 0;
    rushDestroyed = 0;
    rushShotsFired = 0;
    rushShotsHit = 0;
    wingSide = 1;
    run;
    rng;
    snareEnemy;
    snareBeam;
    capturedWing;
    rescuedWing;
    bossDamageFx = [];
    clearedRows = new Set;
    escortKills = new Map;
    escortTargets = new Map;
    scoreText;
    waveText;
    badgeText;
    stageText;
    powerText;
    lessonText;
    turboText;
    pickupText;
    sfxText;
    sfxButtonBg;
    chainText;
    growthText;
    pruneChargeText;
    livesText;
    notice;
    autoText;
    autoButtonBg;
    fireText;
    fireButton;
    fireButtonBg;
    pruneText;
    pruneButton;
    pruneButtonBg;
    debugPanel;
    fpsText;
    coordText;
    bossHpText;
    bossHpFill;
    resumeRun;
    bonusIntro;
    challenge;
    shieldUntil = 0;
    shieldRing;
    sectorWash;
    weaponCharge = 0;
    attackPatternSerial = 0;
    bonusObjects;
    bonusText;
    windfall;
    constructor() { super(`game`); }
    init(e) { this.resumeRun = e?.resume; }
    create() { this.controllerState = w(typeof navigator < `u` ? Array.from(navigator.getGamepads?.() || []).find(e => !!e) : void 0), this.controllerFireHeld = !1, this.guideClose = void 0, this.challenge = void 0, this.windfall = void 0, this.shieldUntil = 0, this.bonusIntro = void 0, Z(this), this.sectorWash = this.add.rectangle(240, 360, 480, 720, L.green, .055).setDepth(-2), this.makeGroups(); let e = this.resumeRun?.seed ?? Date.now() >>> 0; this.rng = new F(e), this.run = this.resumeRun ? { ...this.resumeRun } : { runId: this.game.registry.get(`serverRunId`) ?? `grove-${e.toString(16)}`, seed: e, score: 0, wave: 0, kills: 0, perfect: 0, maxStage: 0, shotsFired: 0, shotsHit: 0, start: Date.now(), mode: `ARCADE` }, this.run.ranked = this.run.ranked !== !1 && !/[?&](wave|debug|lab)=/.test(location.search), this.lives = 3, this.events.emit(D.RUN_STARTED, this.run), this.player = this.physics.add.sprite(240, 460, `playerSheet`, 0).setDepth(4).setScale(A[0].scale).setCollideWorldBounds(!0), this.player.body.setSize(18, 26), this.autoFire = this.sys.game.device.input.touch, this.makeHud(), this.bindInput(), this.bindCollisions(); let t = Number(new URLSearchParams(window.location.search).get(`wave`)), r = this.resumeRun ? Math.max(0, Math.min(this.resumeRun.wave, P.length - 1)) : Number.isInteger(t) && t >= 1 && t <= P.length ? t - 1 : 0; this.startWave(r), this.resumeRun ? (this.setLesson(`CANOPY CONTINUED // 3 LIVES RESTORED`, 2400), W(`resume`), this.resumeRun = void 0) : r === 0 ? (this.time.delayedCall(900, () => this.setLesson(`1/4  MOVE LEFT + RIGHT`, 2400)), this.time.delayedCall(3900, () => this.setLesson(`2/4  FIRE: LEFT CLICK, Z/X, OR CONTROLLER A/B`, 2600)), this.time.delayedCall(6900, () => this.setLesson(`3/4  MISSED SHOTS MUST LEAVE THE SCREEN`, 3e3))) : this.setLesson(`TEST ENTRY // WAVE ${r + 1}`, 2200), this.physics.world.on(`worldbounds`, e => { let t = e.gameObject; t.active && (t.getData(`playerShot`) || t.getData(`hostile`) || t.texture.key === `branch`) && t.destroy(); }), this.game.events.on(n.Core.Events.BLUR, this.autoPause, this), this.game.events.on(n.Core.Events.HIDDEN, this.autoPause, this); if (this.sys.game.device.input.touch && !this.resumeRun) {
        let seen = false;
        try {
            seen = !!localStorage.getItem('treeforce89_mobile_visual_guide_v2');
        }
        catch { }
        this.mobileGuideSeen = seen;
        if (!seen)
            this.togglePause(true);
    } }
    shutdown() { this.game.events.off(n.Core.Events.BLUR, this.autoPause, this), this.game.events.off(n.Core.Events.HIDDEN, this.autoPause, this); }
    makeGroups() { this.shots = this.physics.add.group({ maxSize: 90 }), this.enemies = this.physics.add.group(), this.bullets = this.physics.add.group(), this.branches = this.physics.add.group(), this.pickups = this.physics.add.group(), this.bonusObjects = this.physics.add.group(); }
    makeHud() {
        this.add.rectangle(240, 34, 480, 68, L.bg, .98).setStrokeStyle(1, L.green, .48).setDepth(8), this.scoreText = this.add.text(12, 7, `SCORE
000000`, R(12)).setDepth(9), this.add.text(240, 7, `HI
089000`, R(12, I.gold)).setOrigin(.5, 0).setAlign(`center`).setDepth(9), this.badgeText = this.add.text(330, 53, `◆`, R(10, I.green)).setOrigin(.5).setDepth(9), this.waveText = this.add.text(468, 7, `WAVE
01`, R(12)).setOrigin(1, 0).setAlign(`right`).setDepth(9), this.sfxButtonBg = this.add.rectangle(62, 54, 70, 21, L.panel, 1).setStrokeStyle(1, L.gold).setInteractive().setDepth(10), this.sfxText = this.add.text(62, 54, `SND ON`, R(8, I.gold)).setOrigin(.5).setDepth(11), this.sfxButtonBg.on(`pointerdown`, () => this.toggleSfx()), this.add.rectangle(240, 664, 480, 112, L.bg, .985).setStrokeStyle(1, L.green, .55).setDepth(8), this.stageText = this.add.text(12, 608, `GROWTH 1/5 // SEEDLING  ×1.00`, R(11, I.green)).setDepth(9), this.powerText = this.add.text(12, 628, `WEAPON 1/5 // SAP POD`, R(10, I.gold)).setDepth(9), this.chainText = this.add.text(468, 638, `CHAIN 0  ×1.00`, R(11, I.cyan)).setOrigin(1, 0).setDepth(9), this.livesText = this.add.text(468, 608, `♠ ♠ ♠`, R(11, I.green)).setOrigin(1, 0).setDepth(9), this.lessonText = this.add.text(240, 116, ``, R(11, I.text)).setOrigin(.5).setAlign(`center`).setWordWrapWidth(430).setDepth(15).setBackgroundColor(`#020906`).setPadding(12, 7, 12, 7), this.growthText = this.add.text(320, 615, `GROW 0 / 10`, R(10, I.text)).setOrigin(.5).setDepth(10), this.add.rectangle(240, 645, 456, 4, L.bgSoft).setStrokeStyle(1, L.green, .9).setDepth(10), this.bossHpFill = this.add.rectangle(134, 91, 0, 7, L.danger).setOrigin(0, .5).setDepth(21).setVisible(!1), this.add.rectangle(240, 91, 220, 11, L.bgSoft, .96).setStrokeStyle(1, L.gold).setDepth(20).setName(`bossHpTrack`).setVisible(!1), this.bossHpText = this.add.text(240, 78, ``, R(9, I.gold)).setOrigin(.5).setDepth(21).setVisible(!1), this.notice = this.add.text(240, 176, ``, R(14, I.text)).setOrigin(.5).setAlign(`center`).setDepth(12).setBackgroundColor(`#020906`).setPadding(10, 6, 10, 6).setVisible(!1), this.turboText = this.add.text(468, 46, ``, R(10, I.gold)).setOrigin(1, 0).setDepth(20).setBackgroundColor(`#020906`).setPadding(4, 1, 4, 1).setVisible(!1), this.pickupText = this.add.text(240, 350, ``, R(18, I.gold)).setOrigin(.5).setAlign(`center`).setDepth(23).setBackgroundColor(`#020906`).setPadding(12, 8, 12, 8).setVisible(!1);
        let e = this.add.circle(126, 54, 14, L.panel, .99).setStrokeStyle(2, L.gold).setInteractive().setDepth(11);
        this.add.text(126, 54, `?`, R(11, I.gold)).setOrigin(.5).setDepth(12), e.on(`pointerdown`, () => this.togglePause(true)), this.autoButtonBg = this.add.rectangle(80, 684, 144, 66, L.panel, 1).setStrokeStyle(2, L.gold).setInteractive().setDepth(11), this.autoText = this.add.text(80, 684, `AUTO FIRE
TAP TO ON`, R(8, I.text)).setOrigin(.5).setAlign(`center`).setDepth(12), this.autoButtonBg.on(`pointerdown`, () => this.toggleAutoFire()), this.pruneButtonBg = this.add.rectangle(240, 684, 144, 66, L.bgSoft, .99).setStrokeStyle(2, L.cyan).setInteractive(), this.pruneChargeText = this.add.text(240, 684, ``, R(9, I.text)).setOrigin(.5), this.pruneText = this.add.text(240, 684, `SHIELD 0%`, R(9, I.green)).setOrigin(.5), this.pruneButton = this.add.container(0, 0, [this.pruneButtonBg, this.pruneChargeText, this.pruneText]).setDepth(11), this.pruneButtonBg.on(`pointerdown`, () => this.prune()), this.fireButtonBg = this.add.rectangle(400, 684, 144, 66, L.bgSoft, .99).setStrokeStyle(2, L.green).setInteractive(), this.fireText = this.add.text(400, 684, `FIRE
HOLD / TAP`, R(9, I.green)).setOrigin(.5).setAlign(`center`), this.fireButton = this.add.container(0, 0, [this.fireButtonBg, this.fireText]).setDepth(11), this.fireButtonBg.on(`pointerdown`, e => { this.firePointerId = e.id, this.fireHeld = !0, this.fire(); }), this.fpsText = this.add.text(8, 76, ``, R(8, I.green)).setDepth(20), this.coordText = this.add.text(8, 90, ``, R(8, I.gold)).setDepth(20), this.pauseButtonBg = this.add.rectangle(240, 29, 112, 58, L.panel, .98).setStrokeStyle(2, L.gold).setInteractive().setDepth(25), this.pauseButtonText = this.add.text(240, 29, `Ⅱ PAUSE`, R(14, I.gold)).setOrigin(.5).setDepth(26), this.pauseButtonBg.on(`pointerdown`, () => this.togglePause()), this.chainText.setVisible(false), this.autoText.setFontSize(13), this.pruneText.setFontSize(13), this.fireText.setFontSize(13), this.makeDebug(), this.updateHud(), this.updateAutoHud();
    }
    bindInput() { this.input.addPointer(2); let e = this.input.keyboard, t = () => { this.fireHeld = !0, this.fire(); }, r = () => this.fireHeld = !1; e.addKey(`Z`).on(`down`, t).on(`up`, r), e.addKey(`X`).on(`down`, t).on(`up`, r), e.addKey(`SPACE`).on(`down`, () => this.prune()), e.addKey(`ESC`).on(`down`, () => this.togglePause()), e.addKey(`BACKTICK`).on(`down`, () => { this.debug = !this.debug, this.debugPanel.setVisible(this.debug); }); let i = e => { e.id === this.dragPointerId && (this.dragging = !1, this.dragPointerId = -1); }; this.input.on(`pointerdown`, e => { let t = e.event instanceof MouseEvent; if (t && e.button === 0 && e.y >= 155 && e.y <= 620) {
        e.event?.preventDefault(), this.firePointerId = e.id, this.fireHeld = !0, this.fire(!0);
        return;
    } !t && e.y <= 620 && this.dragPointerId < 0 && (e.event?.preventDefault(), this.dragging = !0, this.dragPointerId = e.id, this.dragLast = e.x); }), this.input.on(`pointermove`, e => { if (!this.paused && this.dragging && e.id === this.dragPointerId && e.isDown) {
        e.event?.preventDefault();
        let t = e.x - this.dragLast;
        this.player.x = n.Math.Clamp(this.player.x + t, 35, 445), this.dragLast = e.x;
    } }), this.input.on(`pointerup`, e => { i(e), e.id === this.firePointerId && (this.fireHeld = !1, this.firePointerId = -1); }), this.input.on(`pointerout`, i); }
    clearTouchState() { this.dragging = !1, this.dragPointerId = -1, this.dragLast = 0, this.fireHeld = !1, this.firePointerId = -1; }
    bindCollisions() { this.physics.add.overlap(this.shots, this.enemies, (e, t) => { let n = e, r = t, i = n.getData(`hitIds`); if (i?.has(r))
        return; i?.add(r), n.getData(`countedHit`) || (n.setData(`countedHit`, !0), this.run.shotsHit++, this.isCanopyRush() && this.rushShotsHit++); let a = !!r.getData(`boss`); if (this.hitEnemy(r, n.getData(`damage`) || 1, !1), a && r.active) {
        $(this, 92, .13, .1, "hit");
        let e = r.hp, t = e <= 6 ? 3 : e <= 12 ? 2 : +(e <= 18);
        t > (r.getData(`bossDamageStage`) || 0) && (r.setData(`bossDamageStage`, t), this.addBossDamage(r, t));
    } let o = n.getData(`pierce`) || 0; o > 0 ? n.setData(`pierce`, o - 1) : n.destroy(); }), this.physics.add.overlap(this.branches, this.enemies, (e, t) => this.hitEnemy(t, 6, !0)), this.physics.add.overlap(this.branches, this.bullets, (e, t) => { Q(this, t.x, t.y), t.destroy(); }), this.physics.add.overlap(this.player, this.bonusObjects, (e, t) => this.touchWindfall(t)), this.physics.add.overlap(this.player, this.pickups, (e, t) => this.collectPickup(t)), this.physics.add.overlap(this.player, this.bullets, (e, t) => { t.destroy(), this.damagePlayer(); }), this.physics.add.overlap(this.player, this.enemies, (e, t) => { this.challenge || (t.destroy(), this.damagePlayer()); }); }
    update(e, t) {
        let r = typeof navigator < `u` ? Array.from(navigator.getGamepads?.() || []).find(e => !!e) : void 0, i = T(this, r);
        if (this.paused || i.pausePressed)
            return;
        if (this.bonusIntro) {
            this.player.setVelocityX(0), this.updateBonusIntro(t);
            return;
        }
        this.dragPointerId >= 0 && !this.input.manager.pointers.some(e => e.id === this.dragPointerId && e.isDown) && this.clearTouchState();
        let a = this.turboUntil > e, o = this.input.keyboard.createCursorKeys(), s = this.input.keyboard.addKeys(`A,D`), c = i.direction;
        if ((o.left.isDown || s.A.isDown) && c--, (o.right.isDown || s.D.isDown) && c++, r && !this.gamepadTaught && (this.gamepadTaught = !0, this.setLesson(`CONTROLLER READY
D-PAD MOVE · A/B FIRE · A+B SHIELD`, 3200)), this.player.setVelocityX(n.Math.Clamp(c, -1, 1) * A[this.stage].speed * (a ? M.turboMoveMultiplier : 1)), this.updateShield(e), this.windfall) {
            this.updateWindfall(t), this.updateFireHud();
            return;
        }
        let l = v(this.weaponLevel, { automatic: this.autoFire, turbo: a });
        if ((this.autoFire || this.fireHeld || this.controllerFireHeld) && e - this.lastAutoShot >= l && (this.fire(), this.lastAutoShot = e), this.chain && e > this.chainUntil && (this.chain = 0, this.events.emit(D.CHAIN_CHANGED, 0), this.updateHud()), this.challenge) {
            this.updateChallenge(t), this.updateFireHud();
            return;
        }
        this.updateEnemies(e, t), this.updateCapture(e), this.updateHostileBullets(e, t), this.updatePickups(t), this.updateWaves(e), this.drawMeters(), this.updateFireHud(), this.turboText.setVisible(a).setText(a ? `VICTORY TURBO ${Math.ceil((this.turboUntil - e) / 1e3)}s` : ``), this.player.active && this.player.setAlpha(e < this.invulnUntil && Math.floor(e / 80) % 2 == 0 ? .28 : 1), this.fpsText.setText(this.showFps ? `FPS ${Math.round(this.game.loop.actualFps)}` : ``), this.coordText.setText(this.coords ? `X ${Math.round(this.player.x)}  Y ${Math.round(this.player.y)}` : ``);
    }
    fire(e = !1) { if (this.bonusIntro || !this.player.active || this.waveClearing || this.paused || this.windfall || this.challenge?.finishing)
        return; let t = j[this.weaponLevel], n = this.time.now, r = this.turboUntil > n, i = this.grafted && this.rescuedWing?.active ? [this.player, this.rescuedWing] : [this.player], a = this.weaponPoints(), o = a.length * i.length, s = t.activeCap * i.length, c = e ? 80 : t.fireMs * (r ? M.turboFireMultiplier : 1); n - this.lastShot < c || this.shots.countActive() + o > s || (this.lastShot = n, this.volley++, i.forEach(e => a.forEach(n => { let i = this.shots.get(e.x + n.x, e.y + n.y, t.projectile); if (!i)
        return; i.setActive(!0).setVisible(!0).setDepth(arborwingMount(this) ? 5 : 3).setTexture(t.projectile), i.body.enable = !0, i.setVelocity(n.vx || 0, -t.speed).setCollideWorldBounds(!0).setData(`playerShot`, !0).setData(`damage`, t.damage).setData(`pierce`, t.pierce).setData(`hitIds`, new Set).setData(`countedHit`, !1).setScale(1).clearTint(), i.body.onWorldBounds = !0, this.run.shotsFired++, this.isCanopyRush() && this.rushShotsFired++; let a = this.add.circle(e.x + n.x, e.y + n.y, t.damage > 1 ? 4 : 2.2, r ? L.cyan : t.pierce ? L.green : L.gold, .95).setStrokeStyle(1, L.green).setDepth(7); this.tweens.add({ targets: a, scale: 2.2, alpha: 0, duration: 90, onComplete: () => a.destroy() }); })), $(this, r ? 760 : t.damage > 1 ? 300 : t.pierce ? 520 : 620, .025, .03, "fire")); }
    branchMount() { const mount = arborwingMount(this); if (mount)
        return mount; return [{ x: 9, y: 15 }, { x: 14, y: 13 }, { x: 18, y: 8 }, { x: 21, y: 1 }, { x: 25, y: -8 }][this.stage]; }
    weaponPoints() { let e = this.volley % 2 == 0 ? -1 : 1, t = this.branchMount(), n = A[this.stage].scale, r = t.x * n, i = t.y * n; switch (this.weaponLevel) {
        case 0: return [{ x: e * r, y: i }];
        case 1: return [{ x: 0, y: i - 3 }];
        case 2: return [-1, 1].map(e => ({ x: e * r, y: i }));
        case 3: return [-1, 1].map(e => ({ x: e * r * .8, y: i, vx: e * 22 }));
        default: return [-1, 0, 1].map(e => ({ x: e * r * .72, y: i - 4, vx: e * 12 }));
    } }
    updateFireHud() {
        if (this.windfall) {
            this.fireText.setText(`DODGE
BONUS`);
            return;
        }
        if (!this.fireText)
            return;
        let e = this.grafted && this.rescuedWing?.active ? 2 : 1, t = j[this.weaponLevel].activeCap * e;
        this.fireText.setText(`FIRE\n${this.shots.countActive()} / ${t}`);
    }
    toggleAutoFire() { this.autoFire = !this.autoFire, this.fireHeld = !1, this.firePointerId = -1, this.lastAutoShot = this.time.now, this.autoFire && this.fire(), this.updateAutoHud(), this.setLesson(this.autoFire ? `AUTO FIRE ON // SLOWER, CAPPED, STRAIGHT AHEAD` : `AUTO FIRE OFF // MANUAL FIRE IS FASTEST`, 1900); }
    updateAutoHud() {
        this.autoText && (this.autoText.setText(this.autoFire ? `AUTO FIRE
ON` : `AUTO FIRE
TAP TO ON`).setColor(this.autoFire ? I.gold : I.text), this.autoButtonBg.setStrokeStyle(3, this.autoFire ? L.green : L.gold));
    }
    toggleSfx() { B = !B, this.sfxText.setText(B ? `SND OFF` : `SND ON`).setColor(B ? I.muted : I.gold), this.sfxButtonBg.setStrokeStyle(1, B ? L.muted : L.gold), B ? (Y(), U.stop()) : (J(), $(this, 760, .07, .05)); }
    addGrowth(e) { this.stage !== 4 && (this.growth += e, this.growth >= A[this.stage].need && this.grow(), this.updateHud()); }
    maybeDropGrowthSeed(e, t, n) { this.killsSinceSeed++; let r = { bat: .24, borer: .72, spore: .58, small: .12 }[n]; if (!(this.killsSinceSeed >= 4) && this.rng.next() > r)
        return; this.killsSinceSeed = 0; let i = { bat: 5, borer: 10, spore: 8, small: 3 }[n], a = this.pickups.create(e, t, `growthSeed`); a.setDepth(5).setData(`pickupType`, `growth`).setData(`growthValue`, i).setData(`spin`, this.rng.range(-.12, .12)).setVelocity(this.rng.range(-24, 24), 78), a.body.setSize(15, 19, !0), this.decoratePickup(a, 21), this.seedTaught || (this.seedTaught = !0, this.setLesson(`GROWTH SEED // EXPANDS ARBORWING`, 2800)); }
    maybeDropWeaponCore(e, t, n) { if (this.weaponLevel === j.length - 1 || (this.killsSinceCore++, this.pickups.getChildren().some(e => e.active && e.getData(`pickupType`) === `weapon`)))
        return; let r = { bat: .1, borer: .4, spore: .3, small: .02, boss: 1 }[n]; if (this.killsSinceCore < _(this.weaponLevel) && this.rng.next() > r)
        return; this.killsSinceCore = 0; let i = this.pickups.create(e, t, `weaponCore`); i.setDepth(6).setData(`pickupType`, `weapon`).setData(`spin`, this.rng.range(-.18, .18)).setVelocity(this.rng.range(-18, 18), 68), i.body.setSize(19, 19, !0), this.decoratePickup(i, 23), this.coreTaught || (this.coreTaught = !0, this.setLesson(`VIOLET CORE // BUILD YOUR NEXT WEAPON`, 3e3)); }
    pickupGlow(e, t, r) { let i = [1, .72, .43].map((e, t) => this.add.circle(0, 0, r * e, 6619035, [.035, .065, .11][t]).setBlendMode(n.BlendModes.ADD)); return this.add.container(e, t, i); }
    decoratePickup(e, t) { let r = this.pickupGlow(e.x, e.y, t).setDepth(e.depth - .5); e.setData(`halo`, r), this.tweens.add({ targets: r, alpha: .6, scale: 1.08, duration: 900, yoyo: !0, repeat: -1 }), r.once(n.GameObjects.Events.DESTROY, () => this.tweens.killTweensOf(r)), e.once(n.GameObjects.Events.DESTROY, () => r.destroy(!0)); }
    maybeDropVictoryTurbo(e, t, r) { this.killsSinceTurbo++; let i = { bat: .018, borer: .09, spore: .07, small: .006 }[r]; if (!(this.killsSinceTurbo >= M.turboPity) && this.rng.next() > i)
        return; this.killsSinceTurbo = 0; let a = this.pickups.create(e, t, `victoryTurbo`); a.setScale(.115).setBlendMode(n.BlendModes.ADD).setDepth(6).setData(`pickupType`, `turbo`).setData(`spin`, this.rng.range(-.15, .15)).setVelocity(this.rng.range(-14, 14), 58), a.body?.setCircle(160), this.decoratePickup(a, 34), this.turboTaught || (this.turboTaught = !0, this.setLesson(`VICTORY TURBO // FASTER FLIGHT + FIRE, SHOT CAP UNCHANGED`, 3200)); }
    maybeDropBoom(e, t, r) { this.killsSinceBoom++; let i = { bat: .03, borer: .12, spore: .09, small: .008 }[r]; if (!(this.killsSinceBoom >= 15) && this.rng.next() > i)
        return; this.killsSinceBoom = 0; let a = this.pickups.create(e, t, `boomLogo`); a.setScale(.23).setBlendMode(n.BlendModes.ADD).setDepth(6).setData(`pickupType`, `boom`).setData(`spin`, this.rng.range(-.22, .22)).setVelocity(this.rng.range(-16, 16), 62), a.body?.setCircle(104), this.decoratePickup(a, 33), this.boomTaught || (this.boomTaught = !0, this.setLesson(`$BOOM BLAST // CLEAR FIRE + STRIKE DIVERS`, 3e3)); }
    updatePickups(e) { this.pickups.getChildren().forEach(e => { let t = e; if (!t.active)
        return; let n = t.getData(`halo`); n?.active && n.setPosition(t.x, t.y).setAngle(-t.angle), t.setAngle(0), t.y > 635 && (n?.destroy(), t.destroy()); }), this.enemies.getChildren().forEach(e => { let t = e; t.active && t.kind === `small` && (t.y > 635 || t.x < -40 || t.x > 520) && t.destroy(); }); }
    collectPickup(e) { if (!e.active)
        return; e.getData(`halo`)?.destroy(); let t = e.getData(`pickupType`); t === `weapon` ? this.collectWeaponCore(e) : t === `turbo` ? this.collectVictoryTurbo(e) : t === `boom` ? this.collectBoom(e) : this.collectGrowthSeed(e); }
    collectGrowthSeed(e) {
        if (!e.active)
            return;
        let t = e.getData(`growthValue`) || 5, n = e.x, r = e.y;
        e.destroy(), this.stage === 4 ? (this.run.score += 250, this.pickupBanner(`GROWTH SEED
SCORE +250`, I.green), this.setLesson(`ANCIENT CANOPY // SEED BONUS +250`, 2200)) : (this.addGrowth(t), this.pickupBanner(`GROWTH SEED\n+${t} GROWTH`, I.green), this.setLesson(`GROWTH SEED +${t}`, 2050)), Q(this, n, r, 12), W(`seed`), this.updateHud();
    }
    collectWeaponCore(e) {
        if (!e.active)
            return;
        let { x: t, y: n } = e;
        e.destroy();
        let r = g(this.weaponLevel, this.weaponCharge);
        this.weaponLevel = r.level, this.weaponCharge = r.charge, this.run.score += r.score, r.upgraded ? (this.events.emit(D.WEAPON_UPGRADED, { level: this.weaponLevel }), this.pickupBanner(`WEAPON UPGRADE\n${j[this.weaponLevel].name}`, I.gold), this.setLesson(this.weaponLevel === 4 ? `TRIPLE CANNON // TWO VOLLEYS PER WING` : `FIREPOWER ${this.weaponLevel + 1}/5 // ${j[this.weaponLevel].name}`, 3700)) : r.score ? this.pickupBanner(`MAX WEAPON
SCORE +500`, I.gold) : (this.pickupBanner(`WEAPON CORE ${this.weaponCharge}/${j[this.weaponLevel].coresToNext}\nNEXT: ${j[this.weaponLevel + 1].short}`, I.cyan), this.setLesson(`COLLECT VIOLET CORES TO COMPLETE THE NEXT UPGRADE`, 3200)), Q(this, t, n, 18), W(r.upgraded ? `upgrade` : `core`), this.updateHud();
    }
    collectVictoryTurbo(e) {
        if (!e.active)
            return;
        this.run.turboPickups = (this.run.turboPickups || 0) + 1;
        let { x: t, y: n } = e;
        e.destroy(), this.turboUntil = this.time.now + M.turboMs, this.pickupBanner(`VICTORY TURBO
7 SECOND BOOST`, I.gold), this.setLesson(`FASTER FLIGHT + FASTER SAP FIRE // SHOT CAP UNCHANGED`, 3400), Q(this, t, n, 22), W(`turbo`);
    }
    collectBoom(e) {
        if (!e.active)
            return;
        this.run.boomPickups = (this.run.boomPickups || 0) + 1;
        let { x: t, y: n } = e;
        e.destroy();
        let r = this.enemies.getChildren().filter(e => e.active && e.diving);
        this.bullets.clear(!0, !0), r.forEach(e => this.hitEnemy(e, 2, !0));
        let i = this.add.rectangle(240, 360, 480, 720, 16738816, .26).setDepth(24), a = this.add.circle(240, 360, 24, 16767037, .12).setStrokeStyle(7, 16769131, .96).setDepth(25), o = this.add.image(240, 360, `boomLogo`).setScale(.12).setDepth(26), s = this.add.text(240, 458, `$BOOM BLAST
ENEMY FIRE CLEARED`, R(16, I.gold)).setOrigin(.5).setAlign(`center`).setDepth(27).setAlpha(0);
        this.tweens.add({ targets: i, alpha: 0, duration: 420, onComplete: () => i.destroy() }), this.tweens.add({ targets: a, scale: 10, alpha: 0, duration: 620, ease: `Cubic.out`, onComplete: () => a.destroy() }), this.tweens.add({ targets: o, scale: .72, alpha: 0, duration: 700, ease: `Back.out`, onComplete: () => o.destroy() }), this.tweens.add({ targets: s, alpha: { from: 0, to: 1 }, scale: { from: .7, to: 1 }, duration: 150, yoyo: !0, hold: 1460, onComplete: () => s.destroy() }), this.pickupBanner(`$BOOM BLAST
ENEMY FIRE CLEARED`, I.gold), this.setLesson(`$BOOM // SHOT WIPE + DIVING BLIGHT DAMAGED`, 3400), Q(this, t, n, 28), this.cameras.main.flash(120, 255, 145, 35, !1), W(`boom`), this.updateHud();
    }
    grow() { this.growth = 0, this.stage++, this.run.maxStage = Math.max(this.run.maxStage, this.stage), this.applyStage(), this.events.emit(D.PLAYER_GREW, { stage: this.stage }), this.banner(`${A[this.stage].name}\nARBORWING EXPANDED`, I.green), Q(this, this.player.x, this.player.y, 26), W(`growth`), this.cameras.main.flash(180, 60, 190, 80, !1), this.pruneTaught || (this.pruneTaught = !0, this.time.delayedCall(1900, () => this.setLesson(`GROWTH = SCORE + SHIELD RANGE + LARGER TARGET`, 3300))); }
    applyStage(e = !0) { this.player.setTexture(`playerSheet`, this.stage).setScale(A[this.stage].scale), this.player.body.setSize(A[this.stage].hit, 26 + this.stage * 5), this.rescuedWing?.active && this.rescuedWing.setTexture(`playerSheet`, this.stage).setScale(A[this.stage].scale).clearTint(), this.stageText.setText(`GROWTH ${this.stage + 1}/5 // ${A[this.stage].name}  ×${A[this.stage].mult.toFixed(2)}`), this.powerText.setText(`WEAPON ${this.weaponLevel + 1}/5 // ${j[this.weaponLevel].name}`), e && this.stage > 1 && this.setLesson(`${A[this.stage].name} // STRONGER SHIELD · HIGHER SCORE`, 1800); }
    prune() {
        if (this.bonusIntro || this.paused || this.time.now < this.invulnUntil)
            return;
        if (this.challenge) {
            this.setLesson(`CANOPY CHALLENGE // SHOOT TARGETS · LIVES SAFE`, 1600);
            return;
        }
        if (this.windfall) {
            this.setLesson(`WINDFALL // DODGE LIMBS + COLLECT GOLD SEEDS`, 1600);
            return;
        }
        if (this.stage === 0) {
            this.setLesson(`TREE SHIELD NEEDS GROWTH // REACH SAPLING`, 1600);
            return;
        }
        if (this.pruneCharge < M.pruneChargeMax) {
            this.setLesson(`TREE SHIELD ${this.pruneCharge}% // DESTROY BLIGHT TO CHARGE`, 1600);
            return;
        }
        let e = this.stage;
        this.stage--, this.growth = 0, this.pruneCharge = 0, this.pruneReadyAnnounced = !1, this.invulnUntil = this.time.now + M.pruneInvuln, this.shieldUntil = this.invulnUntil, this.shieldRing?.destroy(), this.shieldRing = this.add.circle(this.player.x, this.player.y, 40, L.green, .08).setStrokeStyle(3, L.green, .85).setDepth(6), this.pruneKills = 0, this.applyStage(!1), this.events.emit(D.PLAYER_PRUNED, { from: e, to: this.stage }), this.cameras.main.shake(170, .014), this.cameras.main.flash(90, 80, 255, 115, !1), this.banner(`TREE SHIELD DEPLOYED
3s PROTECTION · GROWTH -1`, I.gold), W(`shieldOn`);
        let t = 150 + e * 24;
        this.bullets.getChildren().forEach(e => { let r = e; r.active && n.Math.Distance.Between(this.player.x, this.player.y, r.x, r.y) < t + 45 && (this.pruneKills++, this.run.score += 50, Q(this, r.x, r.y, 3), r.destroy()); }), this.enemies.getChildren().map(e => e).filter(e => e.active && n.Math.Distance.Between(this.player.x, this.player.y, e.x, e.y) < t).sort((e, t) => n.Math.Distance.Between(this.player.x, this.player.y, e.x, e.y) - n.Math.Distance.Between(this.player.x, this.player.y, t.x, t.y)).slice(0, 3).forEach(e => { e.setData(`shieldStunUntil`, this.time.now + 450), this.hitEnemy(e, 1, !0); });
        let r = this.add.circle(this.player.x, this.player.y, 22, L.green, .12).setStrokeStyle(6, L.cyan, .9).setDepth(6);
        this.tweens.add({ targets: r, scale: t / 22, alpha: 0, duration: 360, ease: `Cubic.out`, onComplete: () => r.destroy() }), Q(this, this.player.x, this.player.y, 34), this.time.delayedCall(420, () => this.scorePrune()), this.time.delayedCall(900, () => this.setLesson(`SHIELD ACTIVE // 3 SECONDS TOTAL`, 1900)), this.updateHud();
    }
    scorePrune() { let e = ``, t = 0; this.pruneKills >= 8 ? (e = `PERFECT SHIELD`, t = 3e3, this.run.perfect++, this.events.emit(D.PERFECT_PRUNE, { kills: this.pruneKills })) : this.pruneKills >= 5 ? (e = `GREAT SHIELD`, t = 1200) : this.pruneKills >= 3 ? (e = `GOOD SHIELD`, t = 500) : this.pruneKills === 1 && (e = `TIMELY SHIELD`, t = 250), e && (this.run.score += t, this.banner(`${e}\n${this.pruneKills} SHOTS · +${t.toLocaleString()}`, e.startsWith(`PERFECT`) ? I.gold : I.green), $(this, 190, .35, .09)), this.updateHud(); }
    damagePlayer() {
        if (!(this.challenge || this.windfall || this.waveClearing) && !(this.invincible || this.time.now < this.invulnUntil)) {
            if (this.waveDamage = !0, this.invulnUntil = this.time.now + M.damageInvuln, this.chain = 0, this.events.emit(D.PLAYER_DAMAGED, { stage: this.stage }), this.cameras.main.shake(250, .022), this.cameras.main.flash(140, 240, 55, 70, !1), W(this.stage === 0 && !this.grafted ? `lifeLost` : `damage`), Q(this, this.player.x, this.player.y, 20), this.grafted && this.rescuedWing?.active) {
                this.rescuedWing.destroy(), this.rescuedWing = void 0, this.grafted = !1, this.banner(`DUAL CANOPY BROKEN
SINGLE FIGHTER REMAINS`, I.danger), this.setLesson(`RESCUED WING LOST // FIREPOWER RETURNED TO NORMAL`, 1900), this.updateHud();
                return;
            }
            if (this.stage > 0)
                this.stage--, this.growth = 0, this.applyStage(!1), this.banner(`STRUCTURAL BREAK
WEAPON RETAINED`, I.danger);
            else {
                this.lives--;
                let e = this.weaponLevel > 0;
                e && this.weaponLevel--, this.weaponCharge = 0, this.applyStage(!1), this.banner(e ? `SEEDLING LOST
WEAPON -1` : `SEEDLING LOST`, I.danger), this.lives <= 0 && this.endRun();
            }
            this.updateHud();
        }
    }
    spawn(e, t = `leftArc`) {
        if (e === `boss`) {
            this.spawnCanopyTyrant();
            return;
        }
        let n = N[e], r = this.waveSpawned, i = Math.floor(r / 8), a = r % 8, o = !this.isCanopyRush() && e === `bat` && i === 0 && (a === 3 || this.run.wave >= 4 && a === 4), s = this.enemies.create(-35, -35, o ? `leader` : e);
        s.kind = e, s.hp = o ? 2 : n.hp, s.homeX = 54 + a * 53, s.homeY = 112 + i * 42, s.phase = this.rng.range(0, Math.PI * 2), s.diving = !1, s.settled = !1, s.returning = !1, s.formationIndex = r, s.lastFire = 0, s.setData(`leader`, o).setData(`formationRow`, i).setData(`mutateAt`, this.run.wave >= 2 && !o && e === `bat` && r % 7 == 2 ? this.waveStart + this.rng.range(10500, 14500) : 0).setData(`motionDeadline`, this.time.now + 4800).setDepth(3).setScale(o ? 1.18 : e === `borer` ? 1.15 : 1), t === `guardian` && (s.hp = 8, s.setData(`guardian`, !0).setScale(1.55).setTexture(`leaderCracked`), this.banner(`BORER GUARDIAN
ARMOURED ESCORT COMMANDER`, I.danger), W(`boss`)), this.flyEntry(s, t === `guardian` ? `sweep` : t);
    }
    spawnCanopyTyrant() {
        let e = this.enemies.create(240, -90, `canopyTyrant`);
        e.kind = `boss`, e.hp = N.boss.hp, e.homeX = 240, e.homeY = 180, e.phase = 0, e.diving = !1, e.settled = !1, e.returning = !1, e.formationIndex = -10, e.lastFire = 0, e.setData(`boss`, !0).setData(`bossDamageStage`, 0).setData(`formationRow`, -1).setData(`motionDeadline`, this.time.now + 3600).setDepth(4).setScale(1.08), e.body.setSize(96, 82), this.bossDamageFx.forEach(e => e.destroy()), this.bossDamageFx = [], this.tweens.killTweensOf(this.lessonText), this.lessonText.setVisible(!1).setText(``), this.bossHpText.setText(`CANOPY TYRANT  ${e.hp} / ${N.boss.hp}`).setVisible(!0), this.bossHpFill.setSize(212, 7).setVisible(!0), this.children.getByName(`bossHpTrack`)?.setVisible(!0), this.notice.setY(300), this.banner(`THE CANOPY TYRANT
ROOT CROWN ASCENDS`, I.danger), this.tweens.add({ targets: e, y: e.homeY, duration: 2500, ease: `Sine.out`, onComplete: () => { e.active && (e.settled = !0, e.setData(`motionDeadline`, 0)); } });
    }
    addBossDamage(e, t) { ([[[-28, -18, -34], [24, -10, 42]], [[-12, 8, -18], [30, 18, 26]], [[-2, -26, 0], [0, 24, 90]]][t - 1] || []).forEach(([n, r, i]) => { let a = this.add.rectangle(e.x + n, e.y + r, 4, t === 3 ? 42 : 26, t === 3 ? L.gold : L.danger, .95).setAngle(i).setDepth(6); a.setData(`bossOffsetX`, n).setData(`bossOffsetY`, r), this.bossDamageFx.push(a); }); let n = t === 1 ? `ROOT ARMOR CRACKED` : t === 2 ? `TYRANT SPLINTERING` : `CORE EXPOSED // FINISH IT`; this.banner(n, t === 3 ? I.gold : I.danger), this.cameras.main.flash(100, t === 3 ? 255 : 210, t === 3 ? 205 : 75, 55, !1), W(`bossPhase`); }
    flyEntry(e, t) { let r = t === `rightArc` || t === `cross` && e.formationIndex % 2 == 1, i = new n.Math.Vector2(r ? 520 : -40, t === `sweep` ? -25 : 80 + e.formationIndex % 3 * 28), a = new n.Math.Vector2(r ? 370 : 110, t === `sweep` ? 15 : 230), o = new n.Math.Vector2(r ? 465 : 15, t === `sweep` ? 280 : 340), s = new n.Math.Vector2(e.homeX, e.homeY), c = new n.Curves.CubicBezier(i, a, o, s); e.setPosition(i.x, i.y); let l = this.run.wave === 0 ? 4200 : Math.max(1050, 1500 - this.run.wave * 30); this.run.wave >= 4 && !this.isCanopyRush() && this.time.delayedCall(Math.round(l * .62), () => e.active && this.player.active && this.enemyFire(e)), this.tweens.addCounter({ from: 0, to: 1, duration: l, ease: `Sine.inOut`, onUpdate: t => { if (e.active) {
            let n = t.getValue() ?? 0, i = c.getPoint(n);
            e.setPosition(i.x, i.y), faceFlightPath(e, c, n, true);
        } }, onComplete: () => { e.active && (e.setAngle(0), e.settled = !0, e.setPosition(e.homeX, e.homeY)); } }); }
    updateEnemies(e, t) { let n = Math.sin((e - this.waveStart) * .00105) * 18, r = Math.sin((e - this.waveStart) * .0018) * 3; this.enemies.getChildren().forEach(i => { let a = i; if (!a.active)
        return; applyEnemyFeedback(a, e); animateEnemy(a, e); if (a.phase += t * .001, e < (a.getData(`shieldStunUntil`) || 0))
        return; if (a.getData(`boss`)) {
        if (a.settled) {
            a.x = 240 + Math.sin((e - this.waveStart) * .0011) * 138, a.y = 180 + Math.sin((e - this.waveStart) * .0021) * 25;
            this.bossDamageFx.forEach(e => e.setPosition(a.x + (e.getData(`bossOffsetX`) || 0), a.y + (e.getData(`bossOffsetY`) || 0))), e - a.lastFire > 1150 && (this.enemyFire(a), a.lastFire = e);
        }
        return;
    } let o = a.getData(`mutateAt`) || 0; o && e >= o && !a.getData(`transformed`) && a.settled && (a.setData(`transformed`, !0).setData(`mutateAt`, 0).setTexture(`wasp`).setScale(1.12), a.hp++, Q(this, a.x, a.y, 12), this.setLesson(`BLIGHT BAT MUTATED // NEW ATTACK PATTERN`, 1500), $(this, 180, .18, .05)); let s = a.getData(`motionDeadline`) || 0; !a.settled && s && e > s && (a.diving = !1, a.returning = !1, a.settled = !0, a.setAngle(0).setPosition(a.homeX + n, a.homeY + r), a.setData(`motionDeadline`, 0)), a.settled && !a.diving && !a.returning && (a.x = a.homeX + n, a.y = a.homeY + r + Math.sin(a.phase) * 1.5); }), !this.isCanopyRush() && e >= this.nextDiveAt && this.beginFormationDive(e), this.run.wave > 0 && !this.isCanopyRush() && e >= this.nextEnemyFireAt && this.formationFire(e), this.run.wave === 2 && !this.captureUsed && e > this.waveStart + 9800 && this.beginRootSnare(); }
    beginFormationDive(e) { let t = Math.min(4, 1 + Math.floor(this.run.wave / 2)), n = this.enemies.getChildren().filter(e => e.active && e.diving).length; if (n >= t) {
        this.nextDiveAt = e + 350;
        return;
    } let r = this.enemies.getChildren().map(e => e).filter(t => t.active && t.settled && !t.diving && !t.returning && !t.getData(`isCaptor`) && !t.getData(`boss`) && e >= (t.getData(`shieldStunUntil`) || 0) && t.kind !== `spore` && t.kind !== `small`); if (!r.length) {
        this.nextDiveAt = e + 450;
        return;
    } let i = r.filter(e => e.getData(`leader`)), a = i.length && this.rng.next() < .58 ? i[this.rng.int(i.length)] : r[this.rng.int(r.length)], o = [a], s = r.filter(e => e !== a && !e.getData(`leader`) && e.getData(`formationRow`) === a.getData(`formationRow`)).sort((e, t) => Math.abs(e.homeX - a.homeX) - Math.abs(t.homeX - a.homeX)); if (a.getData(`leader`))
        o.push(...s.slice(0, 2));
    else {
        let e = this.rng.next(), t = this.run.wave >= 4 && e < .28 ? 2 : +(this.run.wave >= 1 && e < .5);
        o.push(...s.slice(0, t));
    } let c = o.length > 1 ? ++this.attackSerial : 0; c && this.escortTargets.set(c, o.length), o.splice(Math.max(0, t - n)), c && this.escortTargets.set(c, o.length), o.forEach((t, n) => this.primeDive(t, e + n * 150, c, n)); let l = .48 + .52 * (this.enemies.countActive() / Math.max(1, this.waveData().spawns.length)), u = this.run.wave === 0 ? 2100 : this.run.wave === 1 ? 1650 : 1150, d = this.run.wave === 0 ? 3600 : this.run.wave === 1 ? 2200 : 1700; this.nextDiveAt = e + this.rng.range(u, d) * l; }
    primeDive(e, t, n = 0, r = 0) { if (!e.active)
        return; let i = b({ wave: this.run.wave, kind: e.kind, serial: this.attackPatternSerial++, transformed: !!e.getData(`transformed`), x: e.x, y: e.y, playerX: this.player.x, escort: r === 0 ? 0 : r % 2 ? 1 : -1 }); e.diving = !0, e.settled = !1, e.setData(`divePlan`, i).setData(`motionDeadline`, t + i.warningMs + i.duration + 1800).setData(`escortAttack`, n); setDiveWarning(e, true, this.time.now); let a = this.add.rectangle(i.end.x, 604, 36, 4, i.type === `charge` ? L.danger : L.gold, .8).setDepth(6); this.tweens.add({ targets: a, alpha: .15, duration: 120, yoyo: !0, repeat: Math.ceil(i.warningMs / 240) }), this.time.delayedCall(Math.max(0, t - this.time.now) + i.warningMs, () => { a.destroy(), e.active && this.executeDive(e); }); }
    executeDive(e) { if (!e.active)
        return; setDiveWarning(e, false, this.time.now); let t = e.getData(`divePlan`) || b({ wave: this.run.wave, kind: e.kind, serial: this.attackPatternSerial++, x: e.x, y: e.y, playerX: this.player.x, transformed: !!e.getData(`transformed`) }), r = new n.Curves.CubicBezier(new n.Math.Vector2(e.x, e.y), new n.Math.Vector2(t.c1.x, t.c1.y), new n.Math.Vector2(t.c2.x, t.c2.y), new n.Math.Vector2(t.end.x, t.end.y)), i = t.duration; this.time.delayedCall(Math.round(i * .42), () => e.active && e.diving && this.player.active && this.enemyFire(e)), (this.run.wave >= 4 || e.getData(`transformed`)) && this.time.delayedCall(Math.round(i * .7), () => e.active && e.diving && this.player.active && this.enemyFire(e)), this.tweens.addCounter({ from: 0, to: 1, duration: i, ease: t.type === `charge` ? `Sine.in` : `Sine.inOut`, onUpdate: n => { if (e.active) {
            let i = n.getValue() ?? 0, a = r.getPoint(i);
            e.setPosition(a.x, a.y), faceFlightPath(e, r, i);
        } }, onComplete: () => this.returnToFormation(e) }); }
    returnToFormation(e) { e.active && (e.returning = !0, e.diving = !1, e.setData(`rescueWindow`, !1).setData(`motionDeadline`, this.time.now + 1800).setAngle(0).setPosition(e.homeX, -35), this.tweens.add({ targets: e, y: e.homeY, duration: 900, ease: `Sine.out`, onComplete: () => { e.active && (e.returning = !1, e.settled = !0, e.setData(`motionDeadline`, 0), e.getData(`isCaptor`) && e.getData(`holding`) && this.scheduleCaptorRaid(e)); } })); }
    formationFire(e) { let t = this.enemies.getChildren().map(e => e).filter(t => t.active && t.settled && !t.diving && !t.returning && !t.getData(`isCaptor`) && !t.getData(`boss`) && e >= (t.getData(`shieldStunUntil`) || 0) && t.kind !== `small`); if (t.length) {
        let n = this.run.wave >= 5 && this.rng.next() < .35 ? 2 : 1;
        for (let r = 0; r < n; r++) {
            let n = t[this.rng.int(t.length)];
            this.enemyFire(n), n.lastFire = e;
        }
    } let n = .5 + .5 * (this.enemies.countActive() / Math.max(1, this.waveData().spawns.length)), r = this.run.wave === 0 ? 1750 : this.run.wave === 1 ? 1100 : Math.max(540, 780 - this.run.wave * 18), i = this.run.wave === 0 ? 2450 : this.run.wave === 1 ? 1650 : Math.max(850, 1250 - this.run.wave * 22); this.nextEnemyFireAt = e + this.rng.range(r, i) * n; }
    beginRootSnare() { this.captureUsed = !0; let e = this.player.x < 240 ? 420 : 60, t = this.enemies.create(e, -55, `rootCaptor`); t.kind = `borer`, t.hp = 6, t.homeX = e, t.homeY = 105, t.phase = 0, t.diving = !0, t.settled = !1, t.returning = !1, t.formationIndex = -2, t.lastFire = 0, t.setData(`isCaptor`, !0).setData(`formationRow`, -1).setData(`motionDeadline`, this.time.now + 5200).setDepth(5).setScale(1.12), this.snareEnemy = t, this.banner(`ROOT CAPTOR DESCENDING`, I.danger), this.setLesson(`CAPTOR CRAFT IS ALIGNING A ROOT BEAM`, 2600), this.tweens.add({ targets: t, x: this.player.x, y: 245, duration: 1150, ease: `Sine.inOut`, onComplete: () => { t.active && (t.diving = !1, this.snareBeam = this.add.rectangle(t.x, t.y + 24 + 350 / 2, 72, 350, 6675577, .2).setStrokeStyle(4, 15911244, .95).setDepth(2), this.tweens.add({ targets: this.snareBeam, alpha: { from: .12, to: .46 }, duration: 160, yoyo: !0, repeat: 12 }), t.setData(`snareUntil`, this.time.now + 3100), this.setLesson(`MOVE OUTSIDE THE GOLD ROOT BEAM`, 2800)); } }); }
    updateCapture(e) { if (this.rescuedWing?.active && this.player.active) {
        let e = 54 + this.stage * 5;
        (this.player.x + e * this.wingSide > 455 || this.player.x + e * this.wingSide < 25) && (this.wingSide *= -1), this.rescuedWing.setPosition(this.player.x + e * this.wingSide, this.player.y).setAngle(0);
    } this.capturedWing?.active && this.snareEnemy?.active && this.capturedWing.setPosition(this.snareEnemy.x, this.snareEnemy.y + 45).setAngle(this.snareEnemy.angle); let t = this.snareEnemy; if (!t?.active || !this.snareBeam?.active)
        return; this.snareBeam.x = t.x; let n = t.getData(`snareUntil`) || 0; this.player.active && e < n && Math.abs(this.player.x - t.x) < 36 && this.player.y > t.y ? this.capturePlayer(t) : n && e >= n && (this.snareBeam.destroy(), this.snareBeam = void 0, this.snareEnemy = void 0, t.setData(`isCaptor`, !1), this.returnToFormation(t), this.setLesson(`ROOT SNARE EVADED`, 1400)); }
    capturePlayer(e) { if (this.player.active) {
        if (this.waveDamage = !0, this.snareBeam?.destroy(), this.snareBeam = void 0, this.capturedStage = this.stage, e.setData(`holding`, !0).setData(`corruptionHits`, 0), this.capturedWing = this.physics.add.sprite(e.x, e.y + 45, `playerSheet`, this.stage).setDepth(4).setScale(A[this.stage].scale).setTint(12610815), this.lives--, this.weaponLevel > 0 && this.weaponLevel--, this.weaponCharge = 0, this.player.setActive(!1).setVisible(!1), this.player.body.enable = !1, this.banner(`ARBORWING CAPTURED`, I.danger), this.setLesson(`CAPTOR WILL ATTACK // STRIKE DURING GOLD RESCUE WINDOW`, 3100), $(this, 72, .45, .16), this.updateHud(), this.tweens.add({ targets: e, y: -55, duration: 600, ease: `Sine.in`, onComplete: () => this.returnToFormation(e) }), this.lives <= 0) {
            this.time.delayedCall(750, () => this.endRun());
            return;
        }
        this.time.delayedCall(900, () => { this.stage = 0, this.growth = 0, this.pruneCharge = 0, this.applyStage(!1), this.player.setPosition(240, 460).setActive(!0).setVisible(!0), this.player.body.enable = !0, this.invulnUntil = this.time.now + 1600, this.banner(`RESERVE SEEDLING DEPLOYED`, I.green), this.updateHud(); });
    } }
    scheduleCaptorRaid(e) { e.getData(`raidScheduled`) || (e.setData(`raidScheduled`, !0), this.time.delayedCall(1850, () => { e.setData(`raidScheduled`, !1), e.active && e.getData(`holding`) && this.capturedWing?.active && this.captorRaid(e); })); }
    captorRaid(e) { if (!e.active)
        return; e.settled = !1, e.diving = !0, e.setData(`rescueWindow`, !0).setData(`motionDeadline`, this.time.now + 3600).setTint(16769131), this.banner(`RESCUE WINDOW OPEN`, I.gold), this.setLesson(`ATTACK THE CAPTOR DURING ITS DIVE`, 2100); let t = n.Math.Clamp(this.player.x + this.rng.range(-55, 55), 60, 420); this.time.delayedCall(520, () => e.active && this.enemyFire(e)), this.time.delayedCall(820, () => e.active && this.enemyFire(e)), this.tweens.add({ targets: e, x: t, y: 405, angle: e.x < 240 ? 38 : -38, duration: 1050, ease: `Sine.in`, onComplete: () => this.returnToFormation(e) }); }
    corruptCapturedWing(e) { let t = this.time.now; if (t - (e.getData(`lastCorruptAt`) || 0) < 700)
        return; e.setData(`lastCorruptAt`, t); let n = (e.getData(`corruptionHits`) || 0) + 1; if (e.setData(`corruptionHits`, n), this.setLesson(n < 3 ? `CAPTIVE SHIELD HIT ${n}/3 // WAIT FOR THE DIVE` : `CAPTURED ARBORWING CORRUPTED`, 1800), $(this, 95, .18, .08), n < 3)
        return; let r = e.x, i = e.y + 45; this.capturedWing?.destroy(), this.capturedWing = void 0, e.setData(`holding`, !1), this.snareEnemy = void 0; let a = this.enemies.create(r, i, `playerSheet`, this.capturedStage); a.kind = `borer`, a.hp = 3, a.homeX = 240, a.homeY = 140, a.phase = 0, a.diving = !0, a.settled = !1, a.returning = !1, a.formationIndex = -3, a.lastFire = 0, a.setData(`corrupted`, !0).setData(`formationRow`, -1).setData(`motionDeadline`, t + 4200).setDepth(4).setScale(A[this.capturedStage].scale).setTint(16732104), this.banner(`ARBORWING CORRUPTED`, I.danger), this.executeDive(a); }
    rescueCapturedWing(e) {
        e !== this.snareEnemy || !this.capturedWing?.active || !e.getData(`rescueWindow`) || (this.capturedWing.destroy(), this.capturedWing = void 0, this.snareBeam?.destroy(), this.snareBeam = void 0, this.snareEnemy = void 0, e.setData(`holding`, !1), this.grafted = !0, this.wingSide = this.player.x > 240 ? -1 : 1, this.rescuedWing = this.add.sprite(this.player.x + (54 + this.stage * 5) * this.wingSide, this.player.y, `playerSheet`, this.stage).setDepth(4).setScale(this.player.scaleX, this.player.scaleY), this.banner(`FULL-SIZE ARBORWING RESCUED
DUAL CANOPY ONLINE`, I.gold), this.setLesson(`MATCHED WINGS // BOTH FIRE TOGETHER`, 2800), this.run.score += 2500, Q(this, e.x, e.y, 34), W(`rescue`));
    }
    enemyFire(e) { if (this.challenge || this.windfall || this.waveClearing || !e.active || !this.player.active || this.bullets.countActive() >= 28)
        return; let t = this.run.wave === 0 ? this.rng.range(-.2, .2) : this.run.wave === 1 ? this.rng.range(-.1, .1) : this.rng.range(-.045, .045), r = n.Math.Angle.Between(e.x, e.y, this.player.x, this.player.y) + t, i = M.enemyProjectiles, a = 1 + Math.min(this.run.wave, 12) * .035; $(this, e.kind === `borer` ? 175 : e.kind === `spore` ? 280 : 350, .07, .03, "enemyFire"), e.getData(`boss`) ? [-.38, -.19, 0, .19, .38].forEach(t => this.launchHostile(e.x, e.y + 30, `barkDrill`, r + t, (i.drillSpeed + 35) * a, `drill`)) : e.getData(`guardian`) ? [-.24, 0, .24].forEach(t => this.launchHostile(e.x, e.y + 22, `barkDrill`, r + t, i.drillSpeed * a, `drill`)) : e.getData(`isCaptor`) ? [-.2, 0, .2].forEach(t => this.launchHostile(e.x, e.y + 22, `barkDrill`, r + t, (i.drillSpeed + 18) * a, `drill`)) : e.getData(`transformed`) ? [-.16, 0, .16].forEach(t => this.launchHostile(e.x, e.y + 13, `blightDart`, r + t, (i.dartSpeed + 20) * a, `dart`)) : e.kind === `borer` ? (this.launchHostile(e.x - 5, e.y + 15, `barkDrill`, r - .12, i.drillSpeed * a, `drill`), this.launchHostile(e.x + 5, e.y + 15, `barkDrill`, r + .12, i.drillSpeed * a, `drill`)) : e.kind === `spore` ? this.launchHostile(e.x, e.y + 15, `sporeSeed`, r, i.sporeSpeed * a, `spore`) : this.launchHostile(e.x, e.y + 13, `blightDart`, r, i.dartSpeed * a, `dart`); }
    launchHostile(e, t, n, r, i, a) { if (this.bullets.countActive() >= 28)
        return; let o = this.bullets.create(e, t, n); o.setVelocity(Math.cos(r) * i, Math.sin(r) * i).setRotation(r - Math.PI / 2).setDepth(3).setData(`hostile`, !0).setData(`projectileKind`, a).setData(`baseVx`, Math.cos(r) * i).setData(`wobblePhase`, this.rng.range(0, Math.PI * 2)); let s = o.body, c = a === `drill` ? 9 : a === `spore` ? 10 : 8; s.setSize(c, c, !0), s.setCollideWorldBounds(!0), s.onWorldBounds = !0; }
    updateHostileBullets(e, t) { this.bullets.getChildren().forEach(t => { let n = t; if (!n.active)
        return; n.getData(`projectileKind`) === `spore` && n.setVelocityX((n.getData(`baseVx`) || 0) + Math.sin(e * .008 + (n.getData(`wobblePhase`) || 0)) * M.enemyProjectiles.sporeWobble); let r = n.body.velocity; n.setRotation(Math.atan2(r.y, r.x) - Math.PI / 2); }); }
    hitEnemy(e, t, n) {
        if (!e.active)
            return;
        if (this.challenge) {
            if (this.challenge.finishing || !e.getData(`challengeTarget`) || n)
                return;
            let { x: t, y: r } = e;
            e.destroy(), this.rushDestroyed++, this.run.score += o.targetScore, Q(this, t, r, 6), W(`seed`), this.updateHud();
            return;
        }
        if (e === this.snareEnemy && e.getData(`holding`) && !e.getData(`rescueWindow`) && !n) {
            this.corruptCapturedWing(e);
            return;
        }
        e.hp -= t;
        let r = !!e.getData(`boss`);
        if (r) {
            let t = Math.max(0, e.hp);
            this.bossHpFill.setSize(212 * t / N.boss.hp, 7), this.bossHpText.setText(`CANOPY TYRANT  ${t} / ${N.boss.hp}`), this.cameras.main.shake(55, .004), $(this, 112, .055, .05, "hit");
        }
        if (flashEnemyHit(this, e, r ? 100 : 55), e.hp > 0) {
            e.getData(`leader`) && e.setTexture(`leaderCracked`), $(this, 150, .03, .03, "hit");
            return;
        }
        let { x: i, y: a, kind: s } = e, c = e.getData(`formationRow`), l = e.getData(`escortAttack`), u = !!e.getData(`leader`), d = e.diving;
        if (r && (this.bossHpFill.setVisible(!1), this.bossHpText.setVisible(!1), this.children.getByName(`bossHpTrack`)?.setVisible(!1), this.banner(`CANOPY TYRANT
ROOT CROWN SHATTERED`, I.gold)), this.isCanopyRush() && e.formationIndex >= 0 && this.rushDestroyed++, l) {
            let e = (this.escortKills.get(l) || 0) + 1, t = this.escortTargets.get(l) || 0;
            this.escortKills.set(l, e), e === t && (this.run.score += t >= 3 ? 2500 : 1200, this.banner(t >= 3 ? `CONVOY BREAK
+2,500` : `CONVOY BREAK
+1,200`, I.gold));
        }
        this.rescueCapturedWing(e), e === this.snareEnemy && (this.snareBeam?.destroy(), this.snareBeam = void 0, this.snareEnemy = void 0), e.destroy();
        let f = N[s], p = u ? 300 : f.score, m = d ? 2 : 1, h = this.chain >= 100 ? 2.5 : this.chain >= 50 ? 2 : this.chain >= 25 ? 1.5 : this.chain >= 10 ? 1.25 : this.chain >= 5 ? 1.1 : 1;
        if (this.run.score += Math.round(p * m * A[this.stage].mult * h), this.run.kills++, this.chain++, this.chainUntil = this.time.now + M.chainMs, c >= 0 && !this.clearedRows.has(c) && (this.enemies.getChildren().some(e => { let t = e; return t.active && t.getData(`formationRow`) === c; }) || (this.clearedRows.add(c), this.run.score += 500, this.banner(`FORMATION ROW
+500`, I.green))), !n) {
            let e = this.pruneCharge;
            this.pruneCharge = Math.min(M.pruneChargeMax, this.pruneCharge + f.pruneCharge), e < M.pruneChargeMax && this.pruneCharge === M.pruneChargeMax && !this.pruneReadyAnnounced && (this.pruneReadyAnnounced = !0, this.setLesson(this.stage > 0 ? `TREE SHIELD READY // CLEAR DANGER · GROWTH -1` : `TREE SHIELD CHARGED // GROW FIRST`, 3300), W(`shieldReady`));
        }
        if (this.maybeDropGrowthSeed(i, a, s), n || (this.maybeDropWeaponCore(i, a, s), this.maybeDropVictoryTurbo(i, a, s), this.maybeDropBoom(i, a, s)), this.events.emit(D.ENEMY_KILLED, { kind: s, prune: n }), enemyDeathFx(this, i, a, s, r), $(this, r ? 72 : s === `borer` ? 90 : 230, r ? .15 : .06, r ? .13 : .06, "kill"), s === `spore`)
            for (let e = 0; e < 3; e++) {
                let t = this.enemies.create(i, a, `small`);
                t.kind = `small`, t.hp = 1, t.homeX = i, t.homeY = a, t.phase = e * 2, t.diving = !0, t.settled = !1, t.returning = !1, t.formationIndex = -1, t.lastFire = 999999, t.setVelocity((e - 1) * 75, 90);
            }
        this.updateHud();
    }
    waveData(e = this.run.wave) { return P[Math.min(e, P.length - 1)]; }
    isCanopyRush() { return !!this.challenge; }
    startWave(e) { this.lessonText?.setY(116), this.bonusIntro?.card.destroy(!0), this.bonusIntro = void 0, this.challenge = void 0, this.run.wave = e, this.waveStart = this.time.now, this.waveSpawned = 0, this.waveKillsStart = this.run.kills, this.waveScoreStart = this.run.score, this.waveClearing = !1, this.waveDamage = !1, this.clearedRows.clear(), this.escortKills.clear(), this.escortTargets.clear(), this.rushTargets = 0, this.rushDestroyed = 0, this.rushShotsFired = 0, this.rushShotsHit = 0, this.nextDiveAt = this.waveStart + (e === 0 ? 18500 : 6500), this.nextEnemyFireAt = this.waveStart + (e === 0 ? 999999 : 5600); let t = this.waveData(e), n = String(e + 1).padStart(2, `0`); this.waveText.setText(`WAVE\n${n}`), this.badgeText.setText(`◆ `.repeat(Math.min(e + 1, 8)).trim()), this.banner(`${this.isCanopyRush() ? `BONUS ` : ``}WAVE ${n}\n${t.name}`, this.isCanopyRush() ? I.green : I.gold), this.events.emit(D.WAVE_STARTED, { wave: e + 1 }); let r = d(e); this.sectorWash?.setFillStyle(r.color, .065), this.setLesson(`${r.name} // ${r.hint}`, 3e3), W(e === 9 ? `boss` : e % 3 == 0 ? `sector` : `wave`); }
    updateWaves(e) { let t = this.waveData(); for (; this.waveSpawned < t.spawns.length && e - this.waveStart >= t.spawns[this.waveSpawned].delay;) {
        let e = t.spawns[this.waveSpawned];
        this.spawn(e.type, e.pattern), this.waveSpawned++;
    } this.waveSpawned === t.spawns.length && this.enemies.countActive() === 0 && this.pickups.countActive() === 0 && !this.waveClearing && (this.clearTouchState(), this.roundSequence()); }
    roundSequence() { this.run.clearedWaves = Math.max(this.run.clearedWaves || 0, this.run.wave + 1), this.waveDamage || (this.run.cleanWaves = 1), this.waveClearing = !0, this.bullets.clear(!0, !0); let e = this.run.wave + 1, t = e === P.length, n = this.add.rectangle(240, 350, 402, 224, L.panel, .99).setStrokeStyle(3, L.gold), r = this.add.text(240, 282, t ? `THE TYRANT HAS FALLEN` : `CANOPY ${String(e).padStart(2, `0`)} SECURED`, R(18, I.gold)).setOrigin(.5), i = s(this.run.wave), a = i === `challenge` ? `CANOPY CHALLENGE` : i === `windfall` ? `WINDFALL GAUNTLET` : this.waveData(this.run.wave + 1).name, o = this.add.text(240, 330, `BLIGHT CLEARED  ${this.run.kills - this.waveKillsStart}\nCHAIN          ${this.chain}\n+${wavePoints(this.run.score, this.waveScoreStart)} POINTS THIS ATTEMPT\n\n${t ? `VICTORY // THE CANOPY ENDURES` : `NEXT // ${a}`}`, R(13, I.text)).setOrigin(.5, 0).setAlign(`center`).setLineSpacing(8), c = this.add.container(0, 0, [n, r, o]).setDepth(25).setAlpha(0); this.tweens.add({ targets: c, alpha: 1, duration: 220 }), W(t ? `victory` : `clear`), this.time.delayedCall(clearCardMs(e, t), () => { c.destroy(!0), t ? this.endRun(!0) : i === `challenge` ? this.startChallenge(this.run.wave + 1) : i === `windfall` ? this.startWindfall(this.run.wave + 1) : this.startWave(this.run.wave + 1); }); }
    showBonusIntro(e) {
        this.bonusIntro?.card.destroy(!0), this.clearTouchState(), this.player.setVelocity(0, 0), this.shots.clear(!0, !0), this.bullets.clear(!0, !0), this.tweens.killTweensOf(this.notice), this.notice.setVisible(!1), this.lessonText.setY(128).setVisible(!1), this.bonusText.setVisible(!1);
        let t = e === `challenge`, n = this.add.rectangle(240, 340, 418, 266, L.panel, .99).setStrokeStyle(3, L.gold), r = this.add.text(240, 234, `TREE ARCADE // BONUS STAGE`, R(11, I.green)).setOrigin(.5).setLetterSpacing(1), i = this.add.text(240, 278, t ? `CHALLENGE ROUND` : `BONUS ROUND`, R(26, I.gold)).setOrigin(.5), a = this.add.text(240, 316, t ? `CANOPY CHALLENGE` : `WINDFALL GAUNTLET`, R(15, I.green)).setOrigin(.5), o = this.add.text(240, 359, t ? `SHOOT ALL 40 TARGETS · NO ENEMY FIRE
PERFECT BONUS: 10,000 POINTS` : `DODGE LIMBS · COLLECT GOLD SEEDS
NO LIVES LOST · CLEAN RUN EARNS A CORE`, R(12, I.text)).setOrigin(.5).setAlign(`center`).setLineSpacing(9), s = this.add.text(240, 433, `GET READY`, R(22, I.gold)).setOrigin(.5), c = this.add.container(0, 0, [n, r, i, a, o, s]).setDepth(26);
        this.bonusIntro = { elapsed: 0, phase: `title`, card: c, prompt: s, repeat: markBonusIntro(this.game, e) }, W(t ? `challenge` : `windfallIntro`);
    }
    updateBonusIntro(e) { let t = this.bonusIntro; if (!t || this.paused)
        return; t.elapsed += e; let n = a(introPhaseTime(t.elapsed, t.repeat)); if (n !== t.phase) {
        if (t.phase = n, n === `complete`) {
            t.card.destroy(!0), this.bonusIntro = void 0, this.bonusText.setVisible(!0), this.lessonText.setVisible(!0), this.setLesson(this.challenge ? `CHALLENGE ROUND // NO ENEMY FIRE · LIVES SAFE` : `WINDFALL BONUS // DODGE LIMBS · COLLECT GOLD SEEDS`, 2400);
            return;
        }
        t.prompt.setText(n === `ready` ? `READY…` : `GO!`).setColor(n === `go` ? I.green : I.gold), W(n === `ready` ? `ready` : `go`);
    } }
    startChallenge(e) {
        this.challenge || (this.clearTouchState(), this.controllerFireHeld = !1, this.shots.clear(!0, !0), this.bullets.clear(!0, !0), this.pickups.clear(!0, !0), this.enemies.clear(!0, !0), this.challenge = { elapsed: 0, spawned: 0, escaped: 0, nextWave: e, finishing: !1 }, this.waveClearing = !1, this.rushDestroyed = 0, this.rushShotsFired = 0, this.rushShotsHit = 0, this.rushTargets = o.targets, this.player.setVelocity(0, 0).setPosition(240, 460).setAlpha(1), this.waveText.setText(`BONUS
SHOOT`), this.turboText.setVisible(!1), this.bonusText = this.add.text(240, 86, ``, R(11, I.gold)).setOrigin(.5).setAlign(`center`).setDepth(22).setBackgroundColor(`#020906`).setPadding(8, 4, 8, 4), this.showBonusIntro(`challenge`), this.updateFireHud());
    }
    updateChallenge(e) { let t = this.challenge; if (!(this.bonusIntro || !t || t.finishing)) {
        for (t.elapsed += e; t.spawned < o.targets && t.elapsed >= o.firstSpawn + t.spawned * o.interval;) {
            let e = t.spawned++, r = c(e, +(t.nextWave === 6)), i = this.enemies.create(r.start.x, r.start.y, `bat`);
            i.kind = `bat`, i.hp = 1, i.formationIndex = e, i.setDepth(3).setTint(16770195).setData(`challengeTarget`, !0).setData(`expiresAt`, this.time.now + r.duration + 250);
            let a = new n.Curves.CubicBezier(new n.Math.Vector2(r.start.x, r.start.y), new n.Math.Vector2(r.c1.x, r.c1.y), new n.Math.Vector2(r.c2.x, r.c2.y), new n.Math.Vector2(r.end.x, r.end.y));
            this.tweens.addCounter({ from: 0, to: 1, duration: r.duration, ease: `Linear`, onUpdate: e => { if (i.active) {
                    let t = a.getPoint(e.getValue() ?? 0);
                    i.setPosition(t.x, t.y);
                } }, onComplete: () => { i.active && this.challenge === t && (i.destroy(), t.escaped++); } });
        }
        this.enemies.getChildren().forEach(e => { let n = e; n.active && this.time.now > n.getData(`expiresAt`) && (n.destroy(), t.escaped++); }), this.bonusText.setText(`HITS ${this.rushDestroyed}/${o.targets} · MISSED ${t.escaped} · LEFT ${o.targets - this.rushDestroyed - t.escaped}`), t.spawned === o.targets && this.rushDestroyed + t.escaped === o.targets && this.finishChallenge();
    } }
    finishChallenge() { let e = this.challenge; if (!e || e.finishing)
        return; e.finishing = !0, this.shots.clear(!0, !0), this.player.setVelocityX(0), this.bonusText.destroy(); let t = l({ destroyed: this.rushDestroyed, escaped: e.escaped, shots: this.rushShotsFired, hits: this.rushShotsHit }); this.run.score += t.bonus; let n = this.add.rectangle(240, 342, 402, 224, L.panel, .99).setStrokeStyle(3, L.gold), r = this.add.text(240, 342, `${t.perfect ? `PERFECT CANOPY!` : `CANOPY CHALLENGE COMPLETE`}\n\nTARGETS ${this.rushDestroyed} / ${o.targets} · MISSED ${e.escaped}\nSHOT ACCURACY ${t.accuracy}%\n${challengePoints(this.rushDestroyed, o.targetScore, t.bonus)}\n\nNEXT // ${this.waveData(e.nextWave).name}`, R(13, I.text)).setOrigin(.5).setAlign(`center`).setLineSpacing(5), i = this.add.container(0, 0, [n, r]).setDepth(25); W(t.perfect ? `perfect` : `clear`), this.updateHud(), this.time.delayedCall(3200, () => { this.sys.isActive() && (i.destroy(!0), this.challenge = void 0, this.startWave(e.nextWave), this.updateFireHud()); }); }
    updateShield(e) { if (this.shieldRing) {
        if (e >= this.shieldUntil) {
            this.shieldRing.destroy(), this.shieldRing = void 0, this.shieldUntil = 0, W(`shieldOff`), this.updateHud();
            return;
        }
        this.shieldRing.setPosition(this.player.x, this.player.y).setAlpha(e > this.shieldUntil - 700 ? Math.floor(e / 100) % 2 ? .3 : .9 : .85), this.pruneText.setText(`SHIELD ${(Math.max(0, this.shieldUntil - e) / 1e3).toFixed(1)}s`).setColor(I.gold);
    } }
    startWindfall(e) {
        this.windfall || (this.clearTouchState(), this.shots.clear(!0, !0), this.bullets.clear(!0, !0), this.bonusObjects.clear(!0, !0), this.windfall = { elapsed: 0, row: 0, collected: 0, bumps: 0, nextWave: e, finishing: !1 }, this.player.setVelocity(0, 0).setPosition(240, 460).setAlpha(1), this.bonusText = this.add.text(240, 84, ``, R(11, I.gold)).setOrigin(.5).setAlign(`center`).setDepth(22).setBackgroundColor(`#020906`).setPadding(8, 4, 8, 4), this.waveText.setText(`BONUS
DODGE`), this.showBonusIntro(`windfall`), this.updateHud(), this.updateFireHud());
    }
    updateWindfall(e) { let t = this.windfall; if (!(this.bonusIntro || !t || t.finishing)) {
        for (t.elapsed += e; t.row < x.rows && t.elapsed >= x.firstRow + t.row * x.rowInterval;) {
            let e = S(t.row++, this.run.seed);
            for (let t of e.hazards) {
                let e = this.bonusObjects.create(t, 80, `windfallLimb`);
                e.setDepth(3).setVelocityY(x.fallSpeed).setData(`bonusKind`, `limb`), e.body.setSize(40, 12, !0);
            }
            let n = this.bonusObjects.create(e.seedX, 80, `bonusSeed`);
            n.setDepth(4).setScale(1.25).setVelocityY(x.fallSpeed).setData(`bonusKind`, `seed`), n.body.setSize(13, 17, !0), this.decoratePickup(n, 23);
        }
        this.bonusObjects.getChildren().forEach(e => { let t = e; t.getData(`halo`)?.setPosition(t.x, t.y), t.y > 635 && t.destroy(); }), this.bonusText.setText(`WINDFALL ${Math.max(0, Math.ceil((x.duration - t.elapsed) / 1e3))}s · SEEDS ${t.collected}/${x.rows} · BUMPS ${t.bumps}`), t.elapsed >= x.duration && this.finishWindfall();
    } }
    touchWindfall(e) { let t = this.windfall; if (!t || t.finishing || !e.active)
        return; let n = e.getData(`bonusKind`) === `seed`, r = e.x, i = e.y; e.destroy(), n ? (t.collected++, this.run.score += 100, Q(this, r, i, 6), $(this, 580, .06, .04)) : (t.bumps++, this.cameras.main.shake(90, .006), this.setLesson(`LIMB CONTACT // KEEP DODGING · LIVES SAFE`, 1200), $(this, 120, .08, .04)), this.updateHud(); }
    finishWindfall() {
        let e = this.windfall;
        if (!e || e.finishing)
            return;
        e.finishing = !0, this.bonusObjects.clear(!0, !0), this.bonusText.destroy(), this.player.setVelocityX(0);
        let t = C(e);
        if (this.run.score += t.score, t.core) {
            let e = this.pickups.create(this.player.x, this.player.y, `weaponCore`);
            this.collectWeaponCore(e);
        }
        W(e.bumps === 0 ? `perfect` : `clear`), this.banner(e.bumps === 0 ? `CLEAN WINDFALL
+3,000 · WEAPON CORE` : `WINDFALL COMPLETE
+500 POINTS`, I.gold), this.updateHud(), this.time.delayedCall(2400, () => { this.sys.isActive() && (this.windfall = void 0, this.startWave(e.nextWave), this.updateHud(), this.updateFireHud()); });
    }
    endRun(e = !1) { this.clearTouchState(), this.run.score = Math.round(this.run.score), this.events.emit(D.RUN_ENDED, { ...this.run, end: Date.now(), cleared: e }), window.dispatchEvent(new CustomEvent(`treeforce-run-ended`, { detail: { ...this.run, cleared: e } })), this.scene.start(`gameover`, { run: this.run, cleared: e }); }
    updateHud() { this.run.maxChain = Math.max(this.run.maxChain || 0, this.chain), this.run.maxStage = Math.max(this.run.maxStage, this.stage), this.scoreText.setText(`SCORE\n${String(this.run?.score || 0).padStart(6, `0`)}`); let e = this.chain >= 100 ? 2.5 : this.chain >= 50 ? 2 : this.chain >= 25 ? 1.5 : this.chain >= 10 ? 1.25 : this.chain >= 5 ? 1.1 : 1; this.chainText.setText(`CHAIN ${this.chain}  ×${e.toFixed(2)}`), this.livesText.setText(`♠ `.repeat(Math.max(0, this.lives)).trim()), this.stageText?.setText(`GROWTH ${this.stage + 1}/5 // ${A[this.stage].name}  ×${A[this.stage].mult.toFixed(2)}`), this.powerText?.setText(`WEAPON ${this.weaponLevel + 1}/5 · ${j[this.weaponLevel].short} · ${this.weaponLevel === 4 ? `MAX` : `CORE ${this.weaponCharge}/${j[this.weaponLevel].coresToNext}`}`); let t = A[this.stage].need, n = this.pruneCharge >= M.pruneChargeMax; this.growthText.setText(this.stage === 4 ? `GROWTH MAX` : `GROW ${this.growth} / ${t}`), this.pruneChargeText?.setText(``), this.pruneText?.setText(this.stage === 0 ? `SHIELD\nGROW FIRST` : n ? `SHIELD\nREADY -1 GROW` : `SHIELD ${this.pruneCharge}%`).setColor(n ? I.gold : I.green), this.pruneButtonBg?.setStrokeStyle(2, n && this.stage > 0 ? L.gold : L.cyan); }
    setLesson(e, t = 1800) { this.lessonText?.setText(e).setAlpha(1), this.tweens.killTweensOf(this.lessonText), this.tweens.add({ targets: this.lessonText, alpha: 0, delay: t, duration: 300 }); }
    showPruneGuide(e = !1) {
        if (this.debugPanel.visible)
            return;
        this.paused = !0, this.physics.world.isPaused = !0, this.time.paused = !0, this.tweens.pauseAll();
        let t = [], r = this.add.rectangle(240, 360, 480, 720, L.bg, .9).setInteractive(), i = this.add.rectangle(240, 352, 438, 500, L.panel, .99).setStrokeStyle(3, L.cyan), a = this.add.text(240, 118, e ? `TREE SHIELD READY` : `TREE FORCE FIELD GUIDE`, R(17, I.green)).setOrigin(.5);
        t.push(r, i, a, this.add.text(240, 146, `COLLECT GLOWING PICKUPS`, R(11, I.green)).setOrigin(.5)), [`growthSeed`, `weaponCore`, `victoryTurbo`, `boomLogo`].forEach((e, r) => { let i = 126 + r * 76, a = this.add.image(i, 175, e); r >= 2 && a.setDisplaySize(27, 27).setBlendMode(n.BlendModes.ADD), t.push(this.pickupGlow(i, 175, 23), a, this.add.text(i, 199, [`GROWTH`, `WEAPON`, `TURBO`, `BOOM`][r], R(9, I.text)).setOrigin(.5)); }), t.push(this.add.text(240, 225, `AVOID POINTED RED SHOTS`, R(11, I.danger)).setOrigin(.5)), [`blightDart`, `barkDrill`, `sporeSeed`].forEach((e, n) => t.push(this.add.image(180 + n * 60, 252, e)));
        let o = this.add.text(240, 280, `FIRE // Z/X · LEFT CLICK · CONTROLLER A/B.
HOLD TO REPEAT · AUTO FOR CAPPED FIRE.
START / ESC // PAUSE + RESUME.

VIOLET CORES // NEXT WEAPON TIER.
VICTORY // TURBO · BOOM // SHOT WIPE.
GROWTH // SCORE + LARGER TARGET.

SHIELD // SPACE OR A+B · COSTS 1 GROWTH.
3s PROTECTION · SHOT WIPE + ENEMY STUN.
WEAPON LEVEL IS PRESERVED.

BREAK CONVOYS · RESCUE A WING FOR DUAL FIRE.
SHOOTING BONUS AFTER WAVES 2 + 6.
WINDFALL AFTER WAVES 4 + 8 · LIVES SAFE.

AUDIO LEVELS // CLICK TO CYCLE`, R(11, I.text)).setOrigin(.5, 0).setAlign(`center`).setLineSpacing(1), s = this.add.rectangle(240, 584, 246, 38, L.bgSoft).setStrokeStyle(2, L.gold).setInteractive(), c = this.add.text(240, 584, `BACK TO THE CANOPY`, R(12, I.gold)).setOrigin(.5);
        [{ x: 145, label: () => `MUSIC ${Math.round(U.musicVolume * 100)}%`, change: () => { U.musicVolume = U.musicVolume >= 1 ? 0 : U.musicVolume < .5 ? .5 : 1; } }, { x: 335, label: () => `SFX ${Math.round(U.sfxVolume * 100)}%`, change: () => { U.sfxVolume = U.sfxVolume >= 1 ? 0 : U.sfxVolume < .5 ? .5 : 1; } }].forEach(e => { let n = this.add.rectangle(e.x, 550, 170, 28, L.bgSoft).setStrokeStyle(1, L.green).setInteractive(), r = this.add.text(e.x, 550, e.label(), R(11, I.gold)).setOrigin(.5); n.on(`pointerdown`, () => { e.change(), r.setText(e.label()), W(`seed`); }), t.push(n, r); });
        let l = () => { this.guideClose = void 0, u.destroy(!0), this.paused = !1, this.physics.world.isPaused = !1, this.time.paused = !1, this.tweens.resumeAll(); };
        this.guideClose = l, s.on(`pointerdown`, l), r.on(`pointerdown`, () => { }), t.push(o, s, c);
        let u = this.add.container(0, 0, t).setDepth(40);
    }
    drawMeters() { let e = A[this.stage].need, t = this.stage === 4 ? 1 : this.growth / e; this.children.getByName(`growthFill`)?.destroy(), this.add.rectangle(12, 645, 456 * t, 4, L.green).setOrigin(0, .5).setDepth(12).setName(`growthFill`); }
    banner(e, t) { this.notice.setVisible(!0).setText(e).setColor(t).setAlpha(1).setScale(.65), this.tweens.killTweensOf(this.notice), this.tweens.add({ targets: this.notice, scale: 1, alpha: { from: 1, to: 0 }, duration: 950, hold: 350, ease: `Back.out`, onComplete: () => this.notice.setVisible(!1).setText(``) }); }
    pickupBanner(e, t) { this.pickupText.setVisible(!0).setText(e).setColor(t).setAlpha(1).setScale(.65), this.tweens.killTweensOf(this.pickupText), this.tweens.add({ targets: this.pickupText, scale: 1, duration: 250, ease: `Back.out` }), this.tweens.add({ targets: this.pickupText, alpha: 0, delay: 1e3, duration: 1050, onComplete: () => this.pickupText.setVisible(!1).setText(``) }); }
    autoPause() { this.paused || this.togglePause(); }
    togglePause(guide = false) {
        if (this.guideClose) {
            this.guideClose();
            return;
        }
        if (!(guide && this.paused))
            this.paused = !this.paused;
        this.pauseOverlay?.destroy(true);
        this.pauseOverlay = undefined;
        this.clearTouchState();
        this.bonusIntro?.card.setVisible(!this.paused);
        this.physics.world.isPaused = this.paused;
        this.time.paused = this.paused;
        this.paused ? this.tweens.pauseAll() : this.tweens.resumeAll();
        this.tweens.killTweensOf(this.notice);
        this.notice.setVisible(false).setText('');
        if (this.paused) {
            const shade = this.add.rectangle(240, 360, 480, 720, L.bg, .93).setInteractive();
            const items = [shade];
            const text = (x, y, value, size = 12, color = I.text, center = false) => { const t = this.add.text(x, y, value, R(size, color)); if (center)
                t.setOrigin(.5); items.push(t); return t; };
            const rect = (x, y, w, h, color = L.green) => { const r = this.add.rectangle(x, y, w, h, L.panel, .99).setStrokeStyle(2, color); items.push(r); return r; };
            const picture = (x, y, key, w, h = w) => { const image = this.add.image(x, y, key).setDisplaySize(w, h); items.push(image); return image; };
            if (guide) {
                rect(240, 350, 424, 526);
                text(240, 126, 'SHOOT · DODGE · COLLECT', 19, I.gold, true);
                rect(240, 214, 392, 80);
                picture(80, 218, 'bat', 36, 28);
                picture(122, 218, 'borer', 28, 36);
                text(166, 185, 'SHOOT ENEMIES', 15, I.green);
                text(166, 211, 'Enemy formations and bosses.\nFire upward to destroy them.', 11);
                rect(240, 305, 392, 80, L.danger);
                picture(80, 293, 'blightDart', 18, 30);
                picture(119, 293, 'barkDrill', 20, 30);
                picture(99, 329, 'windfallLimb', 67, 22);
                text(166, 276, 'DODGE THESE', 15, I.danger);
                text(166, 302, 'Red shots + falling branches.\nDodge enemy bodies, too.', 11);
                rect(240, 396, 392, 80);
                picture(79, 382, 'growthSeed', 25);
                picture(121, 382, 'weaponCore', 27);
                picture(79, 415, 'victoryTurbo', 28);
                picture(121, 415, 'boomLogo', 28);
                text(166, 367, 'COLLECT POWER-UPS', 14, I.green);
                text(166, 393, 'Green seeds · violet cores\nVICTORY + BOOM tokens', 11);
                text(240, 476, 'DRAG LEFT / RIGHT · AUTO FIRE STARTS ON\nHOLD FIRE FOR FASTER SHOTS\nSHIELD: GROW + FULL CHARGE, THEN TAP', 11, I.text, true).setAlign('center').setLineSpacing(6);
            }
            else {
                rect(240, 354, 424, 382);
                text(240, 200, 'CANOPY PAUSED', 22, I.gold, true);
                text(240, 294, 'YOUR RUN IS PAUSED\nTAP RESUME WHEN YOU ARE READY', 12, I.text, true).setAlign('center').setLineSpacing(9);
            }
            const y = guide ? 550 : 438;
            const button = rect(240, y, 284, guide ? 62 : 70);
            button.setInteractive();
            text(240, y, guide && !this.mobileGuideSeen ? 'START MISSION' : '▶ RESUME GAME', 17, I.green, true);
            button.on('pointerdown', () => { this.mobileGuideSeen = true; try {
                localStorage.setItem('treeforce89_mobile_visual_guide_v2', '1');
            }
            catch { } this.togglePause(); });
            if (!guide) {
                const help = rect(240, 506, 284, 54, L.gold).setInteractive();
                text(240, 506, 'HOW TO PLAY', 14, I.gold, true);
                help.on('pointerdown', () => this.togglePause(true));
            }
            this.pauseOverlay = this.add.container(0, 0, items).setDepth(60);
        }
        else {
            this.pauseOverlay?.destroy(true);
            this.pauseOverlay = undefined;
        }
        this.pauseButtonText?.setText(this.paused ? '▶ RESUME' : 'Ⅱ PAUSE');
    }
    makeDebug() { let e = [this.add.rectangle(240, 380, 360, 440, L.panel, .98).setStrokeStyle(2, L.cyan), this.add.text(240, 174, `TREE FORCE LAB`, R(16, I.green)).setOrigin(.5)]; [[`STAGE +`, () => { this.stage = (this.stage + 1) % 5, this.applyStage(), this.updateHud(); }], [`WEAPON +`, () => { this.weaponLevel = (this.weaponLevel + 1) % 5, this.weaponCharge = 0, this.updateHud(); }], [`+10 GROWTH`, () => this.addGrowth(10)], [`FORCE SHIELD`, () => { this.pruneCharge = M.pruneChargeMax, this.prune(); }], [`INVINCIBLE`, () => this.invincible = !this.invincible], [`SPAWN BAT`, () => this.spawn(`bat`)], [`SPAWN BORER`, () => this.spawn(`borer`)], [`SPAWN SPORE`, () => this.spawn(`spore`)], [`KILL ALL`, () => this.enemies.clear(!0, !0)], [`RESTART WAVE`, () => { this.enemies.clear(!0, !0), this.startWave(this.run.wave); }], [`HITBOXES`, () => { this.hitboxes = !this.hitboxes, this.physics.world.drawDebug = this.hitboxes; }], [`SHOW FPS`, () => this.showFps = !this.showFps], [`COORDS`, () => this.coords = !this.coords], [`SPEED .5/1X`, () => this.time.timeScale = this.time.timeScale === 1 ? .5 : 1]].forEach(([t, n], r) => { let i = 155 + r % 2 * 170, a = 215 + Math.floor(r / 2) * 44, o = this.add.rectangle(i, a, 148, 32, L.bgSoft).setStrokeStyle(1, L.cyan).setInteractive(), s = this.add.text(i, a, t, R(9)).setOrigin(.5); o.on(`pointerdown`, () => { this.run.ranked = !1, n(); }), e.push(o, s); }), this.debugPanel = this.add.container(0, 0, e).setDepth(30).setVisible(!1); }
}, ie = class extends n.Scene {
    constructor() { super(`gameover`); }
    create(e) {
        Z(this);
        let t = Math.round(e.run.shotsHit / Math.max(1, e.run.shotsFired) * 100), r = P[Math.min(e.run.wave, P.length - 1)]?.name || `UNKNOWN`;
        this.add.rectangle(240, 360, 480, 720, L.bg, .86), this.add.rectangle(240, 360, 414, 650, L.bg, .7).setStrokeStyle(2, e.cleared ? L.green : L.danger, .78), (function drawRetroEnding(scene, cleared) {
            const gold = 0xf2c94c, accent = cleared ? 0x65dc79 : 0xff6b62, ink = 0x100d20;
            const g = scene.add.graphics();
            g.fillStyle(ink, .96).fillRect(36, 38, 408, 614);
            g.lineStyle(3, gold, 1).strokeRect(40, 42, 400, 606);
            g.lineStyle(1, accent, .8).strokeRect(47, 49, 386, 592);
            for (const x of [40, 424])
                for (const y of [42, 632]) {
                    g.fillStyle(gold, 1).fillRect(x, y, 16, 16);
                    g.fillStyle(ink, 1).fillRect(x + 4, y + 4, 8, 8);
                }
            // Checkerboard rails and pixel wings frame the hero without obscuring it.
            for (let i = 0; i < 22; i++) {
                g.fillStyle(i % 2 ? accent : gold, .8).fillRect(64 + i * 16, 64, 12, 4);
                g.fillStyle(i % 2 ? gold : accent, .8).fillRect(64 + i * 16, 624, 12, 4);
            }
            for (const x of [92, 372])
                for (let step = 0; step < 3; step++) {
                    g.fillStyle(gold, .85).fillRect(x + (x < 240 ? step * 8 : -step * 8), 110 + step * 8, 8, 8);
                }
            // Raised button plates sit behind the original labels and hit targets.
            for (const [y, w, h, color] of [[507, 330, 44, gold], [590, 266, 34, 0x65dc79], [631, 266, 30, 0x9a68ff]]) {
                g.fillStyle(0x02040b, 1).fillRect(240 - w / 2 + 4, y - h / 2 + 5, w, h);
                g.fillStyle(0x211b32, 1).fillRect(240 - w / 2, y - h / 2, w, h);
                g.lineStyle(2, color, 1).strokeRect(240 - w / 2, y - h / 2, w, h);
            }
        })(this, e.cleared), this.add.text(240, 31, `TREE FORCE ’89  //  MISSION REPORT`, R(10, I.gold)).setOrigin(.5).setLetterSpacing(1.4);
        let i = this.add.sprite(240, 130, `playerSheet`, Math.min(e.run.maxStage, 4)).setScale(1.08).setAlpha(e.cleared ? .9 : .52);
        if (!e.cleared) {
            i.setTint(11033210).setAngle(-12);
            let e = this.add.circle(240, 130, 52, 16739170, .08).setStrokeStyle(2, L.danger, .72);
            this.tweens.add({ targets: e, scale: 1.45, alpha: 0, duration: 900, repeat: -1 });
        }
        if (this.add.text(240, 213, e.cleared ? `CANOPY SECURED` : `GAME OVER`, R(e.cleared ? 27 : 42, e.cleared ? I.gold : I.danger)).setOrigin(.5).setLetterSpacing(2).setShadow(4, 4, 0x3b1629, 0), this.add.text(240, 251, e.cleared ? `THE TYRANT HAS BEEN ROOTED OUT.` : `KEEP YOUR RUN GOING?`, R(10, e.cleared ? I.gold : I.text)).setOrigin(.5), this.add.rectangle(240, 348, 360, 132, L.panel, .94).setStrokeStyle(1, L.gold, .85), this.add.text(240, 289, `SCORE  //  MISSION RECORD`, R(11, I.gold)).setOrigin(.5), this.add.text(240, 312, `SCORE              ${e.run.score.toLocaleString()}\nLAST SECTOR        ${String(e.run.wave + 1).padStart(2, `0`)}  ${r}\nBLIGHT CLEARED     ${e.run.kills}\nSHOTS / HITS       ${e.run.shotsFired} / ${e.run.shotsHit}\nACCURACY           ${t}%\nPERFECT SHIELDS    ${e.run.perfect}\nMAX GROWTH         ${A[e.run.maxStage].name}`, R(10, I.text)).setOrigin(.5, 0).setAlign(`left`).setLineSpacing(3), !e.cleared) {
            let t = ((function drawContinueInvitation(scene) {
                const text = (y, label, size, color) => scene.add.text(240, y, label, { fontFamily: 'monospace', fontSize: size + 'px', fontStyle: 'bold', color }).setOrigin(.5);
                text(431, 'CONTINUE?', 24, '#f2c94c').setShadow(3, 3, 0x4a205e, 0);
                text(453, 'THE CANOPY STILL NEEDS YOU!', 10, '#fff7df');
                const heart = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
                const g = scene.add.graphics();
                for (const cx of [214, 240, 266])
                    for (let row = 0; row < heart.length; row++)
                        for (let col = 0; col < 7; col++)
                            if (heart[row][col] === '1')
                                g.fillStyle(0xff6b62, 1).fillRect(cx - 7 + col * 2, 466 + row * 2, 2, 2);
                text(558, 'KEEP YOUR SCORE + CURRENT WAVE', 9, '#b9c9b6');
            })(this), this.add.rectangle(240, 507, 330, 44, 0x39205a, 1).setStrokeStyle(3, L.gold, 1));
            this.add.text(240, 507, `▶ CONTINUE YOUR RUN`, R(15, I.gold)).setOrigin(.5), this.add.text(240, 540, `20,000 TREE · RESTORE 3 LIVES`, R(11, I.text)).setOrigin(.5);
            let n = this.game.registry.get(`requestCheckout`);
            this.game.registry.get(`serverRunId`) && typeof n == `function` && t.setInteractive().on(`pointerdown`, () => n({ ...e.run }));
        }
        let a = this.add.rectangle(240, 590, 266, 34, L.bgSoft).setStrokeStyle(3, L.green).setInteractive(), o = this.add.rectangle(240, 631, 266, 30, L.panel).setStrokeStyle(2, L.cyan).setInteractive();
        this.add.text(240, 590, e.cleared ? `RUN THE CANOPY AGAIN` : `NEW GAME`, R(13, I.gold)).setOrigin(.5), this.add.text(240, 631, `RETURN TO TITLE`, R(10, I.text)).setOrigin(.5);
        let s = this.add.text(240, 674, ``, R(10, I.gold)).setOrigin(.5).setAlign(`center`).setWordWrapWidth(380), c = E({ managed: !!this.game.registry.get(`serverRunId`), requestNewRun: this.game.registry.get(`requestNewRun`), startOffline: e => this.scene.start(e), onPending: e => { this.sys?.isActive() && (e ? (a.disableInteractive(), o.disableInteractive(), s.setText(`CHECKING NFTREE // PREPARING NEW RUN…`)) : (a.setInteractive(), o.setInteractive())); }, onError: e => { this.sys?.isActive() && s.setText(e); } }), l = () => { c(`game`); };
        a.on(`pointerdown`, l), o.on(`pointerdown`, () => { c(`title`); }), this.input.keyboard?.on(`keydown-SPACE`, l), this.input.keyboard?.on(`keydown-ENTER`, l), this.events.once(n.Scenes.Events.SHUTDOWN, () => { this.input.keyboard?.off(`keydown-SPACE`, l), this.input.keyboard?.off(`keydown-ENTER`, l); }), this.add.text(240, 690, `RUN ${e.run.runId}  •  SEED ${e.run.seed}  •  v${O}`, R(8, I.muted)).setOrigin(.5).setAlign(`center`);
    }
};
function X(e) { let t = e.make.graphics({ x: 0, y: 0 }, !1), n = (e, n, r, i) => { t.clear(), i(), t.generateTexture(e, n, r); }; n(`sap`, 6, 14, () => { t.fillStyle(L.green).fillRect(2, 0, 2, 12), t.fillStyle(L.text).fillRect(2, 0, 2, 3); }), n(`swiftSap`, 8, 18, () => { t.fillStyle(L.cyan).fillRect(3, 0, 2, 17), t.fillStyle(I.text).fillRect(2, 1, 4, 4), t.fillStyle(L.green, .6).fillRect(0, 7, 8, 2); }), n(`thorn`, 10, 18, () => { t.fillStyle(L.green).fillRect(4, 0, 2, 17), t.fillStyle(12255130).fillTriangle(5, 0, 0, 8, 5, 6).fillTriangle(5, 0, 10, 8, 5, 6), t.fillStyle(L.gold).fillRect(3, 9, 4, 4); }), n(`canopyBolt`, 12, 20, () => { t.fillStyle(L.gold).fillRect(4, 1, 4, 18), t.fillStyle(I.text).fillRect(3, 2, 6, 6), t.fillStyle(L.green).fillRect(1, 9, 10, 4), t.lineStyle(1, L.cyan).strokeRect(3, 1, 6, 18); }), n(`blightDart`, 16, 26, () => { t.fillStyle(3737877).fillTriangle(8, 25, 0, 7, 16, 7), t.lineStyle(2, 16736632).strokeTriangle(8, 24, 1, 7, 15, 7), t.fillStyle(16729449).fillTriangle(8, 23, 4, 9, 12, 9), t.fillStyle(16773362).fillTriangle(8, 17, 5, 9, 11, 9), t.fillStyle(16729449, .35).fillRect(6, 0, 4, 7); }), n(`barkDrill`, 20, 30, () => { t.fillStyle(3737877).fillTriangle(10, 29, 1, 8, 19, 8), t.lineStyle(2, 16742537).strokeTriangle(10, 28, 2, 8, 18, 8), t.fillStyle(14889295).fillTriangle(10, 25, 5, 10, 15, 10), t.lineStyle(2, 16773362).beginPath().moveTo(5, 12).lineTo(10, 16).lineTo(15, 12).moveTo(7, 19).lineTo(10, 22).lineTo(13, 19).strokePath(), t.fillStyle(16729449, .4).fillRect(7, 0, 6, 8); }), n(`sporeSeed`, 24, 28, () => { t.fillStyle(3737877).fillTriangle(12, 27, 1, 5, 23, 5), t.lineStyle(2, 16736632).strokeTriangle(12, 26, 2, 5, 22, 5), t.fillStyle(12857176).fillTriangle(12, 22, 6, 8, 18, 8), t.lineStyle(2, 16773362).beginPath().moveTo(9, 9).lineTo(15, 15).moveTo(15, 9).lineTo(9, 15).strokePath(), t.fillStyle(16736632).fillTriangle(0, 10, 5, 12, 3, 17).fillTriangle(24, 10, 19, 12, 21, 17), t.fillStyle(16729449, .3).fillRect(9, 0, 6, 5); }), n(`growthSeed`, 28, 28, () => { t.fillStyle(L.green).fillEllipse(14, 14, 13, 21), t.lineStyle(1, 14876639).lineBetween(9, 24, 19, 4).lineBetween(12, 17, 18, 15).lineBetween(14, 13, 10, 9); }), n(`weaponCore`, 28, 28, () => { t.fillStyle(5845386).fillTriangle(14, 2, 3, 14, 25, 14).fillTriangle(14, 26, 3, 14, 25, 14), t.lineStyle(2, 12688127).strokeTriangle(14, 2, 3, 14, 25, 14).strokeTriangle(14, 26, 3, 14, 25, 14), t.fillStyle(16777215).fillPoints([{ x: 15, y: 6 }, { x: 9, y: 15 }, { x: 14, y: 14 }, { x: 11, y: 23 }, { x: 20, y: 12 }, { x: 15, y: 13 }], !0); }), n(`bonusSeed`, 28, 28, () => { t.fillStyle(L.gold).fillEllipse(14, 14, 13, 21), t.lineStyle(1, 16777215).lineBetween(9, 24, 19, 4).lineBetween(12, 17, 18, 15); }), n(`boomToken`, 26, 26, () => { t.fillStyle(4919812).fillCircle(13, 13, 13), t.lineStyle(2, 16769131).strokeCircle(13, 13, 12), t.fillStyle(16738816).fillCircle(13, 13, 9), t.fillStyle(16767037).fillTriangle(13, 2, 16, 11, 24, 13).fillTriangle(24, 13, 16, 16, 13, 24).fillTriangle(13, 24, 10, 16, 2, 13).fillTriangle(2, 13, 10, 10, 13, 2), t.fillStyle(16777215).fillCircle(13, 13, 3); }), n(`windfallLimb`, 52, 26, () => { t.fillStyle(3416084).fillRoundedRect(1, 6, 50, 14, 5), t.lineStyle(2, 11701325).strokeRoundedRect(1, 6, 50, 14, 5), t.fillStyle(7557430).fillRect(8, 9, 34, 3), t.lineStyle(3, 9266747).lineBetween(30, 12, 40, 1), t.fillStyle(L.green).fillTriangle(39, 0, 48, 3, 42, 8); }), n(`branch`, 8, 30, () => { t.fillStyle(10114853).fillRect(3, 0, 3, 27), t.fillStyle(L.green).fillTriangle(3, 7, 0, 3, 1, 11).fillTriangle(6, 15, 8, 11, 7, 20); }), n(`bat`, 30, 22, () => { t.fillStyle(7021701).fillTriangle(15, 10, 0, 2, 7, 18).fillTriangle(15, 10, 30, 2, 23, 18), t.fillStyle(12934640).fillCircle(15, 10, 6), t.fillStyle(L.green).fillRect(11, 8, 3, 2).fillRect(17, 8, 3, 2); }), n(`leader`, 34, 26, () => { t.fillStyle(3675217).fillTriangle(17, 12, 0, 1, 7, 23).fillTriangle(17, 12, 34, 1, 27, 23), t.lineStyle(2, L.gold).strokeTriangle(17, 12, 1, 2, 7, 22).strokeTriangle(17, 12, 33, 2, 27, 22), t.fillStyle(10108096).fillCircle(17, 12, 8), t.fillStyle(L.green).fillRect(12, 9, 4, 3).fillRect(19, 9, 4, 3), t.fillStyle(L.gold).fillTriangle(17, 2, 13, 7, 21, 7); }), n(`leaderCracked`, 34, 26, () => { t.fillStyle(3675217).fillTriangle(17, 12, 0, 1, 7, 23).fillTriangle(17, 12, 34, 1, 27, 23), t.lineStyle(2, L.gold).strokeTriangle(17, 12, 1, 2, 7, 22).strokeTriangle(17, 12, 33, 2, 27, 22), t.fillStyle(10108096).fillCircle(17, 12, 8), t.fillStyle(L.green).fillRect(12, 9, 4, 3).fillRect(19, 9, 4, 3), t.lineStyle(2, 16739170).beginPath().moveTo(18, 4).lineTo(15, 11).lineTo(19, 15).lineTo(15, 23).strokePath(); }), n(`wasp`, 32, 28, () => { t.fillStyle(5182046).fillTriangle(16, 13, 0, 4, 7, 22).fillTriangle(16, 13, 32, 4, 25, 22), t.fillStyle(6872182).fillEllipse(16, 14, 12, 24), t.fillStyle(16765786).fillRect(11, 9, 10, 3).fillRect(11, 16, 10, 3), t.fillStyle(16739227).fillCircle(13, 7, 2).fillCircle(19, 7, 2), t.fillStyle(16115587).fillTriangle(16, 27, 12, 20, 20, 20); }), n(`rootCaptor`, 48, 42, () => { t.fillStyle(1510692).fillTriangle(24, 4, 0, 19, 10, 37).fillTriangle(24, 4, 48, 19, 38, 37), t.lineStyle(3, L.gold).strokeTriangle(24, 4, 1, 19, 10, 36).strokeTriangle(24, 4, 47, 19, 38, 36), t.fillStyle(6105205).fillEllipse(24, 18, 27, 25), t.fillStyle(L.green).fillCircle(18, 16, 3).fillCircle(30, 16, 3), t.fillStyle(667417).fillTriangle(24, 41, 16, 27, 32, 27), t.lineStyle(2, L.green).strokeTriangle(24, 40, 17, 27, 31, 27); }), n(`canopyTyrant`, 112, 96, () => { t.fillStyle(1051415).fillTriangle(56, 2, 5, 40, 21, 90).fillTriangle(56, 2, 107, 40, 91, 90), t.fillStyle(2429742).fillEllipse(56, 48, 62, 78), t.lineStyle(4, 10114853).beginPath().moveTo(24, 86).lineTo(12, 94).moveTo(39, 88).lineTo(30, 95).moveTo(73, 88).lineTo(82, 95).moveTo(88, 86).lineTo(100, 94).strokePath(), t.lineStyle(3, L.gold).strokeTriangle(56, 4, 7, 40, 22, 89).strokeTriangle(56, 4, 105, 40, 90, 89), t.fillStyle(5052478).fillEllipse(56, 49, 44, 58), t.fillStyle(733211).fillTriangle(56, 20, 35, 47, 77, 47).fillTriangle(56, 88, 31, 58, 81, 58), t.fillStyle(16739170).fillTriangle(56, 27, 42, 47, 70, 47), t.fillStyle(16769131).fillCircle(43, 45, 6).fillCircle(69, 45, 6), t.fillStyle(461578).fillCircle(43, 45, 2).fillCircle(69, 45, 2), t.fillStyle(L.gold).fillCircle(56, 66, 10), t.fillStyle(I.text).fillRect(53, 60, 6, 12), t.lineStyle(2, L.cyan).strokeCircle(56, 66, 15), t.lineStyle(2, 6369910).beginPath().moveTo(21, 34).lineTo(35, 24).lineTo(38, 12).moveTo(91, 34).lineTo(77, 24).lineTo(74, 12).strokePath(); }), n(`borer`, 31, 34, () => { t.fillStyle(10970915).fillEllipse(15, 17, 24, 30), t.lineStyle(3, L.gold).strokeEllipse(15, 17, 24, 30), t.fillStyle(5052478).fillRect(13, 3, 4, 26), t.fillStyle(L.green).fillCircle(10, 10, 2).fillCircle(20, 10, 2); }), n(`spore`, 27, 29, () => { t.fillStyle(7915614).fillCircle(13, 13, 12), t.fillStyle(14286730).fillCircle(9, 8, 3).fillCircle(18, 14, 2), t.fillStyle(9589669).fillRect(11, 22, 5, 7); }), n(`small`, 12, 12, () => { t.fillStyle(11726456).fillCircle(6, 6, 5), t.fillStyle(5513594).fillCircle(5, 5, 2); }), t.destroy(); }
function Z(e) { let t = e.add.image(240, 360, `forest-back`).setDisplaySize(494, 741).setDepth(-6), n = e.add.image(240, 360, `forest-mid`).setDisplaySize(488, 732).setDepth(-4).setAlpha(.2), r = e.add.image(240, 360, `forest-front`).setDisplaySize(488, 732).setDepth(7).setAlpha(.48); setupCombatLook(e, r); beginHolidayScene(e); setupChristmasLook(e); e.tweens.add({ targets: t, y: 355, duration: 1e4, yoyo: !0, repeat: -1, ease: `Sine.inOut` }), e.tweens.add({ targets: n, y: 366, duration: 7200, yoyo: !0, repeat: -1, ease: `Sine.inOut` }), e.tweens.add({ targets: r, y: 351, duration: 4800, yoyo: !0, repeat: -1, ease: `Sine.inOut` }); }
function Q(e, t, r, i = 10) { for (let a = 0; a < i; a++) {
    let i = e.add.rectangle(t, r, 3 + a % 3, 6, a % 3 == 0 ? L.gold : L.green).setDepth(10).setAngle(a * 37);
    e.tweens.add({ targets: i, x: t + n.Math.Between(-65, 65), y: r + n.Math.Between(-70, 55), angle: a * 90, alpha: 0, duration: n.Math.Between(280, 620), onComplete: () => i.destroy() });
} }
function $(e, t, n = .05, r = .04, category = "legacy") { if (!audioLifecycle.blocked())
    try {
        U.combat(K(), category, t, n, r);
    }
    catch { } }
function installMobileTouchbar(game, mount) {
    const shell = mount?.closest?.('.nftree-game-shell');
    const viewport = mount?.closest?.('.game-viewport');
    if (!shell || !viewport)
        return;
    const frame = shell.closest('.game-frame');
    const media = window.matchMedia('(max-width:620px)');
    const bar = document.createElement('div');
    bar.className = 'mobile-touchbar';
    bar.setAttribute('aria-label', 'Game actions');
    bar.hidden = true;
    const make = (label, kind) => { const button = document.createElement('button'); button.type = 'button'; button.className = 'mobile-action ' + kind; button.setAttribute('aria-label', label); const title = document.createElement('span'); title.className = 'mobile-action-title'; title.textContent = label; const status = document.createElement('span'); status.className = 'mobile-action-status'; button.append(title, status); bar.append(button); return { button, status }; };
    const auto = make('Auto Fire', 'mobile-auto'), shield = make('Shield', 'mobile-shield'), fire = make('Fire', 'mobile-fire');
    viewport.after(bar);
    let pointer = null, destroyed = false;
    const scene = () => { try {
        const s = game.scene.getScene('game');
        return s?.sys?.isActive() ? s : null;
    }
    catch {
        return null;
    } };
    const usable = () => { const s = scene(); return media.matches && s && !s.paused ? s : null; };
    const release = () => { const s = scene(); if (s) {
        s.fireHeld = false;
        s.firePointerId = -1;
    } pointer = null; };
    const detachInput = isolateTouchbarInput(bar, () => { const s = scene(); if (s?.firePointerId === 0) {
        s.fireHeld = false;
        s.firePointerId = -1;
    } });
    game.events.once("destroy", detachInput);
    const press = () => { const s = usable(); if (!s)
        return; s.firePointerId = -2; s.fireHeld = true; s.fire(true); };
    auto.button.addEventListener('click', () => { usable()?.toggleAutoFire(); });
    shield.button.addEventListener('click', () => { usable()?.prune(); });
    fire.button.addEventListener('pointerdown', event => { if (!usable())
        return; event.preventDefault(); pointer = event.pointerId; try {
        fire.button.setPointerCapture(pointer);
    }
    catch { } press(); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'])
        fire.button.addEventListener(type, event => { if (pointer === event.pointerId)
            release(); });
    fire.button.addEventListener('keydown', event => { if ((event.key === ' ' || event.key === 'Enter') && !event.repeat) {
        event.preventDefault();
        press();
    } });
    fire.button.addEventListener('keyup', event => { if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        release();
    } });
    fire.button.addEventListener('blur', release);
    const resize = () => { release(); const height = Math.floor(window.visualViewport?.height || window.innerHeight); if (height > 240)
        frame?.style.setProperty('--tree-mobile-height', height + 'px'); };
    const set = (node, value) => { if (node.textContent !== value)
        node.textContent = value; };
    const tick = () => {
        if (destroyed)
            return;
        const s = scene(), active = !!s && media.matches;
        bar.hidden = !active;
        shell.classList.toggle('mobile-play-active', active);
        frame?.classList.toggle('mobile-play-frame', active);
        if (!active)
            return;
        const paused = !!s.paused;
        auto.button.disabled = paused;
        fire.button.disabled = paused;
        shield.button.disabled = paused || s.stage === 0 || s.pruneCharge < M.pruneChargeMax;
        auto.button.setAttribute('aria-pressed', String(!!s.autoFire));
        set(auto.status, s.autoFire ? 'ON' : 'OFF');
        set(shield.status, s.stage === 0 ? 'Grow first' : s.pruneCharge >= M.pruneChargeMax ? 'Ready' : 'Charging ' + Math.round(s.pruneCharge / M.pruneChargeMax * 100) + '%');
        set(fire.status, s.fireText?.text?.split('\n').at(-1) || 'Hold / tap');
        if (paused)
            release();
    };
    const visibility = () => { if (document.hidden)
        release(); };
    resize();
    media.addEventListener('change', resize);
    window.addEventListener('resize', resize, { passive: true });
    window.visualViewport?.addEventListener('resize', resize, { passive: true });
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', visibility);
    game.events.on('poststep', tick);
    game.events.once('destroy', () => { destroyed = true; release(); game.events.off('poststep', tick); media.removeEventListener('change', resize); window.removeEventListener('resize', resize); window.visualViewport?.removeEventListener('resize', resize); window.removeEventListener('blur', release); document.removeEventListener('visibilitychange', visibility); bar.remove(); shell.classList.remove('mobile-play-active'); frame?.classList.remove('mobile-play-frame'); frame?.style.removeProperty('--tree-mobile-height'); });
}
function ae(e, t) { if (t?.serverRunId && !/^grove-[a-f0-9]{32}$/.test(t.serverRunId))
    throw Error(`Invalid server run identifier`); const game = new n.Game({ type: n.AUTO, width: 480, height: 720, parent: e, backgroundColor: I.bg, pixelArt: !0, roundPixels: !0, physics: { default: `arcade`, arcade: { gravity: { x: 0, y: 0 }, debug: !1 } }, scale: { mode: n.Scale.FIT, autoCenter: n.Scale.CENTER_BOTH }, scene: [te, ne, re, ie], fps: { target: 60, forceSetTimeOut: !1 }, input: { activePointers: 3 }, callbacks: { preBoot: e => { t?.serverRunId && e.registry.set(`serverRunId`, t.serverRunId), t?.resumeRun && e.registry.set(`paidContinueResume`, t.resumeRun), t?.homeOnly && e.registry.set(`homeOnly`, !0), e.registry.set(`initialScene`, t?.initialScene === `game` ? `game` : `title`), t?.requestNewRun && e.registry.set(`requestNewRun`, t.requestNewRun), t?.requestCheckout && e.registry.set(`requestCheckout`, t.requestCheckout); } } }); installDesktopRenderReview(game); installMobileTouchbar(game, e); if (!t?.homeOnly)
    installHolidaySelector(game, e, t); if (!t?.homeOnly)
    audioLifecycle.bind(game, e, J); return game; }
export { ae as createCanopyGame };
