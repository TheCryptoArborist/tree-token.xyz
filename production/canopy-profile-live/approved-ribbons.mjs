// Contender border ribbon with existing TreeForce artwork and game enemy geometry.
const DESIGN_WIDTH = 960;
const DESIGN_HEIGHT = 360;
const ARC_X = 480;
const ARC_Y = 600;
const OUTER_RADIUS = 570;
const INNER_RADIUS = 420;
const HALF_ANGLE = 55 * Math.PI / 180;
const DEFAULT_WIDTH = 820;

export const RIBBONS = Object.freeze([
  Object.freeze({ id: 'christmas', label: 'Merry Christmas', colors: ['#852633', '#bd4049', '#581b29'] }),
  Object.freeze({ id: 'new-year', label: 'Happy New Year', colors: ['#252052', '#6653a2', '#171431'] }),
  Object.freeze({ id: 'holidays', label: 'Happy Holidays', colors: ['#164e49', '#2f7b6d', '#103d3b'] }),
  Object.freeze({ id: 'website', label: 'Tree-Token.xyz', colors: ['#153e2e', '#397c4b', '#102e25'] }),
  Object.freeze({ id: 'buy-tree', label: 'Buy Tree', colors: ['#28512f', '#578f44', '#173b29'] }),
  Object.freeze({ id: 'nftrees', label: 'NFTrees', secondary: 'Grow Your Grove', colors: ['#42275e', '#73518c', '#302044'] }),
]);

const finite = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
const positive = (value, fallback) => {
  const result = finite(value, fallback);
  return result > 0 ? result : fallback;
};
const orientation = direction => direction === 'bottom' ? -1 : 1;

export function ribbonDimensions(width = DEFAULT_WIDTH) {
  const w = positive(width, DEFAULT_WIDTH);
  return { w, h: w * (DESIGN_HEIGHT / DESIGN_WIDTH) };
}

export function defaultRibbonPosition({ width = DEFAULT_WIDTH, direction = 'top' } = {}) {
  const scale = ribbonDimensions(width).w / DESIGN_WIDTH;
  // Align the ribbon's underlying circle with the profile circle, rather than
  // aligning the rectangular image box with the edge of the profile.
  return { x: 0, y: -orientation(direction) * (ARC_Y - DESIGN_HEIGHT / 2) * scale };
}

function supportDistance(x, y, scale, side) {
  const cy = y + side * (ARC_Y - DESIGN_HEIGHT / 2) * scale;
  // For either radial edge, squared distance is a sinusoid in angle. Its
  // maximum occurs at an angular endpoint or at this stationary direction.
  const angles = [-HALF_ANGLE, HALF_ANGLE];
  const peak = Math.atan2(x, -side * cy);
  if (peak >= -HALF_ANGLE && peak <= HALF_ANGLE) angles.push(peak);
  let maximum = 0;
  for (const radius of [INNER_RADIUS * scale, OUTER_RADIUS * scale]) {
    for (const angle of angles) {
      maximum = Math.max(maximum, Math.hypot(x + radius * Math.sin(angle), cy - side * radius * Math.cos(angle)));
    }
  }
  return maximum;
}

export function constrainRibbonPosition({ x = 0, y = 0, width = DEFAULT_WIDTH, direction = 'top', radius = 490 } = {}) {
  const requested = { x: finite(x), y: finite(y) };
  const scale = ribbonDimensions(width).w / DESIGN_WIDTH;
  const cropRadius = positive(radius, 490);
  const side = orientation(direction);
  const fits = point => supportDistance(point.x, point.y, scale, side) <= cropRadius;
  if (fits(requested)) return requested;

  let anchor = { x: 0, y: 0 };
  if (!fits(anchor)) {
    // This anchor centers the widest pair of painted points vertically. It
    // also handles smaller custom crops whenever the sector can fit at all.
    anchor = { x: 0, y: side * (OUTER_RADIUS * Math.cos(HALF_ANGLE) - ARC_Y + DESIGN_HEIGHT / 2) * scale };
    if (!fits(anchor)) return { x: 0, y: 0 }; // An oversized design cannot fit.
  }
  const dx = requested.x - anchor.x;
  const dy = requested.y - anchor.y;
  const largest = Math.max(Math.abs(dx), Math.abs(dy));
  if (!largest || !Number.isFinite(largest)) return anchor;
  const normalizedLength = Math.hypot(dx / largest, dy / largest);
  const ux = dx / largest / normalizedLength;
  const uy = dy / largest / normalizedLength;
  let lower = 0;
  // Two feasible translations of the same nonempty artwork are at most a
  // crop diameter apart. This keeps huge finite inputs numerically stable.
  let upper = Math.min(Math.hypot(dx, dy), cropRadius * 2, Number.MAX_VALUE);
  for (let step = 0; step < 52; step++) {
    const distance = lower + (upper - lower) / 2;
    const point = { x: anchor.x + ux * distance, y: anchor.y + uy * distance };
    if (fits(point)) lower = distance; else upper = distance;
  }
  return { x: anchor.x + ux * lower, y: anchor.y + uy * lower };
}

function arcPoint(radius, degrees) {
  const angle = degrees * Math.PI / 180;
  return [ARC_X + radius * Math.sin(angle), ARC_Y - radius * Math.cos(angle)];
}

function sectorPath(ctx, inner = INNER_RADIUS, outer = OUTER_RADIUS, start = -55, end = 55) {
  const a = -Math.PI / 2 + start * Math.PI / 180;
  const b = -Math.PI / 2 + end * Math.PI / 180;
  ctx.beginPath();
  ctx.arc(ARC_X, ARC_Y, outer, a, b);
  ctx.arc(ARC_X, ARC_Y, inner, b, a, true);
  ctx.closePath();
}

function polygon(ctx, points, fill, stroke = null, width = 1) {
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}

function line(ctx, points, color, width = 2) {
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
}

function strokeArc(ctx, radius, start, end, color, width) {
  ctx.beginPath();
  ctx.arc(ARC_X, ARC_Y, radius, -Math.PI / 2 + start * Math.PI / 180, -Math.PI / 2 + end * Math.PI / 180);
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
}

function ribbonBody(ctx, style) {
  const [dark, light, deepest] = style.colors;
  const satin = ctx.createRadialGradient(ARC_X, ARC_Y, INNER_RADIUS, ARC_X, ARC_Y, OUTER_RADIUS);
  satin.addColorStop(0, deepest); satin.addColorStop(.5, light); satin.addColorStop(1, dark);
  const p=(r,a)=>arcPoint(r,a);
  ctx.beginPath();
  ctx.arc(ARC_X,ARC_Y,568, -Math.PI/2-52*Math.PI/180,-Math.PI/2+52*Math.PI/180);
  ctx.quadraticCurveTo(...p(540,57),...p(490,55));
  ctx.quadraticCurveTo(...p(435,52),...p(422,46));
  ctx.arc(ARC_X,ARC_Y,422,-Math.PI/2+46*Math.PI/180,-Math.PI/2-46*Math.PI/180,true);
  ctx.quadraticCurveTo(...p(435,-52),...p(490,-55));
  ctx.quadraticCurveTo(...p(540,-57),...p(568,-52));
  ctx.closePath();ctx.fillStyle=satin;ctx.fill();ctx.strokeStyle='#edcf87';ctx.lineWidth=4;ctx.stroke();
  strokeArc(ctx,561,-51,51,'#fff0bd83',1.4);
  strokeArc(ctx,429,-45,45,'#e9cb7c6e',1.3);
}

// Original HD Arborwing sheet, cropped to its final ship upgrade.
const ship = new Image();
ship.src='/assets/arborwing-r23/proportions-hd.png';
await ship.decode();
// Exact Canopy Tyrant drawing commands from tournament/r25-game.mjs.
// This adapter changes only the rendering API, not the game design.
function drawTyrant(ctx) {
  const color=v=>typeof v==='number'?'#'+v.toString(16).padStart(6,'0'):v;
  const t={
    fillStyle(v){ctx.fillStyle=color(v);return t;},
    lineStyle(w,v){ctx.lineWidth=w;ctx.strokeStyle=color(v);return t;},
    beginPath(){ctx.beginPath();return t;},moveTo(x,y){ctx.moveTo(x,y);return t;},
    lineTo(x,y){ctx.lineTo(x,y);return t;},strokePath(){ctx.stroke();return t;},
    fillRect(...v){ctx.fillRect(...v);return t;},
    fillEllipse(x,y,w,h){ctx.beginPath();ctx.ellipse(x,y,w/2,h/2,0,0,Math.PI*2);ctx.fill();return t;},
    fillCircle(x,y,r){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();return t;},
    strokeCircle(x,y,r){ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();return t;},
    fillTriangle(a,b,c,d,e,f){ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.lineTo(e,f);ctx.closePath();ctx.fill();return t;},
    strokeTriangle(a,b,c,d,e,f){ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.lineTo(e,f);ctx.closePath();ctx.stroke();return t;}
  };
  t.fillStyle(1051415).fillTriangle(56, 2, 5, 40, 21, 90).fillTriangle(56, 2, 107, 40, 91, 90), t.fillStyle(2429742).fillEllipse(56, 48, 62, 78), t.lineStyle(4, 10114853).beginPath().moveTo(24, 86).lineTo(12, 94).moveTo(39, 88).lineTo(30, 95).moveTo(73, 88).lineTo(82, 95).moveTo(88, 86).lineTo(100, 94).strokePath(), t.lineStyle(3, 15911244).strokeTriangle(56, 4, 7, 40, 22, 89).strokeTriangle(56, 4, 105, 40, 90, 89), t.fillStyle(5052478).fillEllipse(56, 49, 44, 58), t.fillStyle(733211).fillTriangle(56, 20, 35, 47, 77, 47).fillTriangle(56, 88, 31, 58, 81, 58), t.fillStyle(16739170).fillTriangle(56, 27, 42, 47, 70, 47), t.fillStyle(16769131).fillCircle(43, 45, 6).fillCircle(69, 45, 6), t.fillStyle(461578).fillCircle(43, 45, 2).fillCircle(69, 45, 2), t.fillStyle(15911244).fillCircle(56, 66, 10), t.fillStyle('#fff7df').fillRect(53, 60, 6, 12), t.lineStyle(2, 10119423).strokeCircle(56, 66, 15), t.lineStyle(2, 6369910).beginPath().moveTo(21, 34).lineTo(35, 24).lineTo(38, 12).moveTo(91, 34).lineTo(77, 24).lineTo(74, 12).strokePath();
}
function seasonalRibbonArt(ctx, degrees, direction, icon) {
  const [x,topY]=arcPoint(494,degrees);
  const y=direction==='bottom'?DESIGN_HEIGHT-topY:topY;
  ctx.save();
  ctx.font='90px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.fillText(icon,x,y);
  ctx.restore();
}
function gameRibbonArt(ctx,degrees,direction) {
  const [x,topY]=arcPoint(494,degrees);
  const y=direction==='bottom'?DESIGN_HEIGHT-topY:topY;
  ctx.save();
  if(degrees<0) ctx.drawImage(ship,1630,482,542,242,x-78,y-35,156,70);
  else {ctx.translate(x-59,y-51);ctx.scale(1.05,1.05);drawTyrant(ctx);}
  ctx.restore();
}

function curvedText(ctx, text, { radius, size, direction, secondary = false, maxAngle = 34 }) {
  const family = secondary ? '"Trebuchet MS", Arial, sans-serif' : 'Georgia, "Times New Roman", serif';
  const glyphs = [...text];
  let spacing = secondary ? 1.05 : .7;
  const measure = () => {
    ctx.font = `bold ${size}px ${family}`;
    return glyphs.map(glyph => ctx.measureText(glyph).width);
  };
  let widths = measure();
  let length = widths.reduce((sum, width) => sum + width, 0) + spacing * Math.max(0, glyphs.length - 1);
  const available = radius * maxAngle * 2 * Math.PI / 180;
  if (length > available) {
    const fit = available / length;
    size *= fit; spacing *= fit; widths = measure();
    length = widths.reduce((sum, width) => sum + width, 0) + spacing * Math.max(0, glyphs.length - 1);
  }
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = secondary ? '#f6e6b5' : '#fff0c3';
  ctx.strokeStyle = '#18251dcc'; ctx.lineWidth = secondary ? 1.7 : 2.7;
  const bottom = direction === 'bottom';
  let advance = -length / 2;
  for (let index = 0; index < glyphs.length; index++) {
    const angle = (advance + widths[index] / 2) / radius;
    const x = ARC_X + radius * Math.sin(angle);
    const topY = ARC_Y - radius * Math.cos(angle);
    ctx.save(); ctx.translate(x, bottom ? DESIGN_HEIGHT - topY : topY);
    // Mirroring the arc reverses its tangent; the letters themselves remain
    // upright and advance from left to right on both placements.
    ctx.rotate(bottom ? -angle : angle);
    ctx.strokeText(glyphs[index], 0, 0); ctx.fillText(glyphs[index], 0, 0);
    ctx.restore();
    advance += widths[index] + spacing;
  }
}

function ribbonText(ctx, style, direction) {
  const bottom = direction === 'bottom';
  if (style.secondary) {
    curvedText(ctx, style.label, { radius: bottom ? 475 : 524, size: 58, direction });
    curvedText(ctx, style.secondary, { radius: bottom ? 525 : 490, size: 36, direction, secondary: true });
  } else {
    curvedText(ctx, style.label, { radius: bottom ? 505 : 511, size: 70, direction });
  }
}

export function drawRibbon(ctx, id, placement, { direction = 'top' } = {}) {
  const style = RIBBONS.find(ribbon => ribbon.id === id);
  if (!style || !placement) return false;
  const { x, y, w, h } = placement;
  if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return false;
  ctx.save();
  try {
    ctx.translate(x, y); ctx.scale(w / DESIGN_WIDTH, h / DESIGN_HEIGHT);
    ctx.beginPath(); ctx.rect(0, 0, DESIGN_WIDTH, DESIGN_HEIGHT); ctx.clip();
    // Canvas stores the transformed path. Restore before clipping so the same
    // exact footprint applies to mirrored artwork and upright bottom text.
    ctx.save();
    if (direction === 'bottom') { ctx.translate(0, DESIGN_HEIGHT); ctx.scale(1, -1); }
    sectorPath(ctx);
    ctx.restore(); ctx.clip();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = 0;
    ctx.save();
    if (direction === 'bottom') { ctx.translate(0, DESIGN_HEIGHT); ctx.scale(1, -1); }
    ribbonBody(ctx, style);

    ctx.restore();
    if (style.id === 'christmas') {
      seasonalRibbonArt(ctx,-43,direction,'🎄'); seasonalRibbonArt(ctx,43,direction,'🎁');
    } else if (style.id === 'new-year') {
      seasonalRibbonArt(ctx,-43,direction,'🎆'); seasonalRibbonArt(ctx,43,direction,'🎉');
    } else {
      gameRibbonArt(ctx, -43, direction); gameRibbonArt(ctx, 43, direction);
    }
    ribbonText(ctx, style, direction);
  } finally {
    ctx.restore();
  }
  return true;
}
