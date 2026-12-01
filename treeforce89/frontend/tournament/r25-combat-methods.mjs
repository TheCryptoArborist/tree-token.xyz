// Generated exact r25 combat methods; missing lifecycle callbacks must fail closed.
import {attackPath as b,combatRules as M,enemyRules as N,growthStages as A,weapons as j,canopyRushRules as o,heldFireInterval as v,controllerState as w} from "./r25-rules.mjs";
const D={ RUN_STARTED: `RUN_STARTED`, WAVE_STARTED: `WAVE_STARTED`, ENEMY_KILLED: `ENEMY_KILLED`, WEAPON_UPGRADED: `WEAPON_UPGRADED`, PLAYER_GREW: `PLAYER_GREW`, PLAYER_PRUNED: `PLAYER_PRUNED`, PLAYER_DAMAGED: `PLAYER_DAMAGED`, PERFECT_PRUNE: `PERFECT_PRUNE`, CHAIN_CHANGED: `CHAIN_CHANGED`, RUN_ENDED: `RUN_ENDED` };
const palette={ css: { bg: `#06110d`, bgSoft: `#0c2017`, panel: `#09170f`, cyan: `#9a68ff`, gold: `#f2c94c`, green: `#65dc79`, text: `#fff7df`, muted: `#b9c9b6`, danger: `#ff6b62` }, hex: { bg: 397581, bgSoft: 794647, panel: 595727, cyan: 10119423, gold: 15911244, green: 6675577, text: 16775135, muted: 12175798, danger: 16739170 } };
const I=palette.css,L=palette.hex;
function T(e, t) { let n = w(t, e.controllerState); return e.controllerState = n, e.controllerFireHeld = n.fire, n.pausePressed ? (e.togglePause(), n) : (e.paused || (n.shieldPressed && e.prune(), n.firePressed && e.fire(!0)), n); }
export function createCombatState(){return {stage:0,weaponLevel:0,growth:0,pruneCharge:0,lives:3,chain:0,chainUntil:0,lastShot:0,lastAutoShot:0,turboUntil:0,invulnUntil:0,pruneKills:0,waveSpawned:0,waveStart:0,waveKillsStart:0,waveClearing:!1,waveDamage:!1,nextDiveAt:0,nextEnemyFireAt:0,captureUsed:!1,capturedStage:0,grafted:!1,paused:!1,dragging:!1,dragLast:0,dragPointerId:-1,firePointerId:-1,fireHeld:!1,controllerFireHeld:!1,controllerState:w(void 0),gamepadTaught:!1,autoFire:!1,invincible:!1,hitboxes:!1,debug:!1,coords:!1,showFps:!1,pruneTaught:!1,pruneReadyAnnounced:!1,seedTaught:!1,coreTaught:!1,turboTaught:!1,boomTaught:!1,killsSinceSeed:0,killsSinceCore:0,killsSinceTurbo:0,killsSinceBoom:0,volley:0,attackSerial:0,rushTargets:0,rushDestroyed:0,rushShotsFired:0,rushShotsHit:0,wingSide:1,bossDamageFx:[],clearedRows:new Set,escortKills:new Map,escortTargets:new Map,shieldUntil:0,weaponCharge:0,attackPatternSerial:0};}
export function createCombatMethods({Vector2,CubicBezier,faceFlightPath,animateEnemy,applyEnemyFeedback,setDiveWarning,flashEnemyHit,enemyDeathFx,arborwingMount,sound:W,tone:$,particles:Q}){
for(const value of [Vector2,CubicBezier,faceFlightPath,animateEnemy,applyEnemyFeedback,setDiveWarning,flashEnemyHit,enemyDeathFx,arborwingMount,W,$,Q])if(typeof value!=="function")throw Error("Combat runtime dependency required");
const n={Math:{Vector2,Clamp:function(e,t,n){return Math.max(t,Math.min(n,e))}},Curves:{CubicBezier}};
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
    }
};}
