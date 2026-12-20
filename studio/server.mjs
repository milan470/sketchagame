// Local development server ONLY. Never expose this process to the internet.
// The production deployment needs parent authentication, an isolated queue,
// verified consent, independent input/output moderation, durable jobs and quotas.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join,dirname} from 'node:path';
import {randomUUID,randomBytes,timingSafeEqual} from 'node:crypto';
import {generate} from './provider.mjs';
const dir=dirname(fileURLToPath(import.meta.url)),root=dirname(dir);
const port=Number(process.env.PORT||8080);
const token=randomBytes(24).toString('hex');
const jobs=new Map();
const key=process.env.OPENAI_API_KEY;
const live=Boolean(key&&process.env.SKETCH_ENABLE_LIVE==='1');
const files={'/studio/':'index.html','/studio/index.html':'index.html','/studio/style.css':'style.css','/studio/app.mjs':'app.mjs','/studio/game.mjs':'game.mjs','/studio/player.mjs':'player.mjs','/studio/manifest.webmanifest':'manifest.webmanifest','/studio/sw.js':'sw.js','/studio/pack.html':'pack.html','/studio/pack.mjs':'pack.mjs','/studio/pack.css':'pack.css','/studio/icon.svg':'icon.svg','/studio/icon-192.png':'icon-192.png','/studio/icon-512.png':'icon-512.png'};
const mime={html:'text/html; charset=utf-8',css:'text/css',mjs:'text/javascript',js:'text/javascript',webmanifest:'application/manifest+json',svg:'image/svg+xml',png:'image/png',pdf:'application/pdf'};
function json(res,status,obj){res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(obj));}
function auth(req){const a=Buffer.from(req.headers.authorization||''),b=Buffer.from('Bearer '+token);return a.length===b.length&&timingSafeEqual(a,b);}
async function body(req){let n=0,arr=[];for await(const b of req){n+=b.length;if(n>14e6)throw Error('Request too large');arr.push(b);}return JSON.parse(Buffer.concat(arr));}
function validateInput(b){
 if(!b||b.consent!==true||!['solo','team'].includes(b.mode)||!Number.isInteger(b.members)||b.members<1||b.members>5||b.mode==='solo'&&b.members!==1||b.mode==='team'&&b.members<2)throw Error('Invalid creation request');
 const required=['idea',...Array.from({length:b.members},(_,i)=>'character-'+(i+1)),'world','rules'];
 if(!Array.isArray(b.sheets)||b.sheets.length!==required.length||b.sheets.some((s,i)=>s.role!==required[i]||typeof s.image!=='string'||s.image.length>1800000||!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s.image)||!Buffer.from(s.image.split(',')[1],'base64').subarray(0,3).equals(Buffer.from([255,216,255]))))throw Error('Required labelled JPEG sheets missing');
}
const server=createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'");
 if(!['localhost:'+port,'127.0.0.1:'+port].includes(req.headers.host))return json(res,403,{error:'Local host only'});
 const origin=req.headers.origin;
 if(origin&& !['http://localhost:'+port,'http://127.0.0.1:'+port].includes(origin))return json(res,403,{error:'Local origin only'});
 const url=new URL(req.url,'http://localhost'),p=url.pathname;
 try{
 if(p==='/'){res.writeHead(302,{Location:'/studio/'});return res.end();}
 if(req.method==='GET'&&p==='/studio/api/config')return json(res,200,{live,token,localOnly:true});
 if(p.startsWith('/studio/api/')){
 if(!auth(req))return json(res,401,{error:'Unauthorised'});
 if(p==='/studio/api/jobs'&&req.method==='POST'){
 if(!live)return json(res,503,{error:'Live generation not enabled'});
 if([...jobs.values()].some(j=>!['ready','failed'].includes(j.stage)))return json(res,429,{error:'One build at a time'});
 if(jobs.size>=20)return json(res,429,{error:'Restart preview to clear session history'});
 const input=await body(req);validateInput(input);
 const id=randomUUID(),job={id,stage:'queued',created:Date.now()};jobs.set(id,job);
 json(res,202,job);
 generate({...input,apiKey:key,model:process.env.SKETCH_MODEL||'gpt-6.3-astra',onStage:s=>job.stage=s}).then(result=>{Object.assign(job,result,{stage:'ready'});}).catch(()=>{job.stage='failed';job.error='Could not safely create a playable game. Check that the drawings are clear and original, then try again.';});
 return;
 }
 const m=p.match(/^\/studio\/api\/jobs\/([\w-]+)$/);if(m&&jobs.has(m[1])){
 if(req.method==='GET')return json(res,200,jobs.get(m[1]));
 if(req.method==='DELETE'){const j=jobs.get(m[1]);if(!['ready','failed'].includes(j.stage))return json(res,409,{error:'Build still running'});jobs.delete(m[1]);return json(res,200,{ok:true});}
 }
 return json(res,404,{error:'Not found'});
 }
 if(req.method!=='GET')return json(res,405,{error:'Not allowed'});
 const path=p==='/creation-kit.pdf'?join(root,'creation-kit.pdf'):files[p]?join(dir,files[p]):null;
 if(!path)return json(res,404,{error:'Not found'});
 const content=await readFile(path);res.writeHead(200,{'Content-Type':mime[path.split('.').pop()]||'application/octet-stream','Cache-Control':'no-cache'});res.end(content);
 }catch(e){if(!res.headersSent)json(res,400,{error:'Invalid request or missing file'});else res.end();}
});
server.listen(port,'127.0.0.1',()=>console.log('Sketch a Game LOCAL ONLY: http://127.0.0.1:'+port+'/studio/ | live AI: '+live));
