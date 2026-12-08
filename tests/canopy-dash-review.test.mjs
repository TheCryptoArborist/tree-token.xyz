import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createMaze, directions, step } from '../dapp/canopy-dash/rules.mjs';
import { openReviewStore } from '../scripts/canopy-dash-review/store.mjs';

const midnight=Date.parse('2026-12-08T00:00:00Z');
const day='2026-12-08';
function firstAcorn(){
  const maze=createMaze(day), seen=new Set([maze.pos]), queue=[[maze.pos,[]]];
  for(const [p,route] of queue){
    if(maze.nuts.has(p))return route;
    for(const [i,[x,y]] of directions.entries()){
      const next=p+x+11*y;
      if(!seen.has(next)&&maze.tiles[next]){seen.add(next);queue.push([next,[...route,i]]);}
    }
  }
  throw Error('No acorn reachable.');
}
test('threshold applies to each verified purchase, wallet and UTC window',()=>{
  let now=midnight-1;
  const store=openReviewStore(':memory:',()=>now);
  try{
    store.buy('A',500);now++;store.buy('A',499);store.buy('A',499);store.buy('B',500);
    assert.throws(()=>store.start('A'),/qualifying/);
    const start=store.start('B').run.started;
    now+=1000;store.buy('B',500);assert.equal(store.start('B').run.started,start);
    now=midnight+86_400_000-29999;store.buy('C',500);assert.throws(()=>store.start('C'),/closing/);
    now=midnight+86_400_000;assert.equal(store.status('B').eligible,false);
  }finally{store.close();}
});
test('server times moves, supports retries, persists score and withholds exact ties',()=>{
  const dir=mkdtempSync(join(tmpdir(),'dash-'));
  const db=join(dir,'review.sqlite');let now=midnight;
  let store=openReviewStore(db,()=>now);
  try{
    const route=firstAcorn(), maze=createMaze(day);
    for(const wallet of ['A','B','C']){
      store.buy(wallet,500);store.start(wallet);
    }
    for(const [i,direction] of route.entries()){
      now+=110;
      for(const wallet of ['A','B']){
        const receipt=store.move(wallet,day,i+1,direction);
        assert.deepEqual(store.move(wallet,day,i+1,direction),receipt);
        assert.throws(()=>store.move(wallet,day,i+1,4),/already recorded/);
        assert.throws(()=>store.move(wallet,day,i+2,4),/could not/);
      }
      assert(step(maze,direction,now-midnight));
    }
    now=midnight+30000;assert.throws(()=>store.move('A',day,route.length+1,4),/could not/);
    store.close();store=openReviewStore(db,()=>now);
    assert.equal(store.status('A').board[0].score,maze.points);
    assert.equal(store.status('A').board.length,3);
    assert.equal(store.start('A').run.started,midnight);
    now=midnight+86_400_000;
    assert.deepEqual(store.status('A').previous.leaders.map(r=>r.wallet).sort(),['A','B']);
  }finally{store.close();rmSync(dir,{recursive:true,force:true});}
});
test('day closes with a single positive scorer or no winner',()=>{
  let now=midnight;const store=openReviewStore(':memory:',()=>now);
  try{
    store.buy('A',500);store.start('A');
    firstAcorn().forEach((d,i)=>{now+=110;store.move('A',day,i+1,d);});
    now=midnight+86_400_000;
    assert.deepEqual(store.status('B').previous.leaders.map(row=>row.wallet),['A']);
    now+=86_400_000;
    assert.deepEqual(store.status('B').previous.leaders,[]);
  }finally{store.close();}
});
