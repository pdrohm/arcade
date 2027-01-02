'use strict';
const W=require('./world');
const TAU=Math.PI*2;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// Corrida e batalha usam o mesmo motor; a arena é pequena, então lá tudo anda a 3/4 da velocidade.
const ROAD_TOP_SPEED=34;
const OFFROAD_TOP_SPEED=15;
const BOOST_TOP_SPEED=46;
const OFFROAD_BOOST_TOP_SPEED=31;
const BATTLE_SCALE=.75;
const ROAD_ACCELERATION=22;
const OFFROAD_ACCELERATION=13;
const OFFROAD_OVERSPEED_DECELERATION=34;
const BOOST_ACCELERATION=42;
const SAFETY_BRAKE_DECELERATION=32;
const HIT_DECELERATION=12;
const GRAVITY=24;
const HOP_VELOCITY=7.5;
const HOP_COOLDOWN=.45;
const MAX_LAUNCH=11.5;
// Derrapagem: três níveis de faísca; soltar B em cada um dá um turbo maior.
const DRIFT_LEVELS=[[2.3,2],[1.4,1.3],[.65,.75]];
const WALL=W.ROAD_WIDTH/2+3.8;
// Faísca arranca mais, Cometa corre mais, Tijolinho empurra mais.
const KARTS=[{accel:1.12,top:.985,weight:.9},{accel:.94,top:1.02,weight:1},{accel:1,top:1,weight:1.4}];
const BOMB_THROW_SPEED=22;
// Largada turbo: apertar A bem perto do JÁ! (em segundos: antes, depois).
const LAUNCH_EARLY=.45;
const LAUNCH_LATE=.3;
const MAX_KARTS=8;
const SPRING_VELOCITY=12.5;
// Cada moeda soma um pouco à velocidade máxima; batida derruba três.
const MAX_COINS=10;
const COIN_SPEED=.006;
// Terceiro parâmetro: o mapa. Sem ele valem os mapas de sempre.
function createMatch(roster,mode='race',mapId){
 mode=mode==='battle'?'battle':'race';let map=W.map(mapId||mode);if(map.mode!==mode)map=W.map(mode);
 return {mode,map:map.id,time:0,finished:false,results:[],firstFinish:null,nextId:1,pickups:map.pickups.map((p,i)=>({...p,id:i,cooldown:0})),coinWait:map.coins.map(()=>0),projectiles:[],effects:[],karts:roster.slice(0,MAX_KARTS).map((p,i)=>({pid:p.pid,name:p.name,...(p.bot?{bot:true}:{}),pace:1,launch:null,color:p.color,driver:p.driver||0,kart:p.kart||0,...map.spawns[i],speed:0,steer:0,vx:0,vz:0,vy:0,climb:0,air:0,jump:false,trick:0,tricked:false,draft:0,lap:0,position:i+1,finished:false,finishTime:null,hp:100,kills:0,deaths:0,item:null,boost:0,boostCooldown:0,driftCharge:0,respawn:0,shield:1.5,slip:0,stun:0,clockSlow:0,checkpoint:0,progress:0,travel:0,lastGround:map.spawns[i].y,lastItem:false,lastBoost:false,lastDrift:false,wasDrifting:false,driftDir:0,hopCooldown:0,padCooldown:0,hitCooldown:0,coins:0,ramCooldown:0,lastAttacker:null,lastHit:-100,bump:-100}))};
}
const mapOf=s=>W.map(s.map||s.mode);
function effect(s,type,x,z,y=0){s.effects.push({id:s.nextId++,type,x,z,y,life:.6});}
function spawn(s,k){const i=s.karts.indexOf(k),p=s.mode==='race'?mapOf(s).point(k.checkpoint/12+.012,(i%2?1:-1)*2):mapOf(s).spawns[i];Object.assign(k,p,{speed:0,steer:0,vx:0,vz:0,vy:0,climb:0,air:0,jump:false,trick:0,tricked:false,draft:0,respawn:0,hp:100,shield:2,slip:0,stun:0,clockSlow:0,lastGround:p.y,driftCharge:0,lastDrift:false,wasDrifting:false,driftDir:0,hopCooldown:0});}
function damage(s,target,amount,owner){if(target.finished||target.respawn>0||target.shield>0)return;target.lastAttacker=owner||null;target.lastHit=s.time;target.stun=s.mode==='battle'?.3:.7;effect(s,'hit',target.x,target.z,target.y);if(s.mode!=='battle'){target.coins=Math.max(0,target.coins-3);target.speed*=.4;return;}target.speed*=.72;target.hp=Math.max(0,target.hp-amount);if(target.hp===0){target.deaths++;target.respawn=3;target.speed=0;target.item=null;const killer=s.karts.find(k=>k.pid===owner);if(killer&&killer!==target)killer.kills++;effect(s,'explosion',target.x,target.z,target.y);}}
function useItem(s,k){
 if(!k.item||k.respawn>0||k.finished)return;const type=k.item;k.item=null;
 if(type==='shield'){k.shield=5;return;}if(type==='boost'){k.boost=Math.max(k.boost,2);return;}
 if(type==='clock'){for(const rival of s.karts){if(rival===k||rival.respawn>0||rival.finished||rival.shield>0)continue;rival.clockSlow=Math.max(rival.clockSlow,2.5);rival.speed*=.68;rival.vx*=.68;rival.vz*=.68;effect(s,'hit',rival.x,rival.z,rival.y);}return;}
 const behind=['mine','oil','banana','nitro'].includes(type),dir=behind?-1:1;
 const speed=behind?0:(type==='rapid'?75:type==='bomb'?BOMB_THROW_SPEED:58)*(s.mode==='battle'?BATTLE_SCALE:1);
 let vx=Math.sin(k.heading)*speed,vz=Math.cos(k.heading)*speed;
 // Thrown bombs retain the kart's velocity, then receive a forward throw impulse.
 if(type==='bomb'){vx+=k.vx;vz+=k.vz;}
 const x=k.x+Math.sin(k.heading)*3*dir,z=k.z+Math.cos(k.heading)*3*dir;
 // Traps are placed on the road even when the kart releases them during a hop.
 const y=behind?W.ground(x,z,mapOf(s).id,k.y)+.7:k.y+.7;
 const p={id:s.nextId++,type,owner:k.pid,x,z,y,vx,vz,vy:type==='bomb'?8:0,life:behind?(s.mode==='battle'?12:25):type==='bomb'?1.4:3,age:0};
 s.projectiles.push(p);if(type==='rapid'){for(const offset of [-.13,.13])s.projectiles.push({...p,id:s.nextId++,vx:Math.sin(k.heading+offset)*speed,vz:Math.cos(k.heading+offset)*speed});}
}
function explode(s,p){effect(s,'explosion',p.x,p.z,p.y);for(const k of s.karts)if(distance(k,p)<8&&Math.abs(k.y-p.y)<6)damage(s,k,45,p.owner);}
// O foguete acompanha a pista e vira na direção do rival mais perto à frente dele.
function guide(s,p,dt){
 const speed=Math.hypot(p.vx,p.vz),heading=Math.atan2(p.vx,p.vz);let goal=null,best=s.mode==='battle'?26:34;
 for(const k of s.karts){if(k.pid===p.owner||k.respawn>0||k.finished||k.shield>0)continue;const d=distance(k,p),off=Math.abs(wrap(Math.atan2(k.x-p.x,k.z-p.z)-heading));if(d<best&&off<.6){best=d;goal=k;}}
 if(!goal&&s.mode==='race'){const m=mapOf(s),n=m.nearest(p.x,p.z);if(Math.abs(wrap(n.heading-heading))<1.5)goal=m.point(n.progress+16/m.length,clamp(n.side,-5,5)*.8);}
 if(!goal)return;const turn=clamp(wrap(Math.atan2(goal.x-p.x,goal.z-p.z)-heading),-(s.mode==='battle'?1.6:4)*dt,(s.mode==='battle'?1.6:4)*dt);
 p.vx=Math.sin(heading+turn)*speed;p.vz=Math.cos(heading+turn)*speed;
}
function projectiles(s,dt){for(const p of s.projectiles){p.life-=dt;p.age+=dt;if(p.type==='rocket')guide(s,p,dt);p.x+=p.vx*dt;p.z+=p.vz*dt;if(p.type==='bomb'){p.vy-=20*dt;p.y+=p.vy*dt;const ground=W.ground(p.x,p.z,mapOf(s).id,p.y);if(p.y<ground+.3){p.y=ground+.3;p.vy=Math.abs(p.vy)*.45;}if(p.life<=0){explode(s,p);continue;}}else if(!['mine','oil','banana','nitro'].includes(p.type))p.y=W.ground(p.x,p.z,mapOf(s).id,p.y)+.7;
 if(p.life<=0)continue;for(const k of s.karts){const groundTrap=['oil','mine','banana','nitro'].includes(p.type),hitHeight=groundTrap?.75:2.7;if(k.respawn>0||k.finished||(k.pid===p.owner&&p.age<.65)||distance(k,p)>2.5||Math.abs(k.y+.7-p.y)>hitHeight)continue;if(p.type==='bomb'||p.type==='nitro'){explode(s,p);}else if(p.type==='oil'||p.type==='banana'){if(k.shield<=0){k.slip=p.type==='banana'?2.4:1.8;if(p.type==='banana'){k.speed*=.75;k.vx*=.75;k.vz*=.75;}}effect(s,'hit',k.x,k.z,k.y);}else damage(s,k,p.type==='rapid'?16:p.type==='mine'?40:35,p.owner);p.life=0;break;}
 if(mapOf(s).barriers.some(b=>Math.abs(p.x-b.x)<b.width/2&&Math.abs(p.z-b.z)<b.depth/2&&p.y<(b.y||0)+b.height))p.life=0;
 }s.projectiles=s.projectiles.filter(p=>p.life>0);}
// Quem lidera recebe mais defesa; quem está no fim recebe mais ataque e turbo.
function itemsFor(s,k){
 if(s.mode==='battle')return ['rocket','rapid','mine','nitro','bomb','banana','clock','shield','boost'];
 if(s.karts.length>1&&k.position===1)return ['oil','banana','shield','nitro','bomb','boost'];
 if(s.karts.length>2&&k.position===s.karts.length)return ['rocket','boost','clock','bomb','boost','rocket','shield'];
 return ['rocket','bomb','oil','banana','nitro','clock','shield','boost'];
}
const inShortcut=(m,k)=>m.shortcuts.some(p=>Math.abs(k.x-p.x)<p.width/2&&Math.abs(k.z-p.z)<p.depth/2);
// Quem já chegou continua dando a volta sozinho, em ritmo de passeio.
function cruise(s,k){const m=mapOf(s),n=m.nearest(k.x,k.z),to=m.point(n.progress+14/m.length,clamp(n.side,-5,5));return {active:true,throttle:k.speed<22,steer:clamp(wrap(Math.atan2(to.x-k.x,to.z-k.z)-k.heading)*2.4,-1,1)};}
// Vácuo: um segundo colado atrás de alguém vira um empurrão.
function slipstream(s,k,dt){
 const ahead=k.speed>22&&k.boost<=0&&s.karts.some(r=>{if(r===k||r.respawn>0||r.speed<15)return false;const dx=r.x-k.x,dz=r.z-k.z,f=dx*Math.sin(k.heading)+dz*Math.cos(k.heading),side=dx*Math.cos(k.heading)-dz*Math.sin(k.heading);return f>3&&f<20&&Math.abs(side)<2.4;});
 k.draft=ahead?k.draft+dt/1.1:Math.max(0,k.draft-dt*1.6);
 if(k.draft>=1){k.draft=0;k.boost=Math.max(k.boost,.9);effect(s,'boost',k.x,k.z,k.y);}
}
function hop(k){k.vy=k.climb>5?Math.min(MAX_LAUNCH,k.climb+2.5):HOP_VELOCITY;k.jump=true;k.hopCooldown=HOP_COOLDOWN;if(k.climb>5)startTrick(k);}
function startTrick(k){k.trick=.6;k.tricked=true;}
function drift(s,k,input,active,steer,grounded,dt){
 // B sempre começa com um pulinho. Segurar virando transforma o pulo em derrapagem; no ar, B é manobra.
 const pressed=active&&!!input.drift&&!k.lastDrift;
 if(pressed){if(grounded&&k.speed>3&&k.hopCooldown<=0)hop(k);else if(!grounded&&k.air>.12&&k.vy>-9&&!k.tricked&&!k.wasDrifting&&k.climb>5)startTrick(k);}
 const can=active&&!!input.drift&&k.speed>9&&(k.y-k.lastGround<.8||k.wasDrifting);
 const drifting=k.wasDrifting?can:can&&Math.abs(steer)>.15;
 if(drifting&&!k.wasDrifting)k.driftDir=steer<0?-1:1;
 if(drifting)k.driftCharge=Math.min(2.5,k.driftCharge+dt*(1+.3*steer*k.driftDir));
 else if(k.wasDrifting){
  if(active&&!input.drift)for(const [charge,boost] of DRIFT_LEVELS)if(k.driftCharge>=charge){k.boost=Math.max(k.boost,boost);effect(s,'boost',k.x,k.z,k.y);break;}
  k.driftCharge=0;
 }
 k.wasDrifting=drifting;if(!drifting)k.driftDir=0;k.lastDrift=!!input.drift;
 return drifting;
}
function engine(s,k,active,throttle,steer,offroad,drifting,dt){
 const kart=KARTS[k.kart]||KARTS[0],scale=(s.mode==='battle'?BATTLE_SCALE:1)*(k.pace||1)*kart.top*(1+k.coins*COIN_SPEED)*(k.clockSlow>0?.65:1);
 let top=(k.boost>0?(offroad?OFFROAD_BOOST_TOP_SPEED:BOOST_TOP_SPEED):offroad?OFFROAD_TOP_SPEED:ROAD_TOP_SPEED)*scale;
 // Virar muito sem derrapar custa um pouco de velocidade: a derrapagem é o jeito rápido de fazer a curva.
 if(!drifting&&k.boost<=0)top*=1-.07*Math.abs(steer);
 if(active&&k.stun<=0&&(throttle||k.boost>0)){
  if(k.speed<top){const acceleration=(k.boost>0?BOOST_ACCELERATION:offroad?OFFROAD_ACCELERATION:ROAD_ACCELERATION)*kart.accel,remaining=top-k.speed;k.speed+=Math.min(remaining,acceleration*(.3+.7*remaining/top)*dt);}
  else k.speed=Math.max(top,k.speed-(offroad?OFFROAD_OVERSPEED_DECELERATION:6+k.speed*.08)*dt);
 }else k.speed=Math.max(0,k.speed-(k.stun>0?HIT_DECELERATION:!active?SAFETY_BRAKE_DECELERATION:offroad?9+k.speed*.12:2.6+k.speed*.03)*dt);
}
// O kart gruda no chão e guarda a velocidade de subida; no fim da rampa (ou da lombada) é ela que o joga para o alto.
function vertical(s,k,dt){
 const surface=W.ground(k.x,k.z,mapOf(s).id,k.y+.5),grounded=k.air===0&&k.vy<=0;
 if(grounded){
  const drop=k.y-surface,free=(k.climb-GRAVITY*dt)*dt;
  if(k.speed>10&&drop>.45||k.climb>4.5&&-drop<free-.02){k.vy=clamp(k.climb,drop>.45?3:0,MAX_LAUNCH);k.jump=true;}
  else{k.climb+=(clamp(-drop/dt,-12,14)-k.climb)*(1-Math.exp(-25*dt));k.y=surface;k.vy=0;}
 }
 if(k.vy!==0||k.y>surface+.001){
  k.vy-=GRAVITY*dt;k.y+=k.vy*dt;
  if(k.y<=surface&&k.vy<=0){
   const fall=-k.vy;k.y=surface;k.vy=0;k.climb=0;
   if(k.tricked){k.boost=Math.max(k.boost,.85);effect(s,'boost',k.x,k.z,k.y);}else if(fall>6)effect(s,'land',k.x,k.z,k.y);
   k.tricked=false;k.jump=false;
  }
 }
 k.air=k.y>surface+.05?k.air+dt:0;k.lastGround=surface;
}
function move(s,k,input,dt){
 for(const key of ['hitCooldown','boost','boostCooldown','shield','slip','stun','clockSlow','hopCooldown','padCooldown','ramCooldown','trick'])k[key]=Math.max(0,k[key]-dt);
 if(k.respawn>0){k.respawn-=dt;if(k.respawn<=0)spawn(s,k);k.lastItem=!!input.item;k.lastBoost=!!input.boost;k.lastDrift=!!input.drift;return;}
 if(k.finished)input=cruise(s,k);
 const active=input.active===true,throttle=active&&input.throttle===true,wanted=active&&Number.isFinite(input.steer)?clamp(input.steer,-1,1):0;
 // O volante leva alguns quadros para chegar: tira o tremido do sensor sem parecer atrasado.
 k.steer+=(wanted-k.steer)*(1-Math.exp(-18*dt));if(Math.abs(k.steer)<.001)k.steer=0;const steer=k.steer;
 if(!k.finished){if(active&&input.item&&!k.lastItem)useItem(s,k);if(active&&input.boost&&!k.lastBoost&&k.boostCooldown<=0){k.boost=Math.max(k.boost,1.25);k.boostCooldown=9;effect(s,'boost',k.x,k.z,k.y);}}
 k.lastItem=!!input.item;k.lastBoost=!!input.boost;
 const race=s.mode==='race',map=mapOf(s),before=race?map.nearest(k.x,k.z):null,grounded=k.y<=k.lastGround+.12&&k.vy<=0;
 const offroad=race&&grounded&&before.distance>W.ROAD_WIDTH/2&&!inShortcut(map,k);
 const drifting=drift(s,k,input,active,wanted,grounded,dt);
 // Largada turbo: vale a primeira acelerada, nem cedo demais nem tarde. Segurar desde o começo não dá nada.
 if(k.launch===null&&s.time>LAUNCH_LATE)k.launch=0;
 if(k.launch===null&&throttle){k.launch=Number.isFinite(input.pressed)&&input.pressed>=-LAUNCH_EARLY?1:0;if(k.launch){k.boost=Math.max(k.boost,1.1);k.speed=Math.max(k.speed,9);effect(s,'launch',k.x,k.z,k.y);}}
 if(race)slipstream(s,k,dt);
 engine(s,k,active,throttle,steer,offroad,drifting,dt);
 // Derrapando o kart sempre vira para dentro; o volante só fecha ou abre o arco.
 const ratio=clamp(k.speed/ROAD_TOP_SPEED,0,1),low=.5+.5*clamp(k.speed/6,0,1);
 const turn=drifting?k.driftDir*(1.2+.8*steer*k.driftDir):steer*(2.9-1.55*ratio)*(grounded?1:.55);
 k.heading=(k.heading+turn*low*dt+(k.slip>0?1.8*dt:0))%TAU;
 // A aderência solta um pouco na velocidade: a direção antiga some aos poucos em vez de estalar para o bico.
 const grip=k.slip>0?1.5:drifting?3.6:grounded?12-5*ratio:2.5,blend=1-Math.exp(-grip*dt);
 k.vx+=(Math.sin(k.heading)*k.speed-k.vx)*blend;k.vz+=(Math.cos(k.heading)*k.speed-k.vz)*blend;
 k.x+=k.vx*dt;k.z+=k.vz*dt;
 vertical(s,k,dt);
 if(race){
  // Muro macio logo antes da cerca: o kart raspa e segue em frente; de cara, perde velocidade.
  const current=map.nearest(k.x,k.z);
  if(current.distance>WALL&&current.distance<25&&!inShortcut(map,k)&&k.y<=current.y+2.5){
   const nx=(k.x-current.x)/current.distance,nz=(k.z-current.z)/current.distance,out=k.vx*nx+k.vz*nz;
   k.x=current.x+nx*WALL;k.z=current.z+nz*WALL;
   if(out>0){k.vx-=nx*out*1.3;k.vz-=nz*out*1.3;k.speed*=1-.6*clamp(out/Math.max(k.speed,8),0,1);if(out>4)k.bump=s.time;
    const along=Math.abs(wrap(current.heading-k.heading))<Math.PI/2?current.heading:current.heading+Math.PI;k.heading+=wrap(along-k.heading)*(1-Math.exp(-5*dt));}
  }
  if(current.distance>27||k.y< -10){k.respawn=1;return;}
  const checkpoint=Math.floor(current.progress*12);if(current.distance<16&&checkpoint===(k.checkpoint+1)%12){k.checkpoint=checkpoint;if(!k.finished)k.travel++;if(checkpoint===0&&!k.finished){k.lap++;if(k.lap>=3){k.lap=3;k.finished=true;k.finishTime=s.time;if(s.firstFinish===null){s.firstFinish=s.time;s.firstIsBot=!!k.bot;}effect(s,'finish',k.x,k.z,k.y);}}}k.progress=current.progress;
 }else{
  if(Math.abs(k.x)>65||Math.abs(k.z)>65||k.y< -10){damage(s,k,100,k.lastAttacker&&s.time-k.lastHit<5?k.lastAttacker:null);if(k.respawn<=0)spawn(s,k);return;}
  for(const h of mapOf(s).hazards)if(distance(k,h)<h.radius&&k.y<1){damage(s,k,100,k.lastAttacker&&s.time-k.lastHit<5?k.lastAttacker:null);break;}
 }
 for(const b of mapOf(s).barriers){if(k.y>(b.y||0)+b.height)continue;const dx=k.x-b.x,dz=k.z-b.z,px=b.width/2+1.1-Math.abs(dx),pz=b.depth/2+1.1-Math.abs(dz);if(px>0&&pz>0){if(px<pz){k.x+=(dx>=0?1:-1)*px;k.vx*=-.4;}else{k.z+=(dz>=0?1:-1)*pz;k.vz*=-.4;}if(k.speed>8)k.bump=s.time;k.speed*=.65;}}
 const wall=W.rampWall(mapOf(s),k.x,k.z,k.y,1.1);if(wall){k.x+=wall.x*wall.push;k.z+=wall.z*wall.push;const into=k.vx*wall.x+k.vz*wall.z;if(into<0){k.vx-=wall.x*into*1.4;k.vz-=wall.z*into*1.4;if(into<-8){k.bump=s.time;k.speed*=.65;}}}
 for(const b of mapOf(s).boosts)if(k.padCooldown<=0&&distance(k,b)<3.2&&Math.abs(k.y-b.y)<2){k.boost=Math.max(k.boost,1.1);k.padCooldown=2;effect(s,'boost',k.x,k.z,k.y);}
 for(const p of s.pickups)if(!k.item&&!k.finished&&p.cooldown<=0&&distance(k,p)<2.8&&Math.abs(k.y-p.y)<2){const items=itemsFor(s,k);k.item=items[Math.floor((s.time*17+p.id*7+s.karts.indexOf(k)*3))%items.length];p.cooldown=s.mode==='race'?2.5:5;effect(s,'pickup',p.x,p.z,p.y);break;}
}
// Molas, moedas e os obstáculos que se mexem. Molas e gêiseres jogam para cima; o resto derruba.
function bounce(s,k){k.vy=SPRING_VELOCITY;k.climb=SPRING_VELOCITY;k.jump=true;k.hitCooldown=.5;effect(s,'spring',k.x,k.z,k.y);}
function scenery(s,dt){
 const map=mapOf(s),actors=map.actors.map(a=>W.actorAt(map,a,s.time));
 for(let i=0;i<s.coinWait.length;i++)if(s.coinWait[i]>0)s.coinWait[i]-=dt;
 for(const k of s.karts){
  if(k.respawn>0||k.finished)continue;
  map.coins.forEach((c,i)=>{if(s.coinWait[i]<=0&&distance(k,c)<2.3&&Math.abs(k.y-c.y)<2.2){s.coinWait[i]=8;k.coins=Math.min(MAX_COINS,k.coins+1);effect(s,'coin',c.x,c.z,c.y);}});
  if(k.hitCooldown>0)continue;
  if(map.springs.some(p=>distance(k,p)<2.9&&k.y-p.y<1&&k.y>p.y-2)){bounce(s,k);continue;}
  for(let i=0;i<actors.length;i++){
   const a=map.actors[i],q=actors[i],d=distance(k,q);
   if(!q.on||d>a.r+1.1||k.y>q.y+a.h||k.y<q.y-2.5)continue;
   if(a.move==='burst'){if(k.y-q.y<3)bounce(s,k);break;}
   if(k.shield>0||k.stun>0)break;
   const nx=d>.01?(k.x-q.x)/d:1,nz=d>.01?(k.z-q.z)/d:0;
   damage(s,k,35,null);if(k.respawn>0)break;k.vx=k.vx*.5+nx*9;k.vz=k.vz*.5+nz*9;k.hitCooldown=1.4;break;
  }
 }
}
function collisions(s){
 for(let i=0;i<s.karts.length;i++)for(let j=i+1;j<s.karts.length;j++){
  const a=s.karts[i],b=s.karts[j];
  if(a.respawn>0||b.respawn>0||a.finished||b.finished||Math.abs(a.y-b.y)>2)continue;
  const d=distance(a,b);if(d>=2.7)continue;
  const nx=d>.001?(b.x-a.x)/d:1,nz=d>.001?(b.z-a.z)/d:0,overlap=2.7-d,wa=(KARTS[a.kart]||KARTS[0]).weight,wb=(KARTS[b.kart]||KARTS[0]).weight,ma=wb/(wa+wb)*2,mb=2-ma;
  a.x-=nx*overlap*ma/2;a.z-=nz*overlap*ma/2;b.x+=nx*overlap*mb/2;b.z+=nz*overlap*mb/2;
  const closing=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;if(closing<=0)continue;
  const aForward=a.vx*nx+a.vz*nz,bForward=-b.vx*nx-b.vz*nz;
  const impulse=closing*.7+1.5,retention=clamp(1-closing*.012,.65,.97);
  a.vx-=nx*impulse*ma;a.vz-=nz*impulse*ma;b.vx+=nx*impulse*mb;b.vz+=nz*impulse*mb;
  // A collision removes some engine momentum but leaves enough speed for an immediate recovery.
  a.speed*=retention;b.speed*=retention;
  if(closing>6)a.bump=b.bump=s.time;
  if(s.mode==='battle'&&closing>9&&a.ramCooldown<=0&&b.ramCooldown<=0){const attacker=aForward>bForward?a:b,victim=attacker===a?b:a;damage(s,victim,Math.min(40,closing*1.4),attacker.pid);a.ramCooldown=b.ramCooldown=.75;}
 }
}
function raceProgress(k){const local=((k.progress-k.checkpoint/12+1.5)%1)-.5;return k.travel+clamp(local*12,-1,1);}
function standings(s){const sorted=[...s.karts].sort(s.mode==='battle'?(a,b)=>b.kills-a.kills||a.deaths-b.deaths||b.hp-a.hp:(a,b)=>Number(b.finished)-Number(a.finished)||(a.finished&&b.finished?a.finishTime-b.finishTime:0)||raceProgress(b)-raceProgress(a));sorted.forEach((k,i)=>k.position=i+1);return sorted;}
// A corrida acaba quando todas as pessoas chegaram; as CPUs que faltam entram na ordem em que estavam.
function racersDone(s){const people=s.karts.filter(k=>!k.bot);return(people.length?people:s.karts).every(k=>k.finished);}
function step(s,inputs,dt){if(s.finished)return;dt=Number.isFinite(dt)?clamp(dt,0,.05):0;if(!dt)return;s.time+=dt;for(const p of s.pickups)p.cooldown=Math.max(0,p.cooldown-dt);for(const e of s.effects)e.life-=dt;s.effects=s.effects.filter(e=>e.life>0);for(const k of s.karts)move(s,k,inputs instanceof Map?inputs.get(k.pid)||{}:inputs?.[k.pid]||{},dt);scenery(s,dt);collisions(s);projectiles(s,dt);const sorted=standings(s);if(s.mode==='battle'?s.time>=120:s.time>=300||racersDone(s)||(s.firstFinish!==null&&s.time-s.firstFinish>=(s.firstIsBot?40:20))){s.finished=true;s.results=sorted.map(k=>({pid:k.pid,name:k.name,color:k.color,...(k.bot?{bot:true}:{}),position:k.position,finishTime:k.finishTime,finished:k.finished,lap:k.lap,kills:k.kills,deaths:k.deaths}));}}
// Snapshots go out twenty times a second to every screen: two decimals keep the wire small.
const r2=v=>typeof v==='number'?Math.round(v*100)/100:v;
const rounded=o=>{const out={};for(const key in o)out[key]=r2(o[key]);return out;};
function publicState(s){return {mode:s.mode,map:s.map,time:r2(s.time),finished:s.finished,results:s.results.map(r=>({...r})),karts:s.karts.map(k=>{const {lastItem,lastBoost,lastDrift,lastAttacker,lastHit,bump,wasDrifting,lastGround,climb,jump,tricked,hopCooldown,ramCooldown,padCooldown,hitCooldown,pace,launch,...publicKart}=k;return rounded(publicKart);}),taken:s.coinWait.flatMap((w,i)=>w>0?[i]:[]),pickups:s.pickups.map(({id,x,y,z,cooldown})=>rounded({id,x,y,z,cooldown})),projectiles:s.projectiles.map(rounded),effects:s.effects.map(rounded)};}
module.exports={MAX_KARTS,KARTS,createMatch,step,publicState,useItem};
