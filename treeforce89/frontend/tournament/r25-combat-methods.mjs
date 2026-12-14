// Generated exact r25 combat methods; missing lifecycle callbacks must fail closed.
import {attackPath as b,combatRules as M,enemyRules as N,growthStages as A,weapons as j,canopyRushRules as o,heldFireInterval as v,controllerState as w,coreDropPity as _,upgradeWeapon as g,bonusModeForWave as s,bonusIntroPhase as a,rushFlightPath as c,rushResult as l,windfallRules as x,windfallRow as S,windfallResult as C,waves as P} from "./r25-rules.mjs";
import {clearCardMs,markBonusIntro,introPhaseTime,wavePoints,challengePoints} from "./r25-round-presentation.mjs";
const D={ RUN_STARTED: `RUN_STARTED`, WAVE_STARTED: `WAVE_STARTED`, ENEMY_KILLED: `ENEMY_KILLED`, WEAPON_UPGRADED: `WEAPON_UPGRADED`, PLAYER_GREW: `PLAYER_GREW`, PLAYER_PRUNED: `PLAYER_PRUNED`, PLAYER_DAMAGED: `PLAYER_DAMAGED`, PERFECT_PRUNE: `PERFECT_PRUNE`, CHAIN_CHANGED: `CHAIN_CHANGED`, RUN_ENDED: `RUN_ENDED` };
const palette={ css: { bg: `#06110d`, bgSoft: `#0c2017`, panel: `#09170f`, cyan: `#9a68ff`, gold: `#f2c94c`, green: `#65dc79`, text: `#fff7df`, muted: `#b9c9b6`, danger: `#ff6b62` }, hex: { bg: 397581, bgSoft: 794647, panel: 595727, cyan: 10119423, gold: 15911244, green: 6675577, text: 16775135, muted: 12175798, danger: 16739170 } };
const I=palette.css,L=palette.hex;
const R=(e = 12, t = I.text) => ({ fontFamily: `Verdana, Arial, sans-serif`, fontSize: `${Math.max(e, 11)}px`, fontStyle: `bold`, color: t, stroke: `#020906`, strokeThickness: e >= 15 ? 3 : 2 });
function T(e, t) { let n = w(t, e.controllerState); return e.controllerState = n, e.controllerFireHeld = n.fire, n.pausePressed ? (e.togglePause(), n) : (e.paused || (n.shieldPressed && e.prune(), n.firePressed && e.fire(!0)), n); }
export function createCombatState(){return {stage:0,weaponLevel:0,growth:0,pruneCharge:0,lives:3,chain:0,chainUntil:0,lastShot:0,lastAutoShot:0,turboUntil:0,invulnUntil:0,pruneKills:0,waveSpawned:0,waveStart:0,waveKillsStart:0,waveClearing:!1,waveDamage:!1,nextDiveAt:0,nextEnemyFireAt:0,captureUsed:!1,capturedStage:0,grafted:!1,paused:!1,dragging:!1,dragLast:0,dragPointerId:-1,firePointerId:-1,fireHeld:!1,controllerFireHeld:!1,controllerState:w(void 0),gamepadTaught:!1,autoFire:!1,invincible:!1,hitboxes:!1,debug:!1,coords:!1,showFps:!1,pruneTaught:!1,pruneReadyAnnounced:!1,seedTaught:!1,coreTaught:!1,turboTaught:!1,boomTaught:!1,killsSinceSeed:0,killsSinceCore:0,killsSinceTurbo:0,killsSinceBoom:0,volley:0,attackSerial:0,rushTargets:0,rushDestroyed:0,rushShotsFired:0,rushShotsHit:0,wingSide:1,bossDamageFx:[],clearedRows:new Set,escortKills:new Map,escortTargets:new Map,shieldUntil:0,weaponCharge:0,attackPatternSerial:0};}
export function createCombatMethods({Vector2,CubicBezier,faceFlightPath,animateEnemy,applyEnemyFeedback,setDiveWarning,flashEnemyHit,enemyDeathFx,arborwingMount,sound:W,tone:$,particles:Q,inputEnvironment}){
for(const value of [Vector2,CubicBezier,faceFlightPath,animateEnemy,applyEnemyFeedback,setDiveWarning,flashEnemyHit,enemyDeathFx,arborwingMount,W,$,Q])if(typeof value!=="function")throw Error("Combat runtime dependency required");
const {navigator=globalThis.navigator,MouseEvent=globalThis.MouseEvent,localStorage}=inputEnvironment||{};
const n={Math:{Vector2,Clamp:function(e,t,n){return Math.max(t,Math.min(n,e))},Distance:{Between:function(e,t,n,r){var i=e-n,a=t-r;return Math.sqrt(i*i+a*a)}}},BlendModes:{ADD:1},GameObjects:{Events:{DESTROY:"destroy"}},Curves:{CubicBezier}};
return {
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
    },
updateEnemies(e, t) { let n = Math.sin((e - this.waveStart) * .00105) * 18, r = Math.sin((e - this.waveStart) * .0018) * 3; this.enemies.getChildren().forEach(i => { let a = i; if (!a.active)
        return; applyEnemyFeedback(a, e); animateEnemy(a, e); if (a.phase += t * .001, e < (a.getData(`shieldStunUntil`) || 0))
        return; if (a.getData(`boss`)) {
        if (a.settled) {
            a.x = 240 + Math.sin((e - this.waveStart) * .0011) * 138, a.y = 180 + Math.sin((e - this.waveStart) * .0021) * 25;
            this.bossDamageFx.forEach(e => e.setPosition(a.x + (e.getData(`bossOffsetX`) || 0), a.y + (e.getData(`bossOffsetY`) || 0))), e - a.lastFire > 1150 && (this.enemyFire(a), a.lastFire = e);
        }
        return;
    } let o = a.getData(`mutateAt`) || 0; o && e >= o && !a.getData(`transformed`) && a.settled && (a.setData(`transformed`, !0).setData(`mutateAt`, 0).setTexture(`wasp`).setScale(1.12), a.hp++, Q(this, a.x, a.y, 12), this.setLesson(`BLIGHT BAT MUTATED // NEW ATTACK PATTERN`, 1500), $(this, 180, .18, .05)); let s = a.getData(`motionDeadline`) || 0; !a.settled && s && e > s && (a.diving = !1, a.returning = !1, a.settled = !0, a.setAngle(0).setPosition(a.homeX + n, a.homeY + r), a.setData(`motionDeadline`, 0)), a.settled && !a.diving && !a.returning && (a.x = a.homeX + n, a.y = a.homeY + r + Math.sin(a.phase) * 1.5); }), !this.isCanopyRush() && e >= this.nextDiveAt && this.beginFormationDive(e), this.run.wave > 0 && !this.isCanopyRush() && e >= this.nextEnemyFireAt && this.formationFire(e), this.run.wave === 2 && !this.captureUsed && e > this.waveStart + 9800 && this.beginRootSnare(); },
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
    } let c = o.length > 1 ? ++this.attackSerial : 0; c && this.escortTargets.set(c, o.length), o.splice(Math.max(0, t - n)), c && this.escortTargets.set(c, o.length), o.forEach((t, n) => this.primeDive(t, e + n * 150, c, n)); let l = .48 + .52 * (this.enemies.countActive() / Math.max(1, this.waveData().spawns.length)), u = this.run.wave === 0 ? 2100 : this.run.wave === 1 ? 1650 : 1150, d = this.run.wave === 0 ? 3600 : this.run.wave === 1 ? 2200 : 1700; this.nextDiveAt = e + this.rng.range(u, d) * l; },
primeDive(e, t, n = 0, r = 0) { if (!e.active)
        return; let i = b({ wave: this.run.wave, kind: e.kind, serial: this.attackPatternSerial++, transformed: !!e.getData(`transformed`), x: e.x, y: e.y, playerX: this.player.x, escort: r === 0 ? 0 : r % 2 ? 1 : -1 }); e.diving = !0, e.settled = !1, e.setData(`divePlan`, i).setData(`motionDeadline`, t + i.warningMs + i.duration + 1800).setData(`escortAttack`, n); setDiveWarning(e, true, this.time.now); let a = this.add.rectangle(i.end.x, 604, 36, 4, i.type === `charge` ? L.danger : L.gold, .8).setDepth(6); this.tweens.add({ targets: a, alpha: .15, duration: 120, yoyo: !0, repeat: Math.ceil(i.warningMs / 240) }), this.time.delayedCall(Math.max(0, t - this.time.now) + i.warningMs, () => { a.destroy(), e.active && this.executeDive(e); }); },
executeDive(e) { if (!e.active)
        return; setDiveWarning(e, false, this.time.now); let t = e.getData(`divePlan`) || b({ wave: this.run.wave, kind: e.kind, serial: this.attackPatternSerial++, x: e.x, y: e.y, playerX: this.player.x, transformed: !!e.getData(`transformed`) }), r = new n.Curves.CubicBezier(new n.Math.Vector2(e.x, e.y), new n.Math.Vector2(t.c1.x, t.c1.y), new n.Math.Vector2(t.c2.x, t.c2.y), new n.Math.Vector2(t.end.x, t.end.y)), i = t.duration; this.time.delayedCall(Math.round(i * .42), () => e.active && e.diving && this.player.active && this.enemyFire(e)), (this.run.wave >= 4 || e.getData(`transformed`)) && this.time.delayedCall(Math.round(i * .7), () => e.active && e.diving && this.player.active && this.enemyFire(e)), this.tweens.addCounter({ from: 0, to: 1, duration: i, ease: t.type === `charge` ? `Sine.in` : `Sine.inOut`, onUpdate: n => { if (e.active) {
            let i = n.getValue() ?? 0, a = r.getPoint(i);
            e.setPosition(a.x, a.y), faceFlightPath(e, r, i);
        } }, onComplete: () => this.returnToFormation(e) }); },
returnToFormation(e) { e.active && (e.returning = !0, e.diving = !1, e.setData(`rescueWindow`, !1).setData(`motionDeadline`, this.time.now + 1800).setAngle(0).setPosition(e.homeX, -35), this.tweens.add({ targets: e, y: e.homeY, duration: 900, ease: `Sine.out`, onComplete: () => { e.active && (e.returning = !1, e.settled = !0, e.setData(`motionDeadline`, 0), e.getData(`isCaptor`) && e.getData(`holding`) && this.scheduleCaptorRaid(e)); } })); },
formationFire(e) { let t = this.enemies.getChildren().map(e => e).filter(t => t.active && t.settled && !t.diving && !t.returning && !t.getData(`isCaptor`) && !t.getData(`boss`) && e >= (t.getData(`shieldStunUntil`) || 0) && t.kind !== `small`); if (t.length) {
        let n = this.run.wave >= 5 && this.rng.next() < .35 ? 2 : 1;
        for (let r = 0; r < n; r++) {
            let n = t[this.rng.int(t.length)];
            this.enemyFire(n), n.lastFire = e;
        }
    } let n = .5 + .5 * (this.enemies.countActive() / Math.max(1, this.waveData().spawns.length)), r = this.run.wave === 0 ? 1750 : this.run.wave === 1 ? 1100 : Math.max(540, 780 - this.run.wave * 18), i = this.run.wave === 0 ? 2450 : this.run.wave === 1 ? 1650 : Math.max(850, 1250 - this.run.wave * 22); this.nextEnemyFireAt = e + this.rng.range(r, i) * n; },
fire(e = !1) { if (this.bonusIntro || !this.player.active || this.waveClearing || this.paused || this.windfall || this.challenge?.finishing)
        return; let t = j[this.weaponLevel], n = this.time.now, r = this.turboUntil > n, i = this.grafted && this.rescuedWing?.active ? [this.player, this.rescuedWing] : [this.player], a = this.weaponPoints(), o = a.length * i.length, s = t.activeCap * i.length, c = e ? 80 : t.fireMs * (r ? M.turboFireMultiplier : 1); n - this.lastShot < c || this.shots.countActive() + o > s || (this.lastShot = n, this.volley++, i.forEach(e => a.forEach(n => { let i = this.shots.get(e.x + n.x, e.y + n.y, t.projectile); if (!i)
        return; i.setActive(!0).setVisible(!0).setDepth(arborwingMount(this) ? 5 : 3).setTexture(t.projectile), i.body.enable = !0, i.setVelocity(n.vx || 0, -t.speed).setCollideWorldBounds(!0).setData(`playerShot`, !0).setData(`damage`, t.damage).setData(`pierce`, t.pierce).setData(`hitIds`, new Set).setData(`countedHit`, !1).setScale(1).clearTint(), i.body.onWorldBounds = !0, this.run.shotsFired++, this.isCanopyRush() && this.rushShotsFired++; let a = this.add.circle(e.x + n.x, e.y + n.y, t.damage > 1 ? 4 : 2.2, r ? L.cyan : t.pierce ? L.green : L.gold, .95).setStrokeStyle(1, L.green).setDepth(7); this.tweens.add({ targets: a, scale: 2.2, alpha: 0, duration: 90, onComplete: () => a.destroy() }); })), $(this, r ? 760 : t.damage > 1 ? 300 : t.pierce ? 520 : 620, .025, .03, "fire")); },
bindCollisions() { this.physics.add.overlap(this.shots, this.enemies, (e, t) => { let n = e, r = t, i = n.getData(`hitIds`); if (i?.has(r))
        return; i?.add(r), n.getData(`countedHit`) || (n.setData(`countedHit`, !0), this.run.shotsHit++, this.isCanopyRush() && this.rushShotsHit++); let a = !!r.getData(`boss`); if (this.hitEnemy(r, n.getData(`damage`) || 1, !1), a && r.active) {
        $(this, 92, .13, .1, "hit");
        let e = r.hp, t = e <= 6 ? 3 : e <= 12 ? 2 : +(e <= 18);
        t > (r.getData(`bossDamageStage`) || 0) && (r.setData(`bossDamageStage`, t), this.addBossDamage(r, t));
    } let o = n.getData(`pierce`) || 0; o > 0 ? n.setData(`pierce`, o - 1) : n.destroy(); }), this.physics.add.overlap(this.branches, this.enemies, (e, t) => this.hitEnemy(t, 6, !0)), this.physics.add.overlap(this.branches, this.bullets, (e, t) => { Q(this, t.x, t.y), t.destroy(); }), this.physics.add.overlap(this.player, this.bonusObjects, (e, t) => this.touchWindfall(t)), this.physics.add.overlap(this.player, this.pickups, (e, t) => this.collectPickup(t)), this.physics.add.overlap(this.player, this.bullets, (e, t) => { t.destroy(), this.damagePlayer(); }), this.physics.add.overlap(this.player, this.enemies, (e, t) => { this.challenge || (t.destroy(), this.damagePlayer()); }); },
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
    },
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
    },
addBossDamage(e, t) { ([[[-28, -18, -34], [24, -10, 42]], [[-12, 8, -18], [30, 18, 26]], [[-2, -26, 0], [0, 24, 90]]][t - 1] || []).forEach(([n, r, i]) => { let a = this.add.rectangle(e.x + n, e.y + r, 4, t === 3 ? 42 : 26, t === 3 ? L.gold : L.danger, .95).setAngle(i).setDepth(6); a.setData(`bossOffsetX`, n).setData(`bossOffsetY`, r), this.bossDamageFx.push(a); }); let n = t === 1 ? `ROOT ARMOR CRACKED` : t === 2 ? `TYRANT SPLINTERING` : `CORE EXPOSED // FINISH IT`; this.banner(n, t === 3 ? I.gold : I.danger), this.cameras.main.flash(100, t === 3 ? 255 : 210, t === 3 ? 205 : 75, 55, !1), W(`bossPhase`); },
clearTouchState() { this.dragging = !1, this.dragPointerId = -1, this.dragLast = 0, this.fireHeld = !1, this.firePointerId = -1; },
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
    },
addGrowth(e) { this.stage !== 4 && (this.growth += e, this.growth >= A[this.stage].need && this.grow(), this.updateHud()); },
maybeDropGrowthSeed(e, t, n) { this.killsSinceSeed++; let r = { bat: .24, borer: .72, spore: .58, small: .12 }[n]; if (!(this.killsSinceSeed >= 4) && this.rng.next() > r)
        return; this.killsSinceSeed = 0; let i = { bat: 5, borer: 10, spore: 8, small: 3 }[n], a = this.pickups.create(e, t, `growthSeed`); a.setDepth(5).setData(`pickupType`, `growth`).setData(`growthValue`, i).setData(`spin`, this.rng.range(-.12, .12)).setVelocity(this.rng.range(-24, 24), 78), a.body.setSize(15, 19, !0), this.decoratePickup(a, 21), this.seedTaught || (this.seedTaught = !0, this.setLesson(`GROWTH SEED // EXPANDS ARBORWING`, 2800)); },
maybeDropWeaponCore(e, t, n) { if (this.weaponLevel === j.length - 1 || (this.killsSinceCore++, this.pickups.getChildren().some(e => e.active && e.getData(`pickupType`) === `weapon`)))
        return; let r = { bat: .1, borer: .4, spore: .3, small: .02, boss: 1 }[n]; if (this.killsSinceCore < _(this.weaponLevel) && this.rng.next() > r)
        return; this.killsSinceCore = 0; let i = this.pickups.create(e, t, `weaponCore`); i.setDepth(6).setData(`pickupType`, `weapon`).setData(`spin`, this.rng.range(-.18, .18)).setVelocity(this.rng.range(-18, 18), 68), i.body.setSize(19, 19, !0), this.decoratePickup(i, 23), this.coreTaught || (this.coreTaught = !0, this.setLesson(`VIOLET CORE // BUILD YOUR NEXT WEAPON`, 3e3)); },
pickupGlow(e, t, r) { let i = [1, .72, .43].map((e, t) => this.add.circle(0, 0, r * e, 6619035, [.035, .065, .11][t]).setBlendMode(n.BlendModes.ADD)); return this.add.container(e, t, i); },
decoratePickup(e, t) { let r = this.pickupGlow(e.x, e.y, t).setDepth(e.depth - .5); e.setData(`halo`, r), this.tweens.add({ targets: r, alpha: .6, scale: 1.08, duration: 900, yoyo: !0, repeat: -1 }), r.once(n.GameObjects.Events.DESTROY, () => this.tweens.killTweensOf(r)), e.once(n.GameObjects.Events.DESTROY, () => r.destroy(!0)); },
maybeDropVictoryTurbo(e, t, r) { this.killsSinceTurbo++; let i = { bat: .018, borer: .09, spore: .07, small: .006 }[r]; if (!(this.killsSinceTurbo >= M.turboPity) && this.rng.next() > i)
        return; this.killsSinceTurbo = 0; let a = this.pickups.create(e, t, `victoryTurbo`); a.setScale(.115).setBlendMode(n.BlendModes.ADD).setDepth(6).setData(`pickupType`, `turbo`).setData(`spin`, this.rng.range(-.15, .15)).setVelocity(this.rng.range(-14, 14), 58), a.body?.setCircle(160), this.decoratePickup(a, 34), this.turboTaught || (this.turboTaught = !0, this.setLesson(`VICTORY TURBO // FASTER FLIGHT + FIRE, SHOT CAP UNCHANGED`, 3200)); },
maybeDropBoom(e, t, r) { this.killsSinceBoom++; let i = { bat: .03, borer: .12, spore: .09, small: .008 }[r]; if (!(this.killsSinceBoom >= 15) && this.rng.next() > i)
        return; this.killsSinceBoom = 0; let a = this.pickups.create(e, t, `boomLogo`); a.setScale(.23).setBlendMode(n.BlendModes.ADD).setDepth(6).setData(`pickupType`, `boom`).setData(`spin`, this.rng.range(-.22, .22)).setVelocity(this.rng.range(-16, 16), 62), a.body?.setCircle(104), this.decoratePickup(a, 33), this.boomTaught || (this.boomTaught = !0, this.setLesson(`$BOOM BLAST // CLEAR FIRE + STRIKE DIVERS`, 3e3)); },
updatePickups(e) { this.pickups.getChildren().forEach(e => { let t = e; if (!t.active)
        return; let n = t.getData(`halo`); n?.active && n.setPosition(t.x, t.y).setAngle(-t.angle), t.setAngle(0), t.y > 635 && (n?.destroy(), t.destroy()); }), this.enemies.getChildren().forEach(e => { let t = e; t.active && t.kind === `small` && (t.y > 635 || t.x < -40 || t.x > 520) && t.destroy(); }); },
collectPickup(e) { if (!e.active)
        return; e.getData(`halo`)?.destroy(); let t = e.getData(`pickupType`); t === `weapon` ? this.collectWeaponCore(e) : t === `turbo` ? this.collectVictoryTurbo(e) : t === `boom` ? this.collectBoom(e) : this.collectGrowthSeed(e); },
collectGrowthSeed(e) {
        if (!e.active)
            return;
        let t = e.getData(`growthValue`) || 5, n = e.x, r = e.y;
        e.destroy(), this.stage === 4 ? (this.run.score += 250, this.pickupBanner(`GROWTH SEED
SCORE +250`, I.green), this.setLesson(`ANCIENT CANOPY // SEED BONUS +250`, 2200)) : (this.addGrowth(t), this.pickupBanner(`GROWTH SEED\n+${t} GROWTH`, I.green), this.setLesson(`GROWTH SEED +${t}`, 2050)), Q(this, n, r, 12), W(`seed`), this.updateHud();
    },
collectWeaponCore(e) {
        if (!e.active)
            return;
        let { x: t, y: n } = e;
        e.destroy();
        let r = g(this.weaponLevel, this.weaponCharge);
        this.weaponLevel = r.level, this.weaponCharge = r.charge, this.run.score += r.score, r.upgraded ? (this.events.emit(D.WEAPON_UPGRADED, { level: this.weaponLevel }), this.pickupBanner(`WEAPON UPGRADE\n${j[this.weaponLevel].name}`, I.gold), this.setLesson(this.weaponLevel === 4 ? `TRIPLE CANNON // TWO VOLLEYS PER WING` : `FIREPOWER ${this.weaponLevel + 1}/5 // ${j[this.weaponLevel].name}`, 3700)) : r.score ? this.pickupBanner(`MAX WEAPON
SCORE +500`, I.gold) : (this.pickupBanner(`WEAPON CORE ${this.weaponCharge}/${j[this.weaponLevel].coresToNext}\nNEXT: ${j[this.weaponLevel + 1].short}`, I.cyan), this.setLesson(`COLLECT VIOLET CORES TO COMPLETE THE NEXT UPGRADE`, 3200)), Q(this, t, n, 18), W(r.upgraded ? `upgrade` : `core`), this.updateHud();
    },
collectVictoryTurbo(e) {
        if (!e.active)
            return;
        this.run.turboPickups = (this.run.turboPickups || 0) + 1;
        let { x: t, y: n } = e;
        e.destroy(), this.turboUntil = this.time.now + M.turboMs, this.pickupBanner(`VICTORY TURBO
7 SECOND BOOST`, I.gold), this.setLesson(`FASTER FLIGHT + FASTER SAP FIRE // SHOT CAP UNCHANGED`, 3400), Q(this, t, n, 22), W(`turbo`);
    },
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
    },
grow() { this.growth = 0, this.stage++, this.run.maxStage = Math.max(this.run.maxStage, this.stage), this.applyStage(), this.events.emit(D.PLAYER_GREW, { stage: this.stage }), this.banner(`${A[this.stage].name}\nARBORWING EXPANDED`, I.green), Q(this, this.player.x, this.player.y, 26), W(`growth`), this.cameras.main.flash(180, 60, 190, 80, !1), this.pruneTaught || (this.pruneTaught = !0, this.time.delayedCall(1900, () => this.setLesson(`GROWTH = SCORE + SHIELD RANGE + LARGER TARGET`, 3300))); },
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
    },
scorePrune() { let e = ``, t = 0; this.pruneKills >= 8 ? (e = `PERFECT SHIELD`, t = 3e3, this.run.perfect++, this.events.emit(D.PERFECT_PRUNE, { kills: this.pruneKills })) : this.pruneKills >= 5 ? (e = `GREAT SHIELD`, t = 1200) : this.pruneKills >= 3 ? (e = `GOOD SHIELD`, t = 500) : this.pruneKills === 1 && (e = `TIMELY SHIELD`, t = 250), e && (this.run.score += t, this.banner(`${e}\n${this.pruneKills} SHOTS · +${t.toLocaleString()}`, e.startsWith(`PERFECT`) ? I.gold : I.green), $(this, 190, .35, .09)), this.updateHud(); },
updateShield(e) { if (this.shieldRing) {
        if (e >= this.shieldUntil) {
            this.shieldRing.destroy(), this.shieldRing = void 0, this.shieldUntil = 0, W(`shieldOff`), this.updateHud();
            return;
        }
        this.shieldRing.setPosition(this.player.x, this.player.y).setAlpha(e > this.shieldUntil - 700 ? Math.floor(e / 100) % 2 ? .3 : .9 : .85), this.pruneText.setText(`SHIELD ${(Math.max(0, this.shieldUntil - e) / 1e3).toFixed(1)}s`).setColor(I.gold);
    } },
beginRootSnare() { this.captureUsed = !0; let e = this.player.x < 240 ? 420 : 60, t = this.enemies.create(e, -55, `rootCaptor`); t.kind = `borer`, t.hp = 6, t.homeX = e, t.homeY = 105, t.phase = 0, t.diving = !0, t.settled = !1, t.returning = !1, t.formationIndex = -2, t.lastFire = 0, t.setData(`isCaptor`, !0).setData(`formationRow`, -1).setData(`motionDeadline`, this.time.now + 5200).setDepth(5).setScale(1.12), this.snareEnemy = t, this.banner(`ROOT CAPTOR DESCENDING`, I.danger), this.setLesson(`CAPTOR CRAFT IS ALIGNING A ROOT BEAM`, 2600), this.tweens.add({ targets: t, x: this.player.x, y: 245, duration: 1150, ease: `Sine.inOut`, onComplete: () => { t.active && (t.diving = !1, this.snareBeam = this.add.rectangle(t.x, t.y + 24 + 350 / 2, 72, 350, 6675577, .2).setStrokeStyle(4, 15911244, .95).setDepth(2), this.tweens.add({ targets: this.snareBeam, alpha: { from: .12, to: .46 }, duration: 160, yoyo: !0, repeat: 12 }), t.setData(`snareUntil`, this.time.now + 3100), this.setLesson(`MOVE OUTSIDE THE GOLD ROOT BEAM`, 2800)); } }); },
updateCapture(e) { if (this.rescuedWing?.active && this.player.active) {
        let e = 54 + this.stage * 5;
        (this.player.x + e * this.wingSide > 455 || this.player.x + e * this.wingSide < 25) && (this.wingSide *= -1), this.rescuedWing.setPosition(this.player.x + e * this.wingSide, this.player.y).setAngle(0);
    } this.capturedWing?.active && this.snareEnemy?.active && this.capturedWing.setPosition(this.snareEnemy.x, this.snareEnemy.y + 45).setAngle(this.snareEnemy.angle); let t = this.snareEnemy; if (!t?.active || !this.snareBeam?.active)
        return; this.snareBeam.x = t.x; let n = t.getData(`snareUntil`) || 0; this.player.active && e < n && Math.abs(this.player.x - t.x) < 36 && this.player.y > t.y ? this.capturePlayer(t) : n && e >= n && (this.snareBeam.destroy(), this.snareBeam = void 0, this.snareEnemy = void 0, t.setData(`isCaptor`, !1), this.returnToFormation(t), this.setLesson(`ROOT SNARE EVADED`, 1400)); },
capturePlayer(e) { if (this.player.active) {
        if (this.waveDamage = !0, this.snareBeam?.destroy(), this.snareBeam = void 0, this.capturedStage = this.stage, e.setData(`holding`, !0).setData(`corruptionHits`, 0), this.capturedWing = this.physics.add.sprite(e.x, e.y + 45, `playerSheet`, this.stage).setDepth(4).setScale(A[this.stage].scale).setTint(12610815), this.lives--, this.weaponLevel > 0 && this.weaponLevel--, this.weaponCharge = 0, this.player.setActive(!1).setVisible(!1), this.player.body.enable = !1, this.banner(`ARBORWING CAPTURED`, I.danger), this.setLesson(`CAPTOR WILL ATTACK // STRIKE DURING GOLD RESCUE WINDOW`, 3100), $(this, 72, .45, .16), this.updateHud(), this.tweens.add({ targets: e, y: -55, duration: 600, ease: `Sine.in`, onComplete: () => this.returnToFormation(e) }), this.lives <= 0) {
            this.time.delayedCall(750, () => this.endRun());
            return;
        }
        this.time.delayedCall(900, () => { this.stage = 0, this.growth = 0, this.pruneCharge = 0, this.applyStage(!1), this.player.setPosition(240, 460).setActive(!0).setVisible(!0), this.player.body.enable = !0, this.invulnUntil = this.time.now + 1600, this.banner(`RESERVE SEEDLING DEPLOYED`, I.green), this.updateHud(); });
    } },
scheduleCaptorRaid(e) { e.getData(`raidScheduled`) || (e.setData(`raidScheduled`, !0), this.time.delayedCall(1850, () => { e.setData(`raidScheduled`, !1), e.active && e.getData(`holding`) && this.capturedWing?.active && this.captorRaid(e); })); },
captorRaid(e) { if (!e.active)
        return; e.settled = !1, e.diving = !0, e.setData(`rescueWindow`, !0).setData(`motionDeadline`, this.time.now + 3600).setTint(16769131), this.banner(`RESCUE WINDOW OPEN`, I.gold), this.setLesson(`ATTACK THE CAPTOR DURING ITS DIVE`, 2100); let t = n.Math.Clamp(this.player.x + this.rng.range(-55, 55), 60, 420); this.time.delayedCall(520, () => e.active && this.enemyFire(e)), this.time.delayedCall(820, () => e.active && this.enemyFire(e)), this.tweens.add({ targets: e, x: t, y: 405, angle: e.x < 240 ? 38 : -38, duration: 1050, ease: `Sine.in`, onComplete: () => this.returnToFormation(e) }); },
corruptCapturedWing(e) { let t = this.time.now; if (t - (e.getData(`lastCorruptAt`) || 0) < 700)
        return; e.setData(`lastCorruptAt`, t); let n = (e.getData(`corruptionHits`) || 0) + 1; if (e.setData(`corruptionHits`, n), this.setLesson(n < 3 ? `CAPTIVE SHIELD HIT ${n}/3 // WAIT FOR THE DIVE` : `CAPTURED ARBORWING CORRUPTED`, 1800), $(this, 95, .18, .08), n < 3)
        return; let r = e.x, i = e.y + 45; this.capturedWing?.destroy(), this.capturedWing = void 0, e.setData(`holding`, !1), this.snareEnemy = void 0; let a = this.enemies.create(r, i, `playerSheet`, this.capturedStage); a.kind = `borer`, a.hp = 3, a.homeX = 240, a.homeY = 140, a.phase = 0, a.diving = !0, a.settled = !1, a.returning = !1, a.formationIndex = -3, a.lastFire = 0, a.setData(`corrupted`, !0).setData(`formationRow`, -1).setData(`motionDeadline`, t + 4200).setDepth(4).setScale(A[this.capturedStage].scale).setTint(16732104), this.banner(`ARBORWING CORRUPTED`, I.danger), this.executeDive(a); },
rescueCapturedWing(e) {
        e !== this.snareEnemy || !this.capturedWing?.active || !e.getData(`rescueWindow`) || (this.capturedWing.destroy(), this.capturedWing = void 0, this.snareBeam?.destroy(), this.snareBeam = void 0, this.snareEnemy = void 0, e.setData(`holding`, !1), this.grafted = !0, this.wingSide = this.player.x > 240 ? -1 : 1, this.rescuedWing = this.add.sprite(this.player.x + (54 + this.stage * 5) * this.wingSide, this.player.y, `playerSheet`, this.stage).setDepth(4).setScale(this.player.scaleX, this.player.scaleY), this.banner(`FULL-SIZE ARBORWING RESCUED
DUAL CANOPY ONLINE`, I.gold), this.setLesson(`MATCHED WINGS // BOTH FIRE TOGETHER`, 2800), this.run.score += 2500, Q(this, e.x, e.y, 34), W(`rescue`));
    },
roundSequence() { this.run.clearedWaves = Math.max(this.run.clearedWaves || 0, this.run.wave + 1), this.waveDamage || (this.run.cleanWaves = 1), this.waveClearing = !0, this.bullets.clear(!0, !0); let e = this.run.wave + 1, t = e === P.length, n = this.add.rectangle(240, 350, 402, 224, L.panel, .99).setStrokeStyle(3, L.gold), r = this.add.text(240, 282, t ? `THE TYRANT HAS FALLEN` : `CANOPY ${String(e).padStart(2, `0`)} SECURED`, R(18, I.gold)).setOrigin(.5), i = s(this.run.wave), a = i === `challenge` ? `CANOPY CHALLENGE` : i === `windfall` ? `WINDFALL GAUNTLET` : this.waveData(this.run.wave + 1).name, o = this.add.text(240, 330, `BLIGHT CLEARED  ${this.run.kills - this.waveKillsStart}\nCHAIN          ${this.chain}\n+${wavePoints(this.run.score, this.waveScoreStart)} POINTS THIS ATTEMPT\n\n${t ? `VICTORY // THE CANOPY ENDURES` : `NEXT // ${a}`}`, R(13, I.text)).setOrigin(.5, 0).setAlign(`center`).setLineSpacing(8), c = this.add.container(0, 0, [n, r, o]).setDepth(25).setAlpha(0); this.tweens.add({ targets: c, alpha: 1, duration: 220 }), W(t ? `victory` : `clear`), this.time.delayedCall(clearCardMs(e, t), () => { c.destroy(!0), t ? this.endRun(!0) : i === `challenge` ? this.startChallenge(this.run.wave + 1) : i === `windfall` ? this.startWindfall(this.run.wave + 1) : this.startWave(this.run.wave + 1); }); },
showBonusIntro(e) {
        this.bonusIntro?.card.destroy(!0), this.clearTouchState(), this.player.setVelocity(0, 0), this.shots.clear(!0, !0), this.bullets.clear(!0, !0), this.tweens.killTweensOf(this.notice), this.notice.setVisible(!1), this.lessonText.setY(128).setVisible(!1), this.bonusText.setVisible(!1);
        let t = e === `challenge`, n = this.add.rectangle(240, 340, 418, 266, L.panel, .99).setStrokeStyle(3, L.gold), r = this.add.text(240, 234, `TREE ARCADE // BONUS STAGE`, R(11, I.green)).setOrigin(.5).setLetterSpacing(1), i = this.add.text(240, 278, t ? `CHALLENGE ROUND` : `BONUS ROUND`, R(26, I.gold)).setOrigin(.5), a = this.add.text(240, 316, t ? `CANOPY CHALLENGE` : `WINDFALL GAUNTLET`, R(15, I.green)).setOrigin(.5), o = this.add.text(240, 359, t ? `SHOOT ALL 40 TARGETS · NO ENEMY FIRE
PERFECT BONUS: 10,000 POINTS` : `DODGE LIMBS · COLLECT GOLD SEEDS
NO LIVES LOST · CLEAN RUN EARNS A CORE`, R(12, I.text)).setOrigin(.5).setAlign(`center`).setLineSpacing(9), s = this.add.text(240, 433, `GET READY`, R(22, I.gold)).setOrigin(.5), c = this.add.container(0, 0, [n, r, i, a, o, s]).setDepth(26);
        this.bonusIntro = { elapsed: 0, phase: `title`, card: c, prompt: s, repeat: markBonusIntro(this.game, e) }, W(t ? `challenge` : `windfallIntro`);
    },
updateBonusIntro(e) { let t = this.bonusIntro; if (!t || this.paused)
        return; t.elapsed += e; let n = a(introPhaseTime(t.elapsed, t.repeat)); if (n !== t.phase) {
        if (t.phase = n, n === `complete`) {
            t.card.destroy(!0), this.bonusIntro = void 0, this.bonusText.setVisible(!0), this.lessonText.setVisible(!0), this.setLesson(this.challenge ? `CHALLENGE ROUND // NO ENEMY FIRE · LIVES SAFE` : `WINDFALL BONUS // DODGE LIMBS · COLLECT GOLD SEEDS`, 2400);
            return;
        }
        t.prompt.setText(n === `ready` ? `READY…` : `GO!`).setColor(n === `go` ? I.green : I.gold), W(n === `ready` ? `ready` : `go`);
    } },
startChallenge(e) {
        this.challenge || (this.clearTouchState(), this.controllerFireHeld = !1, this.shots.clear(!0, !0), this.bullets.clear(!0, !0), this.pickups.clear(!0, !0), this.enemies.clear(!0, !0), this.challenge = { elapsed: 0, spawned: 0, escaped: 0, nextWave: e, finishing: !1 }, this.waveClearing = !1, this.rushDestroyed = 0, this.rushShotsFired = 0, this.rushShotsHit = 0, this.rushTargets = o.targets, this.player.setVelocity(0, 0).setPosition(240, 460).setAlpha(1), this.waveText.setText(`BONUS
SHOOT`), this.turboText.setVisible(!1), this.bonusText = this.add.text(240, 86, ``, R(11, I.gold)).setOrigin(.5).setAlign(`center`).setDepth(22).setBackgroundColor(`#020906`).setPadding(8, 4, 8, 4), this.showBonusIntro(`challenge`), this.updateFireHud());
    },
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
    } },
finishChallenge() { let e = this.challenge; if (!e || e.finishing)
        return; e.finishing = !0, this.shots.clear(!0, !0), this.player.setVelocityX(0), this.bonusText.destroy(); let t = l({ destroyed: this.rushDestroyed, escaped: e.escaped, shots: this.rushShotsFired, hits: this.rushShotsHit }); this.run.score += t.bonus; let n = this.add.rectangle(240, 342, 402, 224, L.panel, .99).setStrokeStyle(3, L.gold), r = this.add.text(240, 342, `${t.perfect ? `PERFECT CANOPY!` : `CANOPY CHALLENGE COMPLETE`}\n\nTARGETS ${this.rushDestroyed} / ${o.targets} · MISSED ${e.escaped}\nSHOT ACCURACY ${t.accuracy}%\n${challengePoints(this.rushDestroyed, o.targetScore, t.bonus)}\n\nNEXT // ${this.waveData(e.nextWave).name}`, R(13, I.text)).setOrigin(.5).setAlign(`center`).setLineSpacing(5), i = this.add.container(0, 0, [n, r]).setDepth(25); W(t.perfect ? `perfect` : `clear`), this.updateHud(), this.time.delayedCall(3200, () => { this.sys.isActive() && (i.destroy(!0), this.challenge = void 0, this.startWave(e.nextWave), this.updateFireHud()); }); },
startWindfall(e) {
        this.windfall || (this.clearTouchState(), this.shots.clear(!0, !0), this.bullets.clear(!0, !0), this.bonusObjects.clear(!0, !0), this.windfall = { elapsed: 0, row: 0, collected: 0, bumps: 0, nextWave: e, finishing: !1 }, this.player.setVelocity(0, 0).setPosition(240, 460).setAlpha(1), this.bonusText = this.add.text(240, 84, ``, R(11, I.gold)).setOrigin(.5).setAlign(`center`).setDepth(22).setBackgroundColor(`#020906`).setPadding(8, 4, 8, 4), this.waveText.setText(`BONUS
DODGE`), this.showBonusIntro(`windfall`), this.updateHud(), this.updateFireHud());
    },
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
    } },
touchWindfall(e) { let t = this.windfall; if (!t || t.finishing || !e.active)
        return; let n = e.getData(`bonusKind`) === `seed`, r = e.x, i = e.y; e.destroy(), n ? (t.collected++, this.run.score += 100, Q(this, r, i, 6), $(this, 580, .06, .04)) : (t.bumps++, this.cameras.main.shake(90, .006), this.setLesson(`LIMB CONTACT // KEEP DODGING · LIVES SAFE`, 1200), $(this, 120, .08, .04)), this.updateHud(); },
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
    },
bindInput() { this.input.addPointer(2); let e = this.input.keyboard, t = () => { this.fireHeld = !0, this.fire(); }, r = () => this.fireHeld = !1; e.addKey(`Z`).on(`down`, t).on(`up`, r), e.addKey(`X`).on(`down`, t).on(`up`, r), e.addKey(`SPACE`).on(`down`, () => this.prune()), e.addKey(`ESC`).on(`down`, () => this.togglePause()), e.addKey(`BACKTICK`).on(`down`, () => { this.debug = !this.debug, this.debugPanel.setVisible(this.debug); }); let i = e => { e.id === this.dragPointerId && (this.dragging = !1, this.dragPointerId = -1); }; this.input.on(`pointerdown`, e => { let t = e.event instanceof MouseEvent; if (t && e.button === 0 && e.y >= 155 && e.y <= 620) {
        e.event?.preventDefault(), this.firePointerId = e.id, this.fireHeld = !0, this.fire(!0);
        return;
    } !t && e.y <= 620 && this.dragPointerId < 0 && (e.event?.preventDefault(), this.dragging = !0, this.dragPointerId = e.id, this.dragLast = e.x); }), this.input.on(`pointermove`, e => { if (!this.paused && this.dragging && e.id === this.dragPointerId && e.isDown) {
        e.event?.preventDefault();
        let t = e.x - this.dragLast;
        this.player.x = n.Math.Clamp(this.player.x + t, 35, 445), this.dragLast = e.x;
    } }), this.input.on(`pointerup`, e => { i(e), e.id === this.firePointerId && (this.fireHeld = !1, this.firePointerId = -1); }), this.input.on(`pointerout`, i); },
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
    },
autoPause() { this.paused || this.togglePause(); },
toggleAutoFire() { this.autoFire = !this.autoFire, this.fireHeld = !1, this.firePointerId = -1, this.lastAutoShot = this.time.now, this.autoFire && this.fire(), this.updateAutoHud(), this.setLesson(this.autoFire ? `AUTO FIRE ON // SLOWER, CAPPED, STRAIGHT AHEAD` : `AUTO FIRE OFF // MANUAL FIRE IS FASTEST`, 1900); },
updateAutoHud() {
        this.autoText && (this.autoText.setText(this.autoFire ? `AUTO FIRE
ON` : `AUTO FIRE
TAP TO ON`).setColor(this.autoFire ? I.gold : I.text), this.autoButtonBg.setStrokeStyle(3, this.autoFire ? L.green : L.gold));
    }
};}
