// r25's approved proportions expressed as physics data, independent of renderer,
// texture upload success, route and HD registry flags. Tournament-only candidate.
const sources = [
  { width: 363, height: 580, y: 38 },
  { width: 364, height: 595, y: 36 },
  { width: 379, height: 608, y: 36 },
  { width: 436, height: 608, y: 36 },
  { width: 512, height: 671, y: 36 },
];
const boxes = [
  { x: 45, y: 75, width: 36, height: 59 },
  { x: 45, y: 71, width: 41, height: 55 },
  { x: 35, y: 57, width: 56, height: 68 },
  { x: 33, y: 49, width: 63, height: 79 },
  { x: 21, y: 25, width: 84, height: 110 },
];
export const TOURNAMENT_MOUNTS = Object.freeze(
  sources.map((source, i) => {
    const b = boxes[i],
      scale = Math.min(b.width / source.width, b.height / source.height),
      width = source.width * scale,
      height = source.height * scale,
      y = b.y + b.height - height;
    return Object.freeze({
      x: width * 0.4,
      y: y + height * ((535 - source.y) / source.height) - 80,
    });
  }),
);
export function tournamentMount(scene) {
  const mount = TOURNAMENT_MOUNTS[scene.stage];
  if (!mount) throw Error("Invalid tournament growth stage");
  return mount;
}
