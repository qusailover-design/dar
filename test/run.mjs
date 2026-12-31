import http from 'http';import fs from 'fs';import {createRequire} from 'module';import {handle,hash} from '../supabase/functions/dar/core.js';
const {chromium}=createRequire(import.meta.url)('playwright');
const T=new Map(),P=[['p1','الجد الأول','جد أبوي'],['p2','الجد التاني','جدي'],['p3','الأب','أبوي'],['p4','أنا','']].map(([id,name,rel],i)=>({id,name,rel,ord:i+1,born:null,place:''})),F=new Map(),L=[{h:await hash('tell'),id:'l1',role:'teller',name:'أبو العيلة',person:'p3'},{h:await hash('keep'),id:'l2',role:'keeper',name:'صاحب الدار'}];
let down=false;const O='http://localhost:8123';
const st={link:async h=>L.find(l=>l.h==h)||null,people:async()=>P,stories:async()=>[...T.values()],story:async i=>T.get(i)||null,count:async()=>T.size,addStory:async s=>{T.set(s.id,{title:'',text:'',place:'',year:null,...s})},setStory:async(i,s)=>{Object.assign(T.get(i),s)},delStory:async i=>{T.delete(i)},putPerson:async p=>{const i=P.findIndex(x=>x.id==p.id);i<0?P.push(p):P[i]=p},upUrl:async p=>O+'/f/'+p,downUrl:async p=>O+'/f/'+p,has:async p=>F.has(p),rm:async p=>{F.delete(p)}};
const srv=http.createServer(async(q,r)=>{const bs=[];for await(const c of q)bs.push(c);const b=Buffer.concat(bs),u=q.url;
 if(u=='/api'){if(down){r.writeHead(500);return r.end('{}')}const x=await handle(JSON.parse(b),q.headers['x-dar-key'],st);r.writeHead(x.status);return r.end(JSON.stringify(x.body))}
 if(u.startsWith('/f/')){const p=u.slice(3);if(q.method=='PUT'){F.set(p,b);return r.end()}r.writeHead(200,{'content-type':'audio/webm'});return r.end(F.get(p))}
 if(u=='/config.js')return r.end(`window.DAR_API='${O}/api'`);
 try{r.writeHead(200,{'content-type':u.endsWith('.js')?'text/javascript':'text/html'});r.end(fs.readFileSync(new URL('../docs'+u,import.meta.url)))}catch{r.end()}}).listen(8123);
let fails=0;const t=(n,c)=>{console.log(c?'ok  ':'FAIL',n);if(!c)fails++};
const call=(k,b)=>handle(b,k,st).then(r=>r.status);
t('رابط غلط مرفوض',await call('x',{op:'hello'})==403);
for(const op of['list','audio','save','del','person'])t('أبوك ما بيقدر: '+op,await call('tell',{op,id:crypto.randomUUID(),person:'p1',name:'x'})==403);
const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream']}),S=process.argv[2];
const c=await b.newContext({viewport:{width:390,height:780},permissions:['microphone']});const p=await c.newPage();p.setDefaultTimeout(8000);p.on('pageerror',e=>t('خطأ صفحة '+e.message,false));
await p.goto(O+'/index.html#tell');await p.waitForSelector('#rec:not([hidden])');await p.waitForTimeout(400);await p.screenshot({path:S+'/f1.png'});
const rec=async ms=>{await p.click('#rec');await p.waitForSelector('#rec.on');await p.waitForTimeout(ms)};
await rec(3500);await p.click('#rec');await p.waitForFunction(()=>document.getElementById('sub').textContent.startsWith('وصلت'));
t('الحكاية وصلت',[...T.values()][0]?.status=='new'&&[...F.values()][0]?.length>500);
down=true;await rec(1500);await p.click('#rec');await p.waitForSelector('#net:not([hidden])');t('بلا نت: ما وصلت بس محفوظة',T.size==1);
down=false;await p.reload();await p.waitForFunction(()=>true);for(let i=0;i<30&&T.size<2;i++)await p.waitForTimeout(100);await p.waitForTimeout(300);t('رجع النت: انبعتت لحالها',T.size==2&&[...T.values()][1].status=='new');
await p.waitForSelector('#rec:not([hidden])');await rec(4000);await p.reload({waitUntil:'load'});for(let i=0;i<40&&T.size<3;i++)await p.waitForTimeout(100);await p.waitForTimeout(300);t('الصفحة سكّرت بنص الحكي: انحفظ اللي انحكى',T.size==3&&[...T.values()][2].status=='new');
// آيفون: الجهاز رافض يحفظ، أو wakeLock معلّق، أو القفل بيتأخر
for(const [n,f] of [['التخزين مرفوض',()=>{IDBObjectStore.prototype.put=()=>{throw new DOMException('x','DataCloneError')}}],['ما في IndexedDB',()=>{indexedDB.open=()=>{const r={};setTimeout(()=>r.onerror?.());return r}}],['wakeLock معلّق',()=>{Object.defineProperty(navigator,'wakeLock',{value:{request:()=>new Promise(()=>{})}})}],['القفل بيتأخر',()=>{const o=navigator.locks.request.bind(navigator.locks);navigator.locks.request=(a,b,c)=>o(a,b,async l=>{const v=await c(l);await new Promise(k=>setTimeout(k,300));return v})}]]){
 const x=await b.newContext({permissions:['microphone']});await x.addInitScript(f);const y=await x.newPage();y.setDefaultTimeout(8000);y.on('pageerror',e=>t('خطأ '+n+e.message,false));const z=T.size;
 await y.goto(O+'/index.html#tell');await y.waitForSelector('#rec:not([hidden])');await y.click('#rec');await y.waitForSelector('#rec.on');await y.waitForTimeout(1200);await y.click('#rec');await y.waitForFunction(()=>/^(وصلت|الحكاية|ما وصلنا)/.test(document.getElementById('sub').textContent));
 const said=(await y.textContent('#sub')).startsWith('وصلت'),got=T.size==z+1&&[...T.values()].at(-1).status=='new';t(n+': وصلت فعلاً',said&&got);if(got){const s=[...T.values()].at(-1);T.delete(s.id);F.delete(s.path)}await x.close()}
const k=await b.newPage({viewport:{width:1000,height:900}});k.setDefaultTimeout(8000);k.on('pageerror',e=>t('خطأ دار '+e.message,false));
await k.goto(O+'/dar.html#keep');await k.waitForSelector('.st');t('صاحب الدار شايف 3',await k.locator('.st').count()==3);await k.waitForTimeout(400);await k.screenshot({path:S+'/k1.png',fullPage:true});
const s=k.locator('.st').first();await s.locator('.btn').click();await k.waitForSelector('.st audio');await k.waitForTimeout(400);t('الصوت بيشتغل',await k.evaluate(()=>{const a=document.querySelector('.st audio');return !a.error&&a.readyState>1}));
await s.getByText('رتّبها').click();await k.fill('#title','بيت العيلة');await k.fill('#year','١٩٣٦');await k.click('#save');await k.waitForFunction(()=>document.getElementById('msg').textContent.startsWith('انحفظت'));
t('الترتيب انحفظ والصوت ضل',[...T.values()].some(x=>x.year==1936&&x.title=='بيت العيلة'&&x.status=='done'&&F.has(x.path)));
await k.fill('#text','نص مكتوب');await k.click('#save');for(let i=0;i<30&&T.size<4;i++)await k.waitForTimeout(100);t('حكاية مكتوبة',T.size==4);
await k.waitForTimeout(300);await k.locator('.st').first().getByText('احذف').click();await k.getByText('متأكد').click();for(let i=0;i<30&&T.size>3;i++)await k.waitForTimeout(100);t('الحذف بيشيل الصوت كمان',T.size==3&&F.size==2);
await b.close();srv.close();console.log(fails?'فشل '+fails:'كله تمام');process.exit(fails?1:0);
