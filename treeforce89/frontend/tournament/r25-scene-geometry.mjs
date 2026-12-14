// Generated source-backed geometry only; not a complete game scene.
import {growthStages as A,weapons as j} from "./r25-rules.mjs";
// Mounts are expressed in the logical 128x160 player frame, before stage scale.
// Match the upper gold surface of each reviewed glider, below the hero's feet/hands.
export function arborwingMount(scene){
 if(!scene.registry.get('seedlingHDReview'))return null;
 const stage=scene.stage;
 const layout=stage===0?scene.registry.get('seedlingArtLayout'):scene.registry.get('growthArtLayouts')?.[stage-1];
 if(!layout)return null;
 const front=[.868,.865,.865,.82,.82][stage];
 return {x:layout.width*.40,y:layout.y+layout.height*(layout.mountFront??front)-80};
}

export const geometryDefaults={stage:0,weaponLevel:0,volley:0};
export const geometryMethods={makeGroups() { this.shots = this.physics.add.group({ maxSize: 90 }), this.enemies = this.physics.add.group(), this.bullets = this.physics.add.group(), this.branches = this.physics.add.group(), this.pickups = this.physics.add.group(), this.bonusObjects = this.physics.add.group(); },
applyStage(e = !0) { this.player.setTexture(`playerSheet`, this.stage).setScale(A[this.stage].scale), this.player.body.setSize(A[this.stage].hit, 26 + this.stage * 5), this.rescuedWing?.active && this.rescuedWing.setTexture(`playerSheet`, this.stage).setScale(A[this.stage].scale).clearTint(), this.stageText.setText(`GROWTH ${this.stage + 1}/5 // ${A[this.stage].name}  ×${A[this.stage].mult.toFixed(2)}`), this.powerText.setText(`WEAPON ${this.weaponLevel + 1}/5 // ${j[this.weaponLevel].name}`), e && this.stage > 1 && this.setLesson(`${A[this.stage].name} // STRONGER SHIELD · HIGHER SCORE`, 1800); },
branchMount() { const mount = arborwingMount(this); if (mount)
        return mount; return [{ x: 9, y: 15 }, { x: 14, y: 13 }, { x: 18, y: 8 }, { x: 21, y: 1 }, { x: 25, y: -8 }][this.stage]; },
weaponPoints() { let e = this.volley % 2 == 0 ? -1 : 1, t = this.branchMount(), n = A[this.stage].scale, r = t.x * n, i = t.y * n; switch (this.weaponLevel) {
        case 0: return [{ x: e * r, y: i }];
        case 1: return [{ x: 0, y: i - 3 }];
        case 2: return [-1, 1].map(e => ({ x: e * r, y: i }));
        case 3: return [-1, 1].map(e => ({ x: e * r * .8, y: i, vx: e * 22 }));
        default: return [-1, 0, 1].map(e => ({ x: e * r * .72, y: i - 4, vx: e * 12 }));
    } }};
export function initializePlayer(){this.player = this.physics.add.sprite(240, 460, `playerSheet`, 0).setDepth(4).setScale(A[0].scale).setCollideWorldBounds(!0);this.player.body.setSize(18, 26);}
