export const boardSize = 11;
export const roundLengthMs = 30_000;
export const actionDelayMs = 85;
export const directions = [[0,-1],[1,0],[0,1],[-1,0]];

export function createMaze(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error('Invalid round date');
  let seed = Number(day.replaceAll('-', ''));
  function shuffle(items) {
    for (let i = items.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = Math.floor((seed / 4294967296) * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  }
  const tiles = new Uint8Array(boardSize ** 2);
  const gates = new Map();
  const nuts = new Map();
  const index = (x,y) => y * boardSize + x;
  function carve(x,y) {
    tiles[index(x,y)] = 1;
    for (const [dx,dy] of shuffle([...directions])) {
      const nx = x + 2 * dx, ny = y + 2 * dy;
      if (nx <= 0 || ny <= 0 || nx >= boardSize-1 || ny >= boardSize-1 || tiles[index(nx,ny)]) continue;
      tiles[index(x+dx,y+dy)] = 1;
      carve(nx,ny);
    }
  }
  carve(1,1);
  const gaps = [], rooms = [];
  for (let y=1; y<boardSize-1; y++) {
    for (let x=1; x<boardSize-1; x++) {
      const p=index(x,y);
      if ((x+y)%2 && !tiles[p]) gaps.push(p);
      if (x%2 && y%2 && p!==index(1,1)) rooms.push(p);
    }
  }
  shuffle(gaps).slice(0,8).forEach((p,i)=>gates.set(p,i%2));
  shuffle(rooms).forEach((p,i)=>nuts.set(p,i<4?30:10));
  return {tiles,gates,nuts,pos:index(1,1),phase:0,points:0,lastAt:-Infinity,actions:0,scoreAt:null};
}

// Elapsed time is supplied by the caller. Ranked review uses the server clock.
export function step(maze, direction, at) {
  if (!Number.isFinite(at) || at < 0 || at >= roundLengthMs ||
      at-maze.lastAt < actionDelayMs || !Number.isInteger(direction) || direction<0 || direction>4) return false;
  if (direction === 4) maze.phase = 1-maze.phase;
  else {
    const [dx,dy] = directions[direction];
    const next=maze.pos + dx + boardSize*dy;
    if (!maze.tiles[next] && maze.gates.get(next)!==maze.phase) return false;
    maze.pos=next;
    if (maze.nuts.has(next)) {
      maze.points+=maze.nuts.get(next);
      maze.nuts.delete(next);
      maze.scoreAt=at;
    }
  }
  maze.lastAt=at;
  maze.actions++;
  return true;
}
