// FERAL FEMME — "Read the label." A 25-second vertical reel (1080×1920, 30fps).
// Every frame is drawn by render(t) in a page, screenshotted, and piped to ffmpeg.
// The sound is synthesised here (drone, stamp thuds, scratches, ticks): original,
// so it carries no copyright and Instagram will not mute it.
//
//   node scripts/reel.mjs            → social/reel/reel.mp4, reel-silent.mp4, cover.jpg
//   node scripts/reel.mjs preview    → a handful of stills only
//
// Every line of text is a fact the site already carries with its source: the
// Ingredient Decoder (carmine, beeswax, lanolin), the Greenwashing Decoder
// (\"natural\"), the Certification Decoder (Leaping Bunny), and the home page's
// garment-worker figures. Change a fact there first, then here.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const need = createRequire(join(ROOT, 'package.json'));
const { chromium } = need('playwright-core');
const sharp = need('sharp');
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';

const OUT = process.env.REEL_OUT || join(ROOT, 'social/reel');
const FPS = 30;
const DUR = 25;
const PREVIEW = process.argv[2] === 'preview';
// The scribbles, the ring and the underline, taken from the site's own stylesheet.
await mkdir(OUT, { recursive: true });
const css = await readFile(`${ROOT}/src/assets/css/site.css`, 'utf8');
const ink = {};
for (const m of css.matchAll(/--(scrib-\d|ink-ring|ink-loops|ink-squiggle): (url\("[^"]+"\));/g)) ink[m[1]] = m[2];
const posts = JSON.parse(await readFile(`${ROOT}/content/data/instagram.json`, 'utf8')).posts;
const img = (i) => `file://${ROOT}/src${posts[i].image}`;

// Film grain, made once.
const noise = Buffer.alloc(540 * 960);
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
for (let i = 0; i < noise.length; i++) noise[i] = Math.round(rnd() * 255);
await sharp(noise, { raw: { width: 540, height: 960, channels: 1 } }).png().toFile(`${OUT}/grain.png`);

const F = (n) => `file://${ROOT}/src/assets/fonts/${n}`;
const fonts = [
  ['Bodoni Moda', 500, 'normal', 'bodoni-moda-500-normal-latin.woff2'],
  ['Bodoni Moda', 600, 'normal', 'bodoni-moda-600-normal-latin.woff2'],
  ['Bodoni Moda', 400, 'italic', 'bodoni-moda-400-italic-latin.woff2'],
  ['Cormorant Garamond', 400, 'italic', 'cormorant-garamond-400-italic-latin.woff2'],
  ['Cormorant Garamond', 500, 'normal', 'cormorant-garamond-500-normal-latin.woff2'],
  ['Cormorant Garamond', 600, 'italic', 'cormorant-garamond-600-italic-latin.woff2'],
  ['Jost', 500, 'normal', 'jost-500-normal-latin.woff2'],
  ['Space Mono', 400, 'normal', 'space-mono-400-normal-latin.woff2'],
  ['Space Mono', 700, 'normal', 'space-mono-700-normal-latin.woff2'],
].map(([f, w, s, file]) => `@font-face{font-family:'${f}';font-weight:${w};font-style:${s};src:url('${F(file)}') format('woff2');}`).join('\n');

// The archive frames used, by their place in the archive.
const IMAGES = { insects: 1, moths: 3, rabbit: 4, stare: 12, cage: 22, heads: 56, street: 66, leopard: 72, caged: 82 };

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
${fonts}
:root{--blush:#f6dfe2;--crimson:#8e0b14;--ink:#12100f;--white:#fdfcfc;
${Object.entries(ink).map(([k, v]) => `--${k}:${v};`).join('\n')}}
*{box-sizing:border-box;margin:0;padding:0}
html,body{width:1080px;height:1920px;overflow:hidden;background:#12100f}
#stage{position:absolute;inset:0;overflow:hidden;background:var(--blush)}
.ph{position:absolute;inset:-4%;background-size:cover;background-position:center;opacity:0;will-change:transform}
#shade{position:absolute;inset:0;pointer-events:none}
#txt{position:absolute;inset:0}
#grain{position:absolute;inset:-60px;background:url('file://${OUT}/grain.png');background-size:540px 960px;opacity:.07;mix-blend-mode:overlay;pointer-events:none}
#vig{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,transparent 55%,rgba(0,0,0,.35));pointer-events:none}
.mono{font-family:'Space Mono',monospace;text-transform:uppercase;letter-spacing:.14em}
.disp{font-family:'Bodoni Moda',serif;font-weight:600;text-transform:uppercase;letter-spacing:-.005em;line-height:.86;-webkit-text-stroke:2.6px currentColor;paint-order:stroke fill}
.sub{text-shadow:0 2px 18px rgba(0,0,0,.75),0 0 2px rgba(0,0,0,.6)}
.ed{font-family:'Cormorant Garamond',serif}
.abs{position:absolute}
.stamp{position:absolute;font-family:'Space Mono',monospace;font-weight:700;text-transform:uppercase;letter-spacing:.12em;border:6px double currentColor;padding:.32em .6em .26em;white-space:nowrap;background:rgba(253,252,252,.9)}
.chrome{position:absolute;left:72px;right:72px;top:96px;display:flex;justify-content:space-between;align-items:center;font-size:26px}
.wm{font-family:'Bodoni Moda',serif;font-weight:500;letter-spacing:.28em;font-size:30px}
.scr{position:absolute;background-repeat:no-repeat;background-position:left center;background-size:100% 100%}
.hl{background:var(--crimson);color:#fff;padding:.04em .22em .1em;box-decoration-break:clone;-webkit-box-decoration-break:clone}
</style></head><body><div id="stage">
${Object.entries(IMAGES).map(([k, i]) => `<div class="ph" id="ph-${k}" style="background-image:url('${img(i)}')"></div>`).join('')}
<div id="shade"></div><div id="txt"></div><div id="vig"></div><div id="grain"></div>
</div>
<script>
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
function commas(n){let s=String(n),o='';while(s.length>3){o=','+s.slice(-3)+o;s=s.slice(0,-3)}return s+o}
const ease=(x)=>1-Math.pow(1-clamp(x),3);
const back=(x)=>{x=clamp(x);const c=2.2;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
const fade=(t,a,d=.18)=>clamp((t-a)/d);
// a deterministic wobble, so every render of the same t is the same frame
const wob=(n)=>{const x=Math.sin(n*12.9898)*43758.5453;return x-Math.floor(x)};
function shake(t,at,amp=26,len=.28){const k=t-at;if(k<0||k>len)return[0,0];const d=1-k/len;const f=Math.floor(k*60);return[(wob(f+at)-.5)*2*amp*d,(wob(f+at+9)-.5)*2*amp*d]}
function stamp(t,at,text,{x=540,y=1180,size=64,rot=-7,color='#8e0b14',bg='rgba(253,252,252,.92)'}={}){
  if(t<at)return'';const k=(t-at)/.22;const s=k<1?2.3-1.3*back(k):1;const o=clamp(k*3);
  return '<div class="stamp" style="left:'+x+'px;top:'+y+'px;font-size:'+size+'px;color:'+color+';background:'+bg+';opacity:'+o+';transform:translate(-50%,-50%) rotate('+rot+'deg) scale('+s+')">'+text+'</div>'}
function scrib(t,at,v,{x,y,w,h,dur=.38,rot=0,filter=''}){if(t<at)return'';const p=ease((t-at)/dur);
  return '<div class="scr" style="left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px;background-image:var(--'+v+');clip-path:inset(0 '+(100-p*100)+'% 0 0);transform:rotate('+rot+'deg);filter:'+filter+'"></div>'}
function chrome(n,dark){const c=dark?'#fdfcfc':'#12100f';return '<div class="chrome" style="color:'+c+'"><span class="wm"><span style="color:'+(dark?'#f6dfe2':'#8e0b14')+'">FERAL</span> FEMME.</span><span class="mono" style="font-size:24px">EXHIBIT '+String(n).padStart(2,'0')+' / 06</span></div>'}
function type(s,t,at,cps=22){const n=Math.floor((t-at)*cps);return n>=s.length?s:s.slice(0,Math.max(0,n))}
function photo(k,t,a,b,{z0=1.02,z1=1.12,x0=0,x1=0,filter='grayscale(.15) contrast(1.08)'}={}){
  const el=document.getElementById('ph-'+k);const on=t>=a&&t<b;el.style.opacity=on?1:0;if(!on)return;
  const p=clamp((t-a)/(b-a));const z=z0+(z1-z0)*p;el.style.transform='translateX('+(x0+(x1-x0)*p)+'px) scale('+z+')';el.style.filter=filter}

// The label scenes: the name as a pack prints it, then the picture, then what it is.
function labelScene(t,o){
  const {n,a,cut,end,name,kicker,imgKey,word,sub,line}=o;
  const k=t-a;let h='';const dark=t>=cut;
  photo(imgKey,t,cut,end,{z0:1.04,z1:1.13});
  if(!dark){
    document.getElementById('stage').style.background='#f6dfe2';
    h+=chrome(n,false);
    h+='<div class="abs mono" style="left:72px;right:72px;top:500px;font-size:38px;font-weight:700;color:#8e0b14;text-align:center">'+kicker+'</div>';
    h+='<div class="abs mono" style="left:110px;right:110px;top:640px;padding:26px 30px;border:2px solid #12100f;font-size:25px;line-height:1.55;color:#12100f;background:#fdfcfc;letter-spacing:.06em">'+line.replace(name,'<b style="background:#12100f;color:#fdfcfc;padding:0 .2em">'+name+'</b>')+'</div>';
    const nm=n===1?name:type(name,t,a+.05,26);
    h+='<div class="abs disp" style="left:40px;right:40px;top:1000px;text-align:center;font-size:'+(name.length>9?150:178)+'px;color:#12100f">'+nm+'</div>';
    h+='<div class="abs ed" style="left:72px;right:72px;top:1250px;text-align:center;font-size:84px;font-style:italic;font-weight:600;color:#8e0b14;opacity:'+(n===1?1:fade(t,a+.3))+'">What is it?</div>';
  }else{
    const [sx,sy]=shake(t,cut+.12);
    document.getElementById('shade').style.background='linear-gradient(180deg,rgba(18,16,15,.6) 0%,rgba(18,16,15,.05) 28%,rgba(18,16,15,.1) 50%,rgba(18,16,15,.82) 70%,rgba(18,16,15,.92) 100%)';
    h+='<div style="position:absolute;inset:0;transform:translate('+sx+'px,'+sy+'px)">';
    h+=chrome(n,true);
    h+='<div class="abs disp" style="left:72px;right:72px;top:250px;font-size:96px;color:#fdfcfc">'+name+' <span style="font-family:\\'Bodoni Moda\\';font-style:italic;font-weight:400;text-transform:none">is</span></div>';
    h+=stamp(t,cut+.12,word,{y:1160,size:word.length>14?70:92,rot:-6});
    h+='<div class="abs ed sub" style="left:90px;right:90px;top:1400px;text-align:center;font-size:60px;line-height:1.12;font-style:italic;font-weight:600;color:#fdfcfc;opacity:'+fade(t,cut+.45,.2)+'">'+sub+'</div>';
    h+='</div>';
  }
  return h;
}

window.render=function(t){
  for(const el of document.querySelectorAll('.ph'))el.style.opacity=0;
  document.getElementById('shade').style.background='none';
  const st=document.getElementById('stage');st.style.background='#f6dfe2';
  let h='';
  if(t<3.1){
    h=labelScene(t,{n:1,a:0,cut:1.0,end:3.1,name:'CI 75470',kicker:'On a lipstick label',imgKey:'insects',word:'Crushed insects',sub:'Carmine. The red in lipsticks and blushes.',line:'Ingredients: Ricinus Communis Seed Oil, Cera Alba, Lanolin, Parfum, CI 75470.'});
  }else if(t<5.6){
    h=labelScene(t,{n:2,a:3.1,cut:3.9,end:5.6,name:'CERA ALBA',kicker:'On a lip balm',imgKey:'moths',word:'Beeswax',sub:'Secreted by honeybees to build their comb.',line:'Ingredients: Cera Alba, Helianthus Annuus Seed Oil, Tocopherol.'});
  }else if(t<8.1){
    h=labelScene(t,{n:3,a:5.6,cut:6.4,end:8.1,name:'ADEPS LANAE',kicker:'On a hand cream',imgKey:'stare',word:'From sheep\\'s wool',sub:'Lanolin. Extracted from the wool of sheep.',line:'Ingredients: Aqua, Glycerin, Adeps Lanae, Cetearyl Alcohol.'});
  }else if(t<10.9){
    // NATURAL, struck out
    st.style.background='#8e0b14';const a=8.1;const [sx,sy]=shake(t,8.75,18,.25);
    h+=chrome(4,true);
    h+='<div style="position:absolute;inset:0;transform:translate('+sx+'px,'+sy+'px)">';
    h+='<div class="abs mono" style="left:72px;right:72px;top:560px;text-align:center;font-size:28px;color:#f6dfe2">On the front of the pack</div>';
    h+='<div class="abs disp" style="left:30px;right:30px;top:720px;text-align:center;font-size:200px;color:#fdfcfc;transform:scale('+(1+.03*clamp((t-a)/2.8))+')">100%<br>NATURAL</div>';
    h+=scrib(t,8.75,'scrib-6',{x:70,y:700,w:940,h:470,dur:.4,rot:-4,filter:'invert(1)'});
    h+='</div>';
    h+='<div class="abs ed" style="left:80px;right:80px;top:1290px;text-align:center;font-size:76px;line-height:1.08;font-weight:600;color:#fdfcfc;opacity:'+fade(t,9.35,.2)+'">In most countries it has<br><i>no legal definition.</i></div>';
  }else if(t<13.7){
    const a=10.9,cut=11.6;
    if(t<cut){
      h+=chrome(5,false);
      h+='<div class="abs mono" style="left:72px;right:72px;top:600px;text-align:center;font-size:28px;color:#8e0b14">Beside the bunny logo</div>';
      h+='<div class="abs disp" style="left:30px;right:30px;top:820px;text-align:center;font-size:170px;color:#12100f">'+type('CRUELTY-FREE',t,a+.02,30)+'</div>';
    }else{
      photo('rabbit',t,cut,13.7,{z0:1.05,z1:1.12});
      document.getElementById('shade').style.background='linear-gradient(180deg,rgba(18,16,15,.6),rgba(18,16,15,.1) 30%,rgba(18,16,15,.15) 50%,rgba(18,16,15,.85) 70%,rgba(18,16,15,.93))';
      const [sx,sy]=shake(t,cut+.12);
      h+='<div style="position:absolute;inset:0;transform:translate('+sx+'px,'+sy+'px)">'+chrome(5,true);
      h+='<div class="abs disp" style="left:72px;right:72px;top:250px;font-size:104px;color:#fdfcfc">CRUELTY-FREE</div>';
      h+=stamp(t,cut+.12,'&#8800; Vegan',{y:1120,size:120,rot:-8});
      h+='<div class="abs ed sub" style="left:90px;right:90px;top:1380px;text-align:center;font-size:58px;line-height:1.12;font-style:italic;font-weight:600;color:#fdfcfc;opacity:'+fade(t,cut+.5,.2)+'">A Leaping Bunny product can still contain beeswax, lanolin and carmine.</div></div>';
    }
  }else if(t<17.2){
    const a=13.7;photo('street',t,a,17.2,{z0:1.1,z1:1.02});
    document.getElementById('shade').style.background='linear-gradient(180deg,rgba(18,16,15,.78),rgba(18,16,15,.55) 50%,rgba(18,16,15,.9))';
    h+=chrome(6,true);
    const n=Math.round(75000000*ease((t-a-.1)/1.1));
    h+='<div class="abs mono" style="left:72px;right:72px;top:560px;text-align:center;font-size:28px;color:#f6dfe2">Approximately</div>';
    h+='<div class="abs disp" style="left:20px;right:20px;top:640px;text-align:center;font-size:150px;color:#fdfcfc;font-variant-numeric:tabular-nums">'+commas(n)+'</div>';
    h+='<div class="abs ed sub" style="left:90px;right:90px;top:820px;text-align:center;font-size:66px;line-height:1.1;font-style:italic;font-weight:600;color:#fdfcfc;opacity:'+fade(t,a+.9)+'">people make the clothes<br>the world wears.</div>';
    h+=stamp(t,a+1.7,'Roughly 80% are women',{y:1220,size:62,rot:-5});
  }else if(t<17.4){
    // three frames you half see
    const k=Math.floor((t-17.2)*30);const key=['cage','cage','heads','heads','leopard','leopard'][Math.min(5,k)];
    photo(key,t,17.2,17.4,{z0:1.15,z1:1.15,filter:'grayscale(1) contrast(1.5) brightness(.9)'});
    document.getElementById('shade').style.background='rgba(142,11,20,.45)';
  }else if(t<21.2){
    const a=17.4;photo('caged',t,a,21.2,{z0:1.02,z1:1.16,filter:'grayscale(.25) contrast(1.12)'});
    document.getElementById('shade').style.background='linear-gradient(180deg,rgba(18,16,15,.35),rgba(18,16,15,.05) 40%,rgba(18,16,15,.5) 70%,rgba(18,16,15,.9))';
    const ln=(s,at,top,size,extra='')=>'<div class="abs disp" style="left:60px;right:60px;top:'+top+'px;text-align:center;font-size:'+size+'px;color:#fdfcfc;opacity:'+fade(t,at,.15)+';transform:translateY('+(14*(1-ease((t-at)/.3)))+'px)'+extra+'">'+s+'</div>';
    h+=ln('Two subjects.',17.7,1130,104);
    h+=ln('One machine.',18.5,1250,104);
    const on=t>=19.3;
    if(on){const [sx,sy]=shake(t,19.3,16,.25);
      h+='<div class="abs ed" style="left:60px;right:60px;top:1420px;text-align:center;font-size:84px;font-weight:600;transform:translate('+sx+'px,'+sy+'px)"><span class="hl" style="font-weight:600">Same refusal to consent.</span></div>';
      h+=scrib(t,19.45,'ink-ring',{x:20,y:1380,w:1040,h:185,dur:.5,filter:'invert(1)'});}
  }else{
    const a=21.2;st.style.background='#f6dfe2';
    const up=(at)=>'opacity:'+fade(t,at,.2)+';transform:translateY('+(24*(1-ease((t-at)/.35)))+'px)';
    h+='<div class="abs disp" style="left:60px;right:60px;top:430px;font-size:250px;font-weight:500;'+up(a)+'"><span style="color:#8e0b14">FERAL</span><br>FEMME<span style="color:#8e0b14">.</span></div>';
    h+=scrib(t,a+.35,'ink-loops',{x:66,y:910,w:640,h:46,dur:.45});
    h+=stamp(t,a+.75,'Read the label',{x:540,y:1100,size:72,rot:-5,bg:'transparent'});
    h+='<div class="abs ed" style="left:72px;right:72px;top:1230px;text-align:center;font-size:62px;line-height:1.15;color:#12100f;'+up(a+1.2)+'">Check any label, free.<br><i>Fourteen tools. No account.</i></div>';
    h+='<div class="abs mono" style="left:72px;right:72px;top:1460px;text-align:center;font-size:46px;font-weight:700;color:#8e0b14;'+up(a+1.6)+'">feral-femme.co</div>';
    h+='<div class="abs mono" style="left:72px;right:72px;top:1540px;text-align:center;font-size:28px;color:#12100f;'+up(a+1.8)+'">@feralfemme.co</div>';
    h+=scrib(t,a+1.9,'scrib-3',{x:820,y:300,w:200,h:115,dur:.4,rot:-6});
    h+=scrib(t,a+2.1,'scrib-7',{x:70,y:1660,w:170,h:105,dur:.4,rot:4});
  }
  document.getElementById('txt').innerHTML=h;
  const g=document.getElementById('grain');const f=Math.floor(t*30);g.style.transform='translate('+(Math.floor(wob(f)*60)-30)+'px,'+(Math.floor(wob(f+3)*60)-30)+'px)';
};
</script></body></html>`;
await writeFile(`${OUT}/reel.html`, html);

// ------------------------------------------------------------------ sound
// Stamp thuds, cuts, the scribble's scratch, the counter's ticks, under a low drone.
const SR = 44100, N = Math.round(SR * DUR);
const L = new Float32Array(N), R = new Float32Array(N);
const add = (i, v, pan = 0) => { if (i >= 0 && i < N) { L[i] += v * (1 - Math.max(0, pan)); R[i] += v * (1 + Math.min(0, pan)); } };
let s2 = 11; const nz = () => ((s2 = (s2 * 16807) % 2147483647) / 2147483647) * 2 - 1;
for (let i = 0; i < N; i++) {
  const t = i / SR;
  let env = Math.min(1, t / 1.5) * (t < 17.2 ? 0.55 + 0.45 * (t / 17.2) : t < 17.4 ? 0 : t < 21.2 ? 0.9 : Math.max(0, 1 - (t - 21.2) / 3.8));
  const v = 0.14 * env * (Math.sin(2 * Math.PI * 55 * t) + 0.6 * Math.sin(2 * Math.PI * 82.5 * t + Math.sin(t * 0.7)) + 0.3 * Math.sin(2 * Math.PI * 110.3 * t)) * (0.8 + 0.2 * Math.sin(2 * Math.PI * 0.25 * t));
  add(i, v);
}
const thud = (at, gain = 0.9) => { const a = Math.round(at * SR); for (let k = 0; k < SR * 0.45; k++) { const t = k / SR; const f = 48 + 90 * Math.exp(-t * 30); const v = gain * Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 9) + gain * 0.5 * nz() * Math.exp(-t * 120); add(a + k, v); } };
const cut = (at, gain = 0.35) => { const a = Math.round(at * SR); for (let k = 0; k < SR * 0.12; k++) add(a + k, gain * nz() * Math.exp(-k / SR * 45)); };
const scratch = (at, len = 0.4) => { const a = Math.round(at * SR); let lp = 0; for (let k = 0; k < SR * len; k++) { const t = k / SR; lp += 0.35 * (nz() - lp); add(a + k, 1.1 * lp * Math.sin(Math.PI * t / len) * (0.6 + 0.4 * Math.sin(2 * Math.PI * 23 * t)), Math.sin(t * 9) * 0.5); } };
const tick = (at) => { const a = Math.round(at * SR); for (let k = 0; k < SR * 0.02; k++) add(a + k, 0.25 * Math.sin(2 * Math.PI * 2400 * k / SR) * Math.exp(-k / SR * 300), 0.3); };
const typeClick = (at) => { const a = Math.round(at * SR); for (let k = 0; k < SR * 0.015; k++) add(a + k, 0.18 * nz() * Math.exp(-k / SR * 400)); };
for (const at of [1.0, 3.9, 6.4, 11.6]) cut(at);
for (const at of [1.12, 4.02, 6.52, 11.72, 15.4, 19.3, 21.95]) thud(at);
for (const [a, n] of [[3.15, 9], [5.65, 11], [10.92, 12]]) for (let i = 0; i < n; i++) typeClick(a + i / 26);
scratch(8.75, 0.42); scratch(19.45, 0.5);
for (let i = 0; i < 18; i++) tick(13.8 + i * 0.06);
for (let k = 0; k < 6; k++) cut(17.2 + k / 30, 0.5);
// soft limiter
for (let i = 0; i < N; i++) { L[i] = Math.tanh(L[i] * 1.2) * 0.85; R[i] = Math.tanh(R[i] * 1.2) * 0.85; }
const wav = Buffer.alloc(44 + N * 4);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + N * 4, 4); wav.write('WAVE', 8); wav.write('fmt ', 12);
wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34);
wav.write('data', 36); wav.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { wav.writeInt16LE(Math.round(L[i] * 32767), 44 + i * 4); wav.writeInt16LE(Math.round(R[i] * 32767), 46 + i * 4); }
await writeFile(`${OUT}/sound.wav`, wav);

// ------------------------------------------------------------------ frames
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
await p.goto(`file://${OUT}/reel.html`, { waitUntil: 'load' });
await p.evaluate(() => document.fonts.ready);
// Warm every scene once so images and scribbles are decoded before capture.
for (let t = 0; t < DUR; t += 0.2) await p.evaluate((t) => window.render(t), t);
await p.waitForTimeout(800);

if (PREVIEW) {
  for (const t of [0, 0.6, 1.5, 4.4, 7.0, 9.6, 12.4, 15.8, 17.3, 18.9, 20.2, 23.8]) {
    await p.evaluate((t) => window.render(t), t);
    await p.screenshot({ path: `${OUT}/still-${String(t).replace('.', '_')}.jpg`, type: 'jpeg', quality: 80 });
  }
  await b.close();
  process.exit(0);
}

const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
  '-i', `${OUT}/sound.wav`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
  '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', `${OUT}/reel.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
const total = DUR * FPS;
for (let f = 0; f < total; f++) {
  const t = f / FPS;
  await p.evaluate((t) => window.render(t), t);
  const jpg = await p.screenshot({ type: 'jpeg', quality: 93 });
  if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once('drain', r));
  if (Math.abs(t - 1.6) < 1e-6) await writeFile(`${OUT}/cover.jpg`, jpg);
  if (f % 150 === 0) console.log(`frame ${f}/${total}`);
}
ff.stdin.end();
await new Promise((r) => ff.on('close', r));
await b.close();
await new Promise((r) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-i', `${OUT}/reel.mp4`, '-c:v', 'copy', '-an', `${OUT}/reel-silent.mp4`]).on('close', r));
console.log('done');
