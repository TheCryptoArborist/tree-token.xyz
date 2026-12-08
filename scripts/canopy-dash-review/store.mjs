import { DatabaseSync } from 'node:sqlite';
import { createMaze, step, roundLengthMs } from '../../dapp/canopy-dash/rules.mjs';

export function openReviewStore(path, now = Date.now) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS buys(wallet TEXT, cents INTEGER, finalized INTEGER);
    CREATE TABLE IF NOT EXISTS runs(day TEXT, wallet TEXT, started INTEGER, PRIMARY KEY(day,wallet));
    CREATE TABLE IF NOT EXISTS moves(day TEXT,wallet TEXT,seq INTEGER,direction INTEGER,at INTEGER,
      PRIMARY KEY(day,wallet,seq));`);
  function clock() {
    const time=now(), day=new Date(time).toISOString().slice(0,10);
    const opens=Date.parse(day+'T00:00:00Z');
    return {time,day,opens,closes:opens+86_400_000};
  }
  function eligible(wallet, round) {
    return !!db.prepare('SELECT 1 FROM buys WHERE wallet=? AND cents>=500 AND finalized>=? AND finalized<=? AND finalized<?')
      .get(wallet,round.opens,round.time,round.closes);
  }
  function runFor(day,wallet) {
    return db.prepare('SELECT * FROM runs WHERE day=? AND wallet=?').get(day,wallet);
  }
  function replay(run) {
    const maze=createMaze(run.day);
    const moves=db.prepare('SELECT seq,direction,at FROM moves WHERE day=? AND wallet=? ORDER BY seq').all(run.day,run.wallet);
    for (const move of moves) step(maze,move.direction,move.at);
    return {maze,moves};
  }
  function table(day,time) {
    const rows=db.prepare('SELECT * FROM runs WHERE day=? AND started+?<=?').all(day,roundLengthMs,time);
    return rows.map(run=>{
      const {maze}=replay(run);
      return {wallet:run.wallet,score:maze.points,scoreAt:maze.scoreAt,actions:maze.actions};
    }).sort((a,b)=>b.score-a.score || (a.scoreAt??Infinity)-(b.scoreAt??Infinity) || a.actions-b.actions);
  }
  function standings(day,time) {
    const rows=table(day,time);
    const leaders=rows.filter(r=>r.score>0 && r.score===rows[0].score && r.scoreAt===rows[0].scoreAt && r.actions===rows[0].actions);
    return {rows,leaders};
  }
  return {
    close:()=>db.close(),
    // Fixture writer is exclusive to this loopback review harness.
    buy(wallet,cents) {
      if (![499,500].includes(cents)) throw Error('Choose a review purchase of $4.99 or $5.00.');
      db.prepare('INSERT INTO buys VALUES(?,?,?)').run(wallet,cents,now());
    },
    status(wallet) {
      const round=clock(), run=runFor(round.day,wallet);
      const yesterday=new Date(round.opens-1).toISOString().slice(0,10);
      const previous=standings(yesterday,round.time);
      return {day:round.day,now:round.time,closes:round.closes,eligible:eligible(wallet,round),
        run:run?{started:run.started,moves:replay(run).moves}:null,
        board:table(round.day,round.time),previous:{day:yesterday,leaders:previous.leaders}};
    },
    start(wallet) {
      const round=clock();
      if (!runFor(round.day,wallet)) {
        if (!eligible(wallet,round)) throw Error('A qualifying $5 TREE buy is required.');
        if (round.time+roundLengthMs>round.closes) throw Error('This round is closing. Try the next round.');
        db.prepare('INSERT INTO runs VALUES(?,?,?) ON CONFLICT DO NOTHING').run(round.day,wallet,round.time);
      }
      return this.status(wallet);
    },
    move(wallet,day,seq,direction) {
      if (!Number.isSafeInteger(seq)||seq<1||seq>360||!Number.isInteger(direction)||direction<0||direction>4) throw Error('Invalid move.');
      const run=runFor(day,wallet);
      if (!run) throw Error('Start the round first.');
      const old=db.prepare('SELECT * FROM moves WHERE day=? AND wallet=? AND seq=?').get(day,wallet,seq);
      if (old) {
        if (old.direction!==direction) throw Error('Move already recorded.');
        return {at:old.at};
      }
      const {maze,moves}=replay(run), at=now()-run.started;
      if (seq!==moves.length+1 || !step(maze,direction,at)) throw Error('Move could not be recorded.');
      db.prepare('INSERT INTO moves VALUES(?,?,?,?,?)').run(day,wallet,seq,direction,at);
      return {at};
    }
  };
}
