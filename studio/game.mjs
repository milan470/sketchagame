// A generated game is bounded data, never generated executable JavaScript.
export const VERSION = 1;
const themes = ['forest','space','ocean','candy','desert'];
const kinds = ['runner','maze'];
const labels = ['title','hero','collectible','hazard','goal'];
const str = {type:'string'};
export const schema = {type:'object',additionalProperties:false,required:['version','title','hero','collectible','hazard','goal','theme','kind','difficulty','palette','sprite','teammates','course','maze','review'],properties:{
 version:{type:'integer',enum:[1]},title:str,hero:str,collectible:str,hazard:str,goal:str,
 theme:{type:'string',enum:themes},kind:{type:'string',enum:kinds},difficulty:{type:'integer',enum:[1,2,3]},
 palette:{type:'array',items:str},sprite:{type:'array',items:str},
 teammates:{type:'array',items:{type:'object',additionalProperties:false,required:['name','palette','sprite'],properties:{name:str,palette:{type:'array',items:str},sprite:{type:'array',items:str}}}},course:{type:'array',items:{type:'string',enum:['empty','gem','hazard']}},maze:{type:'array',items:str},
 review:{type:'object',additionalProperties:false,required:['needsReview','reason'],properties:{needsReview:{type:'boolean'},reason:str}}
}};
export const sample = {version:1,title:'Moon Munchers',hero:'Pip the moon cat',collectible:'Moon gems',hazard:'Space blobs',goal:'Collect the moon gems and reach the rocket!',theme:'space',kind:'runner',difficulty:1,palette:['#392b68','#f8bd60','#fff1cb','#ff7a9b'],sprite:['..0..0..','.010010.','.011110.','01211210','01111110','.003300.','..0000..','..0..0..'],teammates:[{name:'Nova the star dog',palette:['#392b68','#80d9c5','#fff1cb','#ff7a9b'],sprite:['.00..00.','.010010.','01111110','01211210','01133110','.000000.','..0110..','..0..0..']}],course:['gem','empty','hazard','gem','empty','gem','hazard','empty','hazard','gem','empty','gem'],maze:[],review:{needsReview:false,reason:''}};
export const mazeSample = {...sample,title:'Coral Quest',hero:'Bubbles',collectible:'Pearls',hazard:'Sea urchins',goal:'Find all the pearls and swim to the shell!',theme:'ocean',kind:'maze',course:[],maze:[
'##########','#S..G....#','#.##.##..#','#....G...#','#.##..#..#','#..G..H.E#','##########'
]};
const fail=(message)=>{throw new Error(message)};
export function validate(g){
 if(!g || typeof g!=='object' || Array.isArray(g))fail('Invalid game');
 if(Object.keys(g).sort().join()!==Object.keys(schema.properties).sort().join())fail('Unknown or missing fields');
 if(g.version!==1 || !themes.includes(g.theme)||!kinds.includes(g.kind)||![1,2,3].includes(g.difficulty))fail('Unsupported game');
 for(const k of labels)if(typeof g[k]!=='string'||!g[k].trim()||g[k].length>(k==='goal'?120:48)||/[<>\u0000-\u001f]/.test(g[k]))fail('Invalid '+k);
 if(!Array.isArray(g.palette)||g.palette.length!==4||g.palette.some(x=>typeof x!=='string'||!/^#[0-9a-f]{6}$/i.test(x)))fail('Invalid palette');
 if(!Array.isArray(g.sprite)||g.sprite.length!==8||g.sprite.some(x=>typeof x!=='string'||!/^([.0-3]){8}$/.test(x))||!g.sprite.some(x=>/[0-3]/.test(x)))fail('Invalid sprite');
 if(!Array.isArray(g.teammates)||g.teammates.length>4)fail('Invalid team');
 for(const t of g.teammates){
 if(!t||Object.keys(t).sort().join()!=='name,palette,sprite'||typeof t.name!=='string'||!t.name.trim()||t.name.length>48||/[<>\u0000-\u001f]/.test(t.name)||!Array.isArray(t.palette)||t.palette.length!==4||t.palette.some(x=>typeof x!=='string'||!/^#[0-9a-f]{6}$/i.test(x))||!Array.isArray(t.sprite)||t.sprite.length!==8||t.sprite.some(x=>typeof x!=='string'||!/^([.0-3]){8}$/.test(x))||!t.sprite.some(x=>/[0-3]/.test(x)))fail('Invalid teammate');
 }
 if(!Array.isArray(g.course)||!Array.isArray(g.maze)||typeof g.review?.needsReview!=='boolean'||typeof g.review.reason!=='string'||g.review.reason.length>240||Object.keys(g.review).sort().join()!=='needsReview,reason')fail('Invalid level or review');
 if(g.review.needsReview)fail('Drawing needs grown-up review');
 if(g.kind==='runner'){
   if(g.maze.length||g.course.length<8||g.course.length>24||g.course.some(x=>!['empty','gem','hazard'].includes(x))||!g.course.includes('gem')||g.course.join(',').includes('hazard,hazard'))fail('Unplayable runner course');
 }else{
   if(g.course.length||g.maze.length<5||g.maze.length>10)fail('Invalid maze height');
   const w=g.maze[0]?.length;
   if(w<6||w>14||g.maze.some(r=>typeof r!=='string'||r.length!==w||!/^[#SGHE.]+$/.test(r)))fail('Invalid maze rows');
   const flat=g.maze.join('');
   if((flat.match(/S/g)||[]).length!==1||(flat.match(/E/g)||[]).length!==1||!flat.includes('G')||flat.split('G').length>9)fail('Maze needs one start and finish and 1–8 gems');
   if(!solveMaze(g.maze))fail('Maze is not solvable');
 }
 return structuredClone(g);
}
export function solveMaze(rows){
 const w=rows[0].length,h=rows.length,start=rows.join('').indexOf('S');
 const stack=[start],seen=new Set();
 while(stack.length){const i=stack.pop();if(seen.has(i))continue;seen.add(i);
 const x=i%w,y=Math.floor(i/w);
 for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const a=x+dx,b=y+dy;if(a>=0&&b>=0&&a<w&&b<h&&!['#','H'].includes(rows[b][a]))stack.push(b*w+a);}
 }
 return rows.flatMap((r,y)=>[...r].map((c,x)=>({c,i:y*w+x}))).every(({c,i})=>!['G','E'].includes(c)||seen.has(i));
}
// Shared deterministic runner physics. Reachability check runs these exact rules.
export const W=640,H=360,FLOOR=278,DT=1/60;
export function runnerState(g){return {x:60,y:FLOOR,vy:0,score:0,done:false,lost:false,gems:new Set(),distance: g.course.length*172+220};}
export function runnerTick(g,s,action=false,dt=DT){
 if(s.done||s.lost)return s;
 if(action&&s.y>=FLOOR-.001)s.vy=-590;
 s.vy+=1450*dt;s.y=Math.min(FLOOR,s.y+s.vy*dt);s.x+=(155+g.difficulty*20)*dt;
 g.course.forEach((v,i)=>{const x=230+i*172;
 if(Math.abs(s.x-x)<26&&v==='hazard'&&s.y>FLOOR-43)s.lost=true;
 if(Math.abs(s.x-x)<27&&v==='gem'&&s.y>FLOOR-90&&!s.gems.has(i)){s.gems.add(i);s.score++;}
 });
 if(s.x>=s.distance)s.done=s.score>0,s.lost=!s.done;
 return s;
}
export function testGame(g){
 const clean=validate(g);
 if(clean.kind==='maze')return {passed:true,kind:'maze',check:'All treasures and finish reachable without hazards'};
 const s=runnerState(clean);
 for(let i=0;i<12000&&!s.done&&!s.lost;i++){
 const upcoming=clean.course.some((v,j)=>v==='hazard'&&230+j*172-s.x>0&&230+j*172-s.x<84);
 runnerTick(clean,s,upcoming);
 }
 if(!s.done)fail('Automated runner playthrough failed');
 return {passed:true,kind:'runner',check:'Automated jump and collection playthrough reached finish',score:s.score};
}
