const test = require("node:test");
const assert = require("node:assert/strict");
require("../cricket-engine.js");
const E = globalThis.CriciqEngine;
function match(overs=10, inningsCount=2) {
  const created=E.createMatch({name:"Engine test",teams:["A","B"],players:[
    ["A1","A2","A3","A4"],["B1","B2","B3","B4"]
  ],oversLimit:overs,inningsCount});
  return E.setCrease(created,{striker:created.players[E.current(created).batting][0],nonStriker:created.players[E.current(created).batting][1],bowler:created.players[E.current(created).bowling][0]});
}
function ball(m, input={}) {
  return E.recordDelivery(m,{striker:m.striker,nonStriker:m.nonStriker,bowler:m.bowler,extrasType:"none",batterRuns:0,...input});
}
test("legal runs update batter, team and bowler figures",()=>{
  const m=ball(match(),{batterRuns:4});
  const i=E.current(m);
  assert.equal(i.total,4);assert.equal(i.legalBalls,1);
  assert.equal(i.batters[0].runs,4);assert.equal(i.batters[0].balls,1);
  assert.equal(i.batters[0].fours,1);assert.equal(i.bowlers[0].runsConceded,4);
});
test("wides add extras but do not consume a legal ball or batter ball",()=>{
  const m=ball(match(),{extrasType:"wide",completedRuns:2});
  const i=E.current(m);
  assert.equal(i.total,3);assert.equal(i.legalBalls,0);
  assert.equal(i.extras.wides,3);assert.equal(i.batters[0].balls,0);
  assert.equal(i.bowlers[0].runsConceded,3);assert.equal(i.bowlers[0].wides,3);
});
test("no-ball adds one extra, counts a batter ball, and includes bat runs",()=>{
  const m=ball(match(),{extrasType:"no-ball",batterRuns:4});
  const i=E.current(m);
  assert.equal(i.total,5);assert.equal(i.legalBalls,0);
  assert.equal(i.extras.noBalls,1);assert.equal(i.batters[0].runs,4);
  assert.equal(i.batters[0].balls,1);assert.equal(i.bowlers[0].runsConceded,5);
});
test("byes count in the total but are not charged to the bowler",()=>{
  const m=ball(match(),{extrasType:"bye",completedRuns:2});
  const i=E.current(m);
  assert.equal(i.total,2);assert.equal(i.extras.byes,2);
  assert.equal(i.bowlers[0].runsConceded,0);assert.equal(i.legalBalls,1);
});
test("caught dismissal is a wicket credited to the bowler",()=>{
  const m=ball(match(),{wicket:{type:"caught",playerOut:"A1"}});
  const i=E.current(m);
  assert.equal(i.wickets,1);assert.equal(i.bowlers[0].wickets,1);
  assert.equal(i.batters[0].out,true);assert.equal(i.fallOfWickets[0].score,0);
});
test("run out counts as a wicket but is not credited to the bowler",()=>{
  const m=ball(match(),{wicket:{type:"run-out",playerOut:"A1"}});
  const i=E.current(m);
  assert.equal(i.wickets,1);assert.equal(i.bowlers[0].wickets,0);
  assert.equal(i.batters[0].runOut,1);
});
test("illegal bowled dismissal on a no-ball is rejected",()=>{
  assert.throws(()=>ball(match(),{extrasType:"no-ball",wicket:{type:"bowled",playerOut:"A1"}}),/not valid from a no-ball/);
});
test("six legal balls complete an over and swap strike",()=>{
  let m=match(1);
  for(let n=0;n<6;n++)m=ball(m,{batterRuns:0});
  const i=E.current(m);
  assert.equal(i.legalBalls,6);assert.equal(i.completed,true);
  assert.equal(m.striker,"A2");assert.equal(m.nonStriker,"A1");
  assert.equal(i.previousOverBowler,"B1");
});
test("a bowler cannot bowl consecutive overs",()=>{
  let m=match(2);
  for(let n=0;n<6;n++)m=ball(m,{batterRuns:0});
  assert.throws(()=>E.setCrease(m,{bowler:"B1"}),/consecutive overs/);
  assert.equal(E.setCrease(m,{bowler:"B2"}).bowler,"B2");
});
test("an over limit caps a bowler to one fifth of the innings, rounded up",()=>{
  let m=match(5);
  for(let n=0;n<6;n++)m=ball(m,{batterRuns:0});
  m=E.setCrease(m,{bowler:"B2"});
  for(let n=0;n<6;n++)m=ball(m,{batterRuns:0});
  m=E.setCrease(m,{bowler:"B3"});
  for(let n=0;n<6;n++)m=ball(m,{batterRuns:0});
  assert.throws(()=>E.setCrease(m,{bowler:"B1"}),/maximum overs/);
});
test("a completed first innings can advance to a chase",()=>{
  let m=match(1);
  for(let n=0;n<6;n++)m=ball(m,{batterRuns:1});
  m=E.advanceInnings(m);
  assert.equal(m.currentInnings,1);assert.equal(E.current(m).batting,1);
  assert.equal(m.striker,null);assert.equal(m.nonStriker,null);assert.equal(m.bowler,null);
  m=E.setCrease(m,{striker:"B1",nonStriker:"B2",bowler:"A1"});
  assert.equal(m.striker,"B1");assert.equal(m.nonStriker,"B2");assert.equal(m.bowler,"A1");
});

test("toss winner choosing field sends the other team in to bat first",()=>{
  const m=E.createMatch({name:"Toss test",teams:["A","B"],players:[["A1","A2"],["B1","B2"]],oversLimit:5,inningsCount:2,tossWinner:1,tossDecision:"field"});
  assert.equal(E.current(m).batting,0);
  assert.equal(E.current(m).bowling,1);
  assert.equal(m.striker,null);
});
test("a dismissed batter cannot be selected again",()=>{
  let m=ball(match(),{wicket:{type:"bowled",playerOut:"A1"}});
  assert.throws(()=>E.setCrease(m,{striker:"A1"}),/unavailable/);
  m=E.setCrease(m,{striker:"A3"});
  assert.equal(m.striker,"A3");
});
