import { chromium } from 'playwright';
const B='http://localhost:3100';
const b = await chromium.launch();
async function as(who){ const c=await b.newContext({locale:'de-DE'}); const p=await c.newPage();
 await p.goto(B+'/de/login',{waitUntil:'networkidle'}); await p.fill('#email',`${who}@mobile.test`); await p.fill('#password','mobile-check-123'); await p.keyboard.press('Enter'); await p.waitForURL(u=>!u.pathname.endsWith('/login')); return p; }
const dump = async (p, url) => { await p.goto(B+url,{waitUntil:'networkidle'}); const items = await p.$$eval('button, a[href], input, [role=search]', els => els.filter(e=>e.offsetParent!==null).map(e => `${e.tagName.toLowerCase()}${e.type?'['+e.type+']':''} ${(e.getAttribute('aria-label')||e.textContent||e.getAttribute('placeholder')||'').trim().replace(/\s+/g,' ').slice(0,50)}${e.tagName==='A'?' -> '+e.getAttribute('href'):''}`)); console.log('=== '+url+'\n'+[...new Set(items)].join('\n')); };
const m = await as(process.argv[2]);
for (const u of process.argv.slice(3)) await dump(m,u);
await b.close();
