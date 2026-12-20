import {W,H,FLOOR,DT,runnerState,runnerTick,validate} from './game.mjs';
export const colorways={space:['#231949','#534694','#b9a9ff','#614f91','#e4d6ff'],forest:['#bce6ab','#5cae7c','#2e7865','#255c4b','#fff3bb'],ocean:['#74d6eb','#3e88c6','#205593','#1c476d','#fff1ca'],candy:['#ffcedd','#ee8db8','#9f619d','#8860ab','#fff7da'],desert:['#fddca3','#df9d65','#ae6548','#804535','#fff2cb']};
export function sprite(ctx,hero,x,y,size=6){const p=hero.palette;hero.sprite.forEach((row,j)=>[...row].forEach((c,i)=>{if(c!=='.'){ctx.fillStyle=p[Number(c)];ctx.fillRect(Math.round(x+i*size),Math.round(y+j*size),size,size)}}));}
function gem(ctx,x,y,s=11){ctx.fillStyle='#533a83';ctx.beginPath();ctx.moveTo(x,y-s-2);ctx.lineTo(x+s+3,y);ctx.lineTo(x,y+s+3);ctx.lineTo(x-s-3,y);ctx.fill();ctx.fillStyle='#ffda65';ctx.beginPath();ctx.moveTo(x,y-s);ctx.lineTo(x+s,y);ctx.lineTo(x,y+s);ctx.lineTo(x-s,y);ctx.fill();ctx.fillStyle='#fff4b0';ctx.fillRect(x-3,y-5,4,4);}
function blob(c,x,y){c.fillStyle='#352650';c.beginPath();c.roundRect(x-20,y-31,40,31,[18,18,6,6]);c.fill();c.fillStyle='#ff8b91';c.beginPath();c.roundRect(x-16,y-28,32,27,[15,15,4,4]);c.fill();c.fillStyle='#352650';c.fillRect(x-8,y-18,5,5);c.fillRect(x+5,y-18,5,5);}
export function scenery(c,g,offset=0){
 const [sky,mountain,front,ground,light]=colorways[g.theme]; c.fillStyle=sky;c.fillRect(0,0,W,H);
 c.fillStyle=light;c.globalAlpha=.85;for(let i=0;i<30;i++){const x=(i*97+18-offset*.12)%W;if(x>=0)c.fillRect(x,(i*53)%165+14,i%3+2,i%3+2);}c.globalAlpha=1;
 c.fillStyle=light;c.beginPath();c.arc(490,83,48,0,7);c.fill();
 c.fillStyle=sky;c.globalAlpha=.20;c.beginPath();c.arc(505,68,43,0,7);c.fill();c.globalAlpha=1;
 for(let j=0;j<2;j++){c.fillStyle=j?front:mountain;c.beginPath();c.moveTo(0,FLOOR);for(let i=-2;i<10;i++){const x=i*110-(offset*(j?.27:.13))%110;c.lineTo(x,200-j*9-(i%3)*13);c.lineTo(x+55,252-j*8)}c.lineTo(W,FLOOR);c.fill();}
 c.fillStyle=ground;c.fillRect(0,FLOOR,W,H-FLOOR);c.fillStyle=light;c.globalAlpha=.45;c.fillRect(0,FLOOR,W,5);c.globalAlpha=1;
 for(let i=0;i<24;i++){const x=((i*83-offset)%W+W)%W;c.fillStyle=front;c.fillRect(x,FLOOR+19+(i*37)%54,19,5);}
}
export function poster(canvas,g){const c=canvas.getContext('2d');canvas.width=W;canvas.height=H;scenery(c,g);sprite(c,g,113,174,13);if(g.teammates[0])sprite(c,g.teammates[0],255,215,8);gem(c,365,240,18);gem(c,419,209,13);blob(c,516,FLOOR);c.fillStyle='#fff1cb';c.font='bold 18px system-ui';c.fillText('✦',100,103);}
export function mountGame(canvas,raw,{heroIndex=0,onStatus=()=>{},controls}={}){
 const g=validate(raw),hero=heroIndex?g.teammates[heroIndex-1]:g, c=canvas.getContext('2d'); canvas.width=W;canvas.height=H;
 let active=true,playing=false,raf,prev=0,acc=0,jump=false,s=runnerState(g),pos,found=new Set(),keys=new Set();
 const maze=g.maze, w=maze[0]?.length||1, size=Math.min(47,Math.floor(294/maze.length)),ox=(W-w*size)/2,oy=(H-maze.length*size)/2+8;
 const status=(type,msg)=>onStatus(type,msg);
 function restart(){s=runnerState(g);found=new Set();if(maze.length){const i=maze.join('').indexOf('S');pos={x:i%w,y:Math.floor(i/w)}}playing=true;status('playing',g.goal);}
 function action(key){if(!playing)return;if(g.kind==='runner'){if(key==='jump')jump=true;return;}
 const delta={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]}[key];if(!delta)return;const x=pos.x+delta[0],y=pos.y+delta[1],tile=maze[y]?.[x];if(!tile||tile==='#')return;
 if(tile==='H'){playing=false;status('lost','Oops! Try again.');return;}
 pos={x,y};if(tile==='G')found.add(y*w+x);if(tile==='E'&&found.size===maze.join('').split('G').length-1){playing=false;status('won','You did it!');}
 }
 function keydown(e){if(!active||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;const a={Space:'jump',ArrowUp:g.kind==='runner'?'jump':'up',ArrowDown:'down',ArrowLeft:'left',ArrowRight:'right',KeyW:'up',KeyA:'left',KeyS:'down',KeyD:'right'}[e.code];if(a){e.preventDefault();if(!e.repeat||g.kind==='maze')action(a);}}
 window.addEventListener('keydown',keydown);const pointer=()=>action('jump');canvas.addEventListener('pointerdown',pointer);
 function draw(){
 if(g.kind==='runner'){const off=Math.max(0,s.x-130);scenery(c,g,off);
 g.course.forEach((v,i)=>{const x=230+i*172-off;if(x<-40||x>W+40)return;if(v==='gem'&&!s.gems.has(i))gem(c,x,FLOOR-22);if(v==='hazard')blob(c,x,FLOOR);});
 const finish=s.distance-off; if(finish<W+40){c.fillStyle='#fff1cb';c.fillRect(finish,FLOOR-100,7,100);c.fillStyle='#ffcd63';c.fillRect(finish+7,FLOOR-100,45,31); }
 sprite(c,hero,s.x-off-24,s.y-48,6);c.fillStyle='#fff';c.font='bold 18px system-ui';c.fillText('✦ '+s.score,18,28);
 }else{scenery(c,g);c.fillStyle='#18162ecc';c.fillRect(0,0,W,H);
 maze.forEach((r,y)=>[...r].forEach((v,x)=>{const px=ox+x*size,py=oy+y*size;c.fillStyle=v==='#'?colorways[g.theme][2]:'#fff1cb';c.fillRect(px+1,py+1,size-2,size-2);if(v==='G'&&!found.has(y*w+x))gem(c,px+size/2,py+size/2,9);if(v==='H')blob(c,px+size/2,py+size-4);if(v==='E'){c.fillStyle='#62ca9f';c.fillRect(px+8,py+8,size-16,size-16);}}));
 sprite(c,hero,ox+pos.x*size+3,oy+pos.y*size+3,(size-6)/8);c.fillStyle='#fff';c.font='bold 18px system-ui';c.fillText('✦ '+found.size,15,25);
 }}
 function frame(t){if(!active)return;if(!prev)prev=t;acc+=Math.min(.1,(t-prev)/1000);prev=t;
 while(acc>=DT){if(playing&&g.kind==='runner'){runnerTick(g,s,jump);jump=false;if(s.done||s.lost){playing=false;status(s.done?'won':'lost',s.done?'You did it!':'Oops! Try again.');}}acc-=DT;}draw();raf=requestAnimationFrame(frame);}
 restart();playing=false;status('ready',g.goal);raf=requestAnimationFrame(frame);
 return {start:restart,action,destroy(){active=false;cancelAnimationFrame(raf);window.removeEventListener('keydown',keydown);canvas.removeEventListener('pointerdown',pointer);}};
}
