/* Render actual GitHub profile data as self-contained animated SVGs.
 * Run via scripts/update_profile.py. No browser, external SVG assets, or JS in SVG.
 */
"use strict";
function renderProfile(d) {
  const W=1000, H=520, C={bg:"#060813",panel:"#0d1023",border:"#252d49",muted:"#9aa9ca",dim:"#68779c",text:"#f3f5ff",gold:"#ffdb72"};
  const color={PHP:"#777fe1",Python:"#4ca9e8",CSS:"#bd89e3",JavaScript:"#f1e05a",TypeScript:"#3178c6",C:"#8798d8","C++":"#f34b7d",HTML:"#ef7858",Java:"#e6a23c",Shell:"#89e051",Go:"#36c5dd",Rust:"#dea584"};
  const esc=v=>String(v??"").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]));
  const short=(s,n)=>Array.from(String(s??"")).length>n?Array.from(String(s)).slice(0,n-1).join("")+"…":String(s??"");
  const num=n=>Number(n||0).toLocaleString("en-US");
  const fmt=(n)=>Number(n).toFixed(1);
  const text=(x,y,s,opts={})=>`<text x="${x}" y="${y}" fill="${opts.fill||C.text}" font-size="${opts.size||16}" font-weight="${opts.weight||400}" text-anchor="${opts.anchor||"start"}"${opts.mono?' font-family="ui-monospace,SFMono-Regular,Consolas,monospace"':''}${opts.spacing?' letter-spacing="'+opts.spacing+'"':''}>${esc(s)}</text>`;
  const tag=(x,y,s)=>text(x,y,s,{fill:C.gold,size:12,weight:700,mono:true,spacing:2});
  const panel=(x,y,w,h)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="17" fill="${C.panel}" stroke="${C.border}"/>`;
  const langs=Object.entries(d.languages||{}).filter(([,v])=>Number(v)>0).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
  const total=langs.reduce((s,[,v])=>s+Number(v),0);
  const pct=v=>total?100*Number(v)/total:0;
  const repos=(d.repos||[]).filter(r=>r.private===false&&!r.fork&&r.name.toLowerCase()!==d.user.toLowerCase());
  const projects=[...repos].sort((a,b)=>(b.stargazers_count||0)-(a.stargazers_count||0)||(b.pushed_at||"").localeCompare(a.pushed_at||"")).slice(0,4);
  const pushes=[...repos].filter(r=>r.pushed_at).sort((a,b)=>b.pushed_at.localeCompare(a.pushed_at)).slice(0,2);
  const stars=repos.reduce((s,r)=>s+Number(r.stargazers_count||0),0);
  const profile=d.profile||{}, name=profile.name||d.user, initials=name.split(/\s+/).slice(0,2).map(s=>s[0]||"").join("").toUpperCase();
  const rows=langs.slice(0,6);if(langs.length>6)rows.push(["Other",langs.slice(6).reduce((s,[,v])=>s+Number(v),0)]);
  const getColor=lang=>color[lang]||"#91a5d6";
  const planetNames={Python:"Py",JavaScript:"JS",TypeScript:"TS","Jupyter Notebook":"JN",HTML:"HTML",CSS:"CSS",PHP:"PHP","C++":"C++"};
  const svg=(w,h,title,desc)=>`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="title desc" font-family="Arial,Helvetica,sans-serif"><title id="title">${esc(title)}</title><desc id="desc">${esc(desc)}</desc>`;
  const defs=`<defs>
    <radialGradient id="space"><stop stop-color="#11162d"/><stop offset=".62" stop-color="#090c1b"/><stop offset="1" stop-color="#050711"/></radialGradient>
    <radialGradient id="sunlight"><stop stop-color="#ffda76" stop-opacity=".50"/><stop offset=".42" stop-color="#e9aa40" stop-opacity=".16"/><stop offset="1" stop-color="#e9aa40" stop-opacity="0"/></radialGradient>
    <radialGradient id="shine" cx=".28" cy=".25" r=".82"><stop stop-color="#fff" stop-opacity=".48"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#020311" stop-opacity=".40"/></radialGradient>
    <linearGradient id="tail"><stop stop-color="#d8e5ff" stop-opacity="0"/><stop offset="1" stop-color="#eaf2ff" stop-opacity=".92"/></linearGradient>
    <clipPath id="avatar"><circle cx="0" cy="0" r="43"/></clipPath>
    </defs>`;
  function avatar(x,y,scale) {
    const uri=typeof d.avatar==="string"&&/^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(d.avatar)?d.avatar:null;
    return `<g transform="translate(${x} ${y}) scale(${scale})"><circle r="116" fill="url(#sunlight)"><animate attributeName="opacity" values=".70;1;.70" dur="6s" repeatCount="indefinite"/></circle><circle r="45" fill="#161828" stroke="#ffdf80" stroke-width="3"/>${uri?`<image x="-43" y="-43" width="86" height="86" xlink:href="${uri}" clip-path="url(#avatar)" preserveAspectRatio="xMidYMid slice"/>`:text(0,10,initials,{size:24,weight:700,anchor:"middle",fill:C.gold})}<circle r="45" fill="none" stroke="#ffdf80" stroke-width="2.5"/></g>`;
  }
  function sky(w,h,count,seed) {
    let z=seed;const rnd=()=>{z=(z*1664525+1013904223)>>>0;return z/4294967296;};
    let s="";
    for(let i=0;i<count;i++){const x=(10+rnd()*(w-20)).toFixed(1),y=(10+rnd()*(h-20)).toFixed(1),r=(.45+rnd()*.85).toFixed(1),o=(.18+rnd()*.42).toFixed(2);s+=`<circle cx="${x}" cy="${y}" r="${r}" fill="#c7d5ff" opacity="${o}">${i%5===0?`<animate attributeName="opacity" values="${o};.85;${o}" dur="${5+i%7}s" repeatCount="indefinite"/>`:""}</circle>`;}
    return s;
  }
  const cx=500,cy=255;
  let hero=svg(W,H,`${name} — developer solar system`,"Animated planets show language shares, moons represent public projects, and comets show recent repository pushes. Decorative background stars are not a statistic.")+defs+`<rect width="1000" height="520" rx="20" fill="url(#space)" stroke="${C.border}"/>`+sky(W,H,120,421);
  hero+=tag(32,39,`SOLAR SYSTEM · @${d.user.toUpperCase()}`)+text(968,39,`PUBLIC PROJECTS · ${num(repos.length)}  /  ★ ${num(stars)}`,{anchor:"end",size:12,mono:true,fill:C.muted});
  const orbitLangs=langs.slice(0,4);
  const tracks=[[122,76],[207,117],[301,158],[389,183]];
  for(let i=0;i<orbitLangs.length;i++){const[rx,ry]=tracks[i];hero+=`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="#8294ca" stroke-opacity=".17" stroke-dasharray="3 7"/>`;}
  hero+=avatar(cx,cy,1.02);
  for(let i=0;i<orbitLangs.length;i++){
    const [lang,amount]=orbitLangs[i], [rx,ry]=tracks[i], a=[.27,2.65,5.23,3.7][i],dx=rx*Math.cos(a),dy=ry*Math.sin(a),x=(cx+dx).toFixed(2),y=(cy+dy).toFixed(2),r=17+Math.min(10,pct(amount)*.18),col=getColor(lang),label=planetNames[lang]||short(lang,4);
    const linked=projects.filter(p=>p.language===lang).slice(0,2);
    hero+=`<g transform="translate(${x} ${y})"><g><animateMotion path="M 0 0 A ${rx} ${ry} 0 1 1 ${(-2*dx).toFixed(2)} ${(-2*dy).toFixed(2)} A ${rx} ${ry} 0 1 1 0 0" dur="${24+i*13}s" repeatCount="indefinite"/><title>${esc(lang)}: ${fmt(pct(amount))}%</title><circle r="${r}" fill="${col}" stroke="#b9c8ff" stroke-opacity=".40"/><circle r="${r}" fill="url(#shine)"/>${text(0,5,label,{anchor:"middle",size:label.length>3?10:13,weight:700,fill:"#fff"})}${text(0,r+18,`${short(lang,17)}  ${fmt(pct(amount))}%`,{anchor:"middle",size:12,weight:700,fill:C.text})}`;
    for(let j=0;j<linked.length;j++){const mr=r+9+j*5;hero+=`<g><animateTransform attributeName="transform" type="rotate" from="${j*150+25}" to="${j*150+385}" dur="${7+j*3}s" repeatCount="indefinite"/><circle cx="${mr}" cy="0" r="3.4" fill="#f6f1d9"><title>${esc(linked[j].name)}</title></circle></g>`;}
    hero+="</g></g>";
  }
  for(let i=0;i<pushes.length;i++){
    const r=pushes[i],x=i?695:50,y=i?94:81;
    hero+=`<g transform="translate(${x} ${y})"><g><animateTransform attributeName="transform" type="translate" values="0 0;16 8;0 0" dur="${8+i*3}s" repeatCount="indefinite"/><path d="M0 0 L76 19" stroke="url(#tail)" stroke-width="1.5"/><circle cx="76" cy="19" r="2.8" fill="#fff"/>${text(86,19,short(r.name,20),{mono:true,size:11,fill:C.text})}${text(86,34,`PUSH · ${r.pushed_at.slice(0,10)}`,{mono:true,size:9,fill:C.dim})}</g></g>`;
  }
  if(!orbitLangs.length)hero+=text(500,367,"No public language data yet",{anchor:"middle",fill:C.muted,size:14});
  hero+=text(32,487,"PLANETS / LANGUAGES  ·  MOONS / PROJECTS  ·  COMETS / LATEST PUSHES",{mono:true,size:11,fill:C.muted})+text(968,487,`SYNC ${d.asOf}`,{anchor:"end",mono:true,size:11,fill:C.dim})+"</svg>";

  const langH=Math.max(120,82+rows.length*34),projectRows=Math.max(1,Math.ceil(projects.length/2)),projectH=48+projectRows*148;
  const sunY=14,projectY=185,langY=projectY+projectH+14,logY=langY+langH+14,dh=logY+268;
  let dash=svg(W,dh,`${name} — solar system telemetry`,"Public profile, project cards, language byte distribution and 26 weeks of authored public project commits.")+defs+`<rect width="${W}" height="${dh}" rx="20" fill="#060813"/>`;
  dash+=panel(14,sunY,972,154)+tag(38,48,"01 / THE SUN")+text(38,82,short(name,38),{size:28,weight:700})+text(38,107,short(String(profile.bio||"Developer · Learning by building").replace(/\s+/g," "),94),{size:14,fill:C.muted})+text(38,137,`${num(repos.length)} PUBLIC PROJECTS    ·    ${num(stars)} STARS    ·    ${num(profile.followers)} FOLLOWERS`,{mono:true,size:12,fill:C.gold})+avatar(895,91,.74);
  dash+=tag(34,projectY+22,"02 / MOONS · SELECTED PUBLIC PROJECTS");
  function wrap(s,n,max=2){let out=[],line="";for(let w of String(s).split(/\s+/)){w=short(w,n);if(line&&line.length+w.length+1>n){out.push(line);line=w;}else line+=(line?" ":"")+w;}if(line)out.push(line);if(out.length>max){out=out.slice(0,max);out[max-1]=short(out[max-1]+"…",n);}return out;}
  if(!projects.length)dash+=panel(14,projectY+38,972,135)+text(500,projectY+110,"No public projects available yet",{anchor:"middle",fill:C.muted});
  for(let i=0;i<projects.length;i++){
    const r=projects[i],x=14+(i%2)*493,y=projectY+38+Math.floor(i/2)*148,col=getColor(r.language);
    dash+=panel(x,y,479,134)+tag(x+21,y+26,`MOON ${String(i+1).padStart(2,"0")}`)+text(x+21,y+53,short(r.name,33),{size:20,weight:700,mono:true});
    const desc=r.description||`${r.language||"Software"} project on GitHub.`;
    wrap(desc,56).forEach((line,j)=>{dash+=text(x+21,y+76+j*17,line,{size:13,fill:C.muted});});
    dash+=`<g transform="translate(${x+436} ${y+32})"><ellipse rx="20" ry="7" fill="none" stroke="${col}" transform="rotate(-18)"/><circle r="10" fill="${col}"/><circle r="10" fill="url(#shine)"/></g>`+text(x+21,y+119,`★ ${num(r.stargazers_count)}    FORKS ${num(r.forks_count)}    ${r.language||"—"}`,{mono:true,size:11,fill:col,weight:700});
  }
  dash+=panel(14,langY,972,langH)+tag(38,langY+32,"03 / PLANETS · LANGUAGE DISTRIBUTION")+text(963,langY+32,short(d.languageLabel||"GitHub language bytes",48),{anchor:"end",size:11,fill:C.dim});
  if(!rows.length)dash+=text(500,langY+79,"No public code language bytes available",{anchor:"middle",fill:C.muted,size:14});
  rows.forEach(([lang,v],i)=>{const y=langY+69+i*34,pc=pct(v),w=650*pc/100,col=getColor(lang);dash+=`<circle cx="47" cy="${y-5}" r="6" fill="${col}"/>`+text(61,y,short(lang,19),{size:13,weight:700})+`<rect x="230" y="${y-12}" width="650" height="12" rx="6" fill="#22283e"/><rect x="230" y="${y-12}" width="${w.toFixed(2)}" height="12" rx="6" fill="${col}"><animate attributeName="width" from="0" to="${w.toFixed(2)}" dur="1.2s" fill="freeze"/></rect>`+text(960,y,`${fmt(pc)}%`,{anchor:"end",size:13,mono:true,fill:C.muted});});
  const end=new Date(d.asOf+"T00:00:00Z"),start=new Date(end.getTime()-181*86400000),dates=Array.from({length:182},(_,i)=>new Date(start.getTime()+i*86400000).toISOString().slice(0,10)),counts=dates.map(k=>Number(d.counts?.[k]||0));
  const commits=counts.reduce((s,v)=>s+v,0),days=counts.filter(v=>v>0).length;let longest=0,streak=0;for(const c of counts){streak=c?streak+1:0;longest=Math.max(longest,streak);}
  const gridColors=["#1b2138","#394787","#5368c7","#8192ed","#c0caff"];
  const scale=n=>n===0?0:n===1?1:n<=3?2:n<=8?3:4;
  dash+=panel(14,logY,972,252)+tag(38,logY+32,"04 / ORBIT LOG · 26 WEEKS")+text(963,logY+32,`${dates[0]} — ${dates[181]} UTC`,{anchor:"end",size:11,mono:true,fill:C.dim});
  for(let i=0;i<dates.length;i++){const col=Math.floor(i/7),row=i%7,x=39+col*22,y=logY+57+row*22;dash+=`<rect x="${x}" y="${y}" width="17" height="17" rx="3" fill="${gridColors[scale(counts[i])]}"><title>${dates[i]}: ${counts[i]} authored public project commits</title></rect>`;}
  dash+=text(39,logY+226,"LESS",{size:10,mono:true,fill:C.muted});gridColors.forEach((c,i)=>{dash+=`<rect x="${81+i*17}" y="${logY+214}" width="13" height="13" rx="3" fill="${c}"/>`;});dash+=text(172,logY+226,"MORE",{size:10,mono:true,fill:C.muted});
  [[commits,"PUBLIC COMMITS"],[days,"ACTIVE DAYS"],[longest,"LONGEST STREAK (DAYS)"]].forEach(([n,l],i)=>{let y=logY+65+i*52;dash+=text(666,y,l,{mono:true,size:10,spacing:1,fill:C.muted})+text(666,y+25,num(n),{size:25,weight:700});});
  dash+=text(666,logY+226,"Own public projects · default branches",{size:11,fill:C.dim})+"</svg>";
  return {hero,dash,stats:{commits,days,longest,projects:repos.length,stars,languageCount:langs.length}};
}
if (require.main === module) {
  const fs = require("node:fs");
  const path = require("node:path");
  const data = JSON.parse(fs.readFileSync(0, "utf8"));
  const result = renderProfile(data);
  const assets = path.join(__dirname, "..", "assets");
  fs.mkdirSync(assets, {recursive:true});
  fs.writeFileSync(path.join(assets, "solar-system.svg"), result.hero + "\n");
  fs.writeFileSync(path.join(assets, "planets.svg"), result.dash + "\n");
  process.stdout.write(JSON.stringify(result.stats) + "\n");
}
module.exports = {renderProfile};
