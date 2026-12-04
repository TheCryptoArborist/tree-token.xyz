// Entry-screen presentation only; the authenticated title and game are untouched.
export function createTitlePolish(scene, background, style, colors, ink) {
  background(scene);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const text = (y, label, size, color) => scene.add.text(240, y, label, style(size, color)).setOrigin(.5);
  scene.add.rectangle(240,360,480,720,colors.bg,.48);
  scene.add.rectangle(240,360,430,674,colors.bg,.56).setStrokeStyle(1,colors.green,.55);
  text(48,'TREE ARCADE PRESENTS',10,ink.gold).setLetterSpacing(2);
  text(94,'TREE FORCE ’89',34,ink.green).setShadow(2,2,ink.cyan,0);
  text(133,'CANOPY COMMAND',18,ink.gold).setLetterSpacing(2);
  text(163,'GROW. SHIELD. DEFEND THE CANOPY.',10,ink.text);
  // Original approved frame, uniformly scaled: no stretching or new hero artwork.
  const glow=scene.add.ellipse(240,337,105,15,colors.green,.12);
  scene.add.ellipse(240,337,69,5,colors.gold,.25);
  const hero=scene.add.sprite(240,211,'playerSheet',0).setScale(2.4);
  for (const [x,y] of [[83,232],[397,232]]) {
    const bat=scene.add.sprite(x,y,'bat').setScale(.95).setAlpha(.75);
    if(!reduced)scene.tweens.add({targets:bat,y:y-5,duration:1800,yoyo:true,repeat:-1,ease:'Sine.inOut'});
  }
  // Small deterministic accents; no gameplay random stream or per-frame allocation.
  for(let i=0;i<8;i++) {
    const dot=scene.add.circle(64+(i*47)%350,190+(i*31)%140,i%3===0?1.4:1,colors.green,.25);
    if(!reduced)scene.tweens.add({targets:dot,y:dot.y-12,alpha:.08,duration:2200+i*170,yoyo:true,repeat:-1});
  }
  if(!reduced){
    scene.tweens.add({targets:hero,y:207,duration:1600,yoyo:true,repeat:-1,ease:'Sine.inOut'});
    scene.tweens.add({targets:glow,alpha:.6,duration:1600,yoyo:true,repeat:-1,ease:'Sine.inOut'});
  }
  text(364,'ARBORWING READY',11,ink.green).setLetterSpacing(1);
  text(388,'10 WAVES  ·  FINAL BOSS  ·  1 PLAYER',9,ink.gold);
}
