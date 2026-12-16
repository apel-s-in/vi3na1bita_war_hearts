const earlyReasons = new Set(['surrender','user_exit','disconnect','timeout','abort','aborted','forfeit','forfeited']);
export const fleetDestroyed = board => {
  const ships=(Array.isArray(board)?board:[]).flat().filter(c=>c?.ship);
  return ships.length>0 && ships.every(c=>c.status==='hit');
};
export const canRevealFinalFleet = state => {
  if(state.phase!=='finished')return false;
  const ranked=state.ranked||{};
  if(earlyReasons.has(ranked.endReason)||['forfeited','aborted','refunded'].includes(ranked.serverStatus))return false;
  if(fleetDestroyed(state.myBoard)||fleetDestroyed(state.enemyBoard))return true;
  // Enemy ships are not known until reveal. Unique confirmed hits suffice for full destruction.
  const expected=(state.fleet||[]).reduce((n,s)=>n+Number(s.size||s.length||0),0);
  const hits=new Set((state.networkShots?.mine||[]).filter(s=>['hit','sunk'].includes(s.result)).map(s=>`${s.x}:${s.y}`));
  return expected>0 && hits.size>=expected;
};
