import { createMessage } from './protocol.js';
// Visible-page recovery only; no room creation, no economy mutations, no background fetch loops.
export const createConnectionRecovery = ({state,session,render,now=()=>Date.now(),doc=document,win=window}) => {
 const live=()=>state.opponent?.type==='network'&&['setup','rps','player','computer'].includes(state.phase)&&!state.restoredDraft;
 const r=state.connectionRecovery={startedAt:0,attempts:0,manual:false,busy:false,lastPeerAt:now(),lastActionAt:0};
 let nextAt=0,stopped=false,probing=false;
 const probe=()=>{
  if(session.bridge?.dataChannel?.readyState!=='open')return false;
  try{return session.bridge.send(createMessage('PING',{matchId:state.matchStats?.matchId||'',phase:state.phase,probe:true}));}catch{return false;}
 };
 const start=()=>{
  if(!live()||doc.hidden||stopped)return;
  if(!probing){probing=true;r.startedAt=now();r.attempts=0;r.manual=false;nextAt=now()+3000;probe();}
 };
 const peer=()=>{
  if(!live())return;
  r.lastPeerAt=now();
  if(session.bridge?.dataChannel?.readyState==='open'){
   session.ready=true;session.bridge.connected=true;
   const changed=!state.network.connected||r.manual||probing;
   state.network.connected=true;
   if(['error','waiting','offline'].includes(state.network.status)){
    state.network.status='ready';state.network.text='Соединение восстановлено.';
   }
   session.bridge.finishTransportRecovery?.();
   probing=false;r.startedAt=0;r.attempts=0;r.manual=false;
   if(changed)render();
  }
 };
 const attempt=async manual=>{
  if(r.busy||!live()||doc.hidden||session.recovering)return;
  if(manual&&now()-r.lastActionAt<10000)return;
  r.busy=true;r.lastActionAt=now();r.attempts++;
  try{await session.bridge?.recoverTransport?.({restart:session.bridge?.role==='guest'});probe();}
  catch(e){r.lastError=String(e?.message||'recovery_failed').slice(0,80);}
  finally{r.busy=false;if(live())render();}
 };
 const tick=()=>{
  if(stopped||doc.hidden)return;
  if(!live()){
   const changed=r.manual;probing=false;r.manual=false;session.bridge?.finishTransportRecovery?.();if(changed)render();return;
  }
  if(!probing&&(!state.network.connected||now()-r.lastPeerAt>22000))start();
  if(!probing)return;
  if(now()>=nextAt&&r.attempts<3){nextAt=now()+(r.attempts===0?9000:15000);void attempt(false);}
  if(!r.manual&&now()-r.startedAt>=25000&&r.attempts>=2){r.manual=true;render();}
 };
 const foreground=()=>{if(doc.hidden){probing=false;r.startedAt=0;r.attempts=0;r.manual=false;return;}start();tick();};
 const timer=setInterval(tick,2000);
 doc.addEventListener('visibilitychange',foreground);win.addEventListener('pageshow',foreground);win.addEventListener('online',foreground);
 return {start,peer,tick,manual:()=>{start();return attempt(true);},
 destroy(){stopped=true;clearInterval(timer);doc.removeEventListener('visibilitychange',foreground);win.removeEventListener('pageshow',foreground);win.removeEventListener('online',foreground);}};
};
