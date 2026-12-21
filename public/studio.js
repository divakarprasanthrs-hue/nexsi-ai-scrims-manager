import {orderedNames,parseMatchPaste,matchTemplate,nextMatch,saveMatchRows,resetResults,restoreResults,resetTournament,restoreTournament} from './workflow.mjs';
import {setupView,entryView,previewRows,commandDashboard,locked,rosterList,studioScoreEditor} from './simple-ui.mjs';
import {recognizeImages} from './ocr-client.mjs';
import {defaultRules,normalize,parseTeams,similarity,score,standings,validateRows} from './core.mjs';
import {uid,demo} from './demo.mjs';
const paths={
 grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
 trophy:'<path d="M8 3h8v7a4 4 0 0 1-8 0zM8 5H4v2a4 4 0 0 0 4 4m8-6h4v2a4 4 0 0 1-4 4m-4 3v5m-5 2h10"/>',
 users:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m1-15a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 5v1"/>',
 image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m4 17 5-5 4 4 3-3 5 5"/>',
 layers:'<path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
 chart:'<path d="M4 20h17M7 17v-5m5 5V7m5 10V4"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
 sliders:'<path d="M4 6h10m4 0h2M4 12h3m4 0h9M4 18h10m4 0h2"/><circle cx="16" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="16" cy="18" r="2"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
 settings:'<circle cx="12" cy="12" r="4"/><path d="m10 3 4 0 1 3 3 1 3 3-2 3 1 4-4 1-3 3-3-2-4 1-1-4-3-3 2-3-1-4 4-1z"/>',
 plus:'<path d="M12 4v16M4 12h16"/>', spark:'<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>',
 arrow:'<path d="m9 5 7 7-7 7"/>', menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
 upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4"/>'
};
const icon=n=>'<span class="ico"><svg viewBox="0 0 24 24" aria-hidden="true">'+(paths[n]||paths.grid)+'</svg></span>';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nav=[['Tournament',[['Dashboard','grid'],['Tournaments','trophy'],['Tournament setup','sliders'],['Match entry','spark']]],['Results',[['Manual points','sliders'],['Overall standings','chart'],['Match history','clock'],['Point table studio','layers']]],['System',[['Settings','settings']]]];
let state;
try{state=JSON.parse(localStorage.getItem('nexsi-v1'));}catch{}
if(!state||!Array.isArray(state.tournaments)||!state.tournaments.length)state={tournaments:[{id:'workspace',name:'NEXIS Scrims Workspace',date:'',category:'Free Fire · Battle Royale',capacity:12,planned:6,status:'Upcoming',rules:defaultRules(),teams:[],matches:[],lobbies:[],uploads:[]}],active:'workspace',social:{discord:'',instagram:'https://www.instagram.com/nexisesp.in/',handle:'@nexisesp.in'},worker:''};
let page='Dashboard', exportMode='overall', exportMatch='', dimensions='1080x1080', customW=1080, customH=1080, review=null, lobbyReview=null;
for(const t of state.tournaments){
 if(t.id==='workspace'&&t.name==='NEXSI Scrims Workspace')t.name='NEXIS Scrims Workspace';
 if(t.demo&&t.name==='NEXSI Winter Scrims')t.name='NEXIS Winter Scrims';
 if(t.matches.length)t.planned=Math.max(Number(t.planned)||1,...t.matches.map(m=>Number(m.number)||1));
}
let setupNew=false, entryNumber=null, studioEditMatch='';const entryDrafts=new Map();
const active=()=>state.tournaments.find(t=>t.id===state.active)||state.tournaments[0];
function save(){try{localStorage.setItem('nexsi-v1',JSON.stringify(state));return true;}catch{toast('Storage full. Export a backup and remove large images.');return false;}}
let timer;function toast(s){const e=document.querySelector('#toast');e.textContent=s;e.style.display='block';clearTimeout(timer);timer=setTimeout(()=>e.style.display='none',3500);}
function commit(message){save();render();if(message)toast(message);}
function go(p,options={}){setupNew=!!options.new;entryNumber=options.number??null;page=p;document.querySelector('.sidebar')?.classList.remove('open');render();window.scrollTo(0,0);}
function button(label,action,cls='',ic=''){return '<button class="btn '+cls+'" data-action="'+action+'">'+(ic?icon(ic):'')+esc(label)+'</button>';}
function head(title,desc,actions=''){return '<div class="pagehead"><div><h1>'+esc(title)+'</h1><p class="sub">'+esc(desc)+'</p></div><div class="row">'+actions+'</div></div>';}
function initials(name){return name.split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase();}
function table(rows,limit=Infinity){
 if(!rows.length)return '<div class="empty"><div class="empty-icon">'+icon('chart')+'</div><b>Your leaderboard is ready</b><p>Register teams and confirm a match to populate standings.</p><div class="row" style="justify-content:center">'+button('Add teams','add-teams','primary','plus')+button('Explore sample','load-demo','','spark')+'</div></div>';
 return '<div class="tablewrap"><table><thead><tr><th>Rank</th><th>Team name</th><th>Win</th><th>K.P</th><th>P.P</th><th>T.P</th></tr></thead><tbody>'+rows.slice(0,limit).map((r,i)=>'<tr><td><span class="rank r'+(i+1)+'">'+(i+1)+'</span></td><td><div class="team">'+(r.logo?'<img class="teamlogo" src="'+esc(r.logo)+'" alt="">':'<span class="teamlogo">'+esc(initials(r.name))+'</span>')+esc(r.name)+'</div></td><td>'+r.wins+'</td><td>'+r.kp+'</td><td>'+r.pp+'</td><td class="points">'+r.tp+'</td></tr>').join('')+'</tbody></table></div>';
}
function dashboard(){
 const t=active(), ranks=standings(t.teams,t.matches,t.rules), kills=ranks.reduce((a,r)=>a+r.kills,0);
 const metrics=[['Registered teams',t.teams.length,'Team roster','users'],['Matches completed',t.matches.length,'of '+t.planned+' planned','layers'],['Leading team',t.matches.length&&ranks[0]?ranks[0].name:'—','Overall standings','trophy'],['Total kills',kills,'Across confirmed matches','target']];
 const actions=[['Create tournament','new-tournament','trophy'],['Add teams','add-teams','users'],['Upload lobby','lobby','image'],['Process match','process','spark'],['Export point table','studio','download']];
 return head('Dashboard','Your tournament workspace at a glance.',button('Switch tournament','switch','','layers'))+
 '<section class="hero"><img class="hero-logo" src="/nexis-logo.png" alt="NEXIS emblem"><div class="hero-text"><div class="eyebrow"><span class="dot"></span> Active tournament</div><h2>'+esc(t.name)+'</h2><p>'+esc(t.category)+' · '+esc(t.date||'Date not set')+'</p><span class="badge">'+esc(t.status)+'</span></div></section>'+
 '<div class="metrics">'+metrics.map(([l,v,s,i])=>'<div class="metric"><div class="metric-top">'+icon(i)+'</div><div class="label">'+esc(l)+'</div><strong title="'+esc(v)+'">'+esc(v)+'</strong><small>'+esc(s)+'</small></div>').join('')+'</div>'+
 '<div class="grid"><section class="panel"><div class="panelhead"><div><h2>Overall standings</h2><p>Leaderboard · '+t.matches.length+' confirmed matches</p></div><button class="linkbtn" data-action="standings">View all →</button></div>'+table(ranks,8)+'</section>'+
 '<section class="panel"><div class="panelhead"><div><h2>Quick actions</h2><p>Tournament tools</p></div></div><div class="actions">'+actions.map(([l,a,i])=>'<button class="action" data-action="'+a+'"><span class="action-icon">'+icon(i)+'</span><span>'+l+'</span><small>›</small></button>').join('')+'</div></section></div>'+
 '<section class="panel sectiongap"><div class="panelhead"><div><h2>Recent matches</h2><p>Confirmed match results</p></div><button class="linkbtn" data-action="history">History →</button></div>'+historyList(t.matches.slice().sort((a,b)=>b.number-a.number).slice(0,3),true)+'</section>';
}
function historyList(matches,compact=false){
 if(!matches.length)return '<div class="empty">No confirmed matches yet.</div>';
 const t=active();
 return '<div class="pad cards">'+matches.map(m=>{const winner=standings(t.teams,m?[m]:[],t.rules)[0];return '<div class="item row between"><div><b>Match '+m.number+'</b><div class="muted">'+esc(m.date)+' · '+m.rows.length+' teams · '+esc(winner?.name||'—')+'</div></div><div class="row"><button class="btn" data-action="view-match" data-id="'+esc(m.id)+'">View</button>'+(!compact?'<button class="btn" data-action="edit-match" data-id="'+esc(m.id)+'">Edit</button><button class="btn danger" data-action="delete-match" data-id="'+esc(m.id)+'">Delete</button>':'')+'</div></div>';}).join('')+'</div>';
}
function render(){
 const t=active();
 document.querySelector('#app').innerHTML='<div class="shell"><aside class="sidebar"><div class="brand"><a href="/welcome.html" title="NEXIS home"><img src="/nexis-logo.png" alt="NEXIS home"></a><div><strong>NEXIS</strong><small>ESPORTS</small></div></div><nav class="nav">'+nav.map(([g,items])=>'<div class="group">'+g+'</div>'+items.map(([n,i])=>'<button class="'+(page===n?'active':'')+'" data-nav="'+esc(n)+'">'+icon(i)+esc(n)+'</button>').join('')).join('')+'</nav><div class="sidefoot">NEXIS ESPORTS<a href="'+esc(state.social.instagram)+'" target="_blank" rel="noopener">◎ '+esc(state.social.handle)+'</a><a href="'+esc(state.social.discord||'#')+'" target="_blank" rel="noopener">Discord · NEXIS ESPORTS</a></div></aside>'+
 '<main class="main"><header class="topbar"><div class="row"><button class="btn mobilemenu" data-action="menu" aria-label="Open navigation">'+icon('menu')+'</button><div class="crumb">Workspace <b>/ '+esc(page)+'</b></div></div><div class="topright"><span class="date">'+new Date().toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})+'</span><span class="avatar">N</span></div></header><div class="content">'+view(t)+'</div></main></div>';
}
function view(t){
 switch(page){
 case 'Dashboard':return commandDashboard(t,table);
 case 'Tournament setup':return setupView(t,setupNew);
 case 'Match entry':return entryView(t,entryNumber,entryDrafts.get(active().id+':'+(entryNumber||nextMatch(t)||Math.max(1,...t.matches.map(m=>m.number))))??null);
 case 'Tournaments':return head(page,'Select a tournament or create a new one.',button('New tournament','new-tournament','primary','plus'))+'<div class="cards">'+state.tournaments.map(x=>'<div class="panel pad row between"><div><h2>'+esc(x.name)+'</h2><p class="muted">'+x.teams.length+' teams · '+x.matches.length+' / '+x.planned+' matches</p></div><button class="btn" data-action="switch-to" data-id="'+esc(x.id)+'">'+(x.id===t.id?'Open active':'Switch')+'</button></div>').join('')+'</div>';
 case 'Overall standings':return head(page,'Cumulative results from all saved matches.',button('Export graphic','studio','primary','download'))+'<section class="panel">'+table(standings(t.teams,t.matches,t.rules))+'</section>';
 case 'Teams':return head(page,'Registered teams for '+t.name,button('Import / add teams','add-teams','primary','plus'))+'<div class="panel pad cards">'+(t.teams.length?t.teams.map((x,i)=>'<div class="item row between"><div class="team"><span class="teamlogo">'+esc(initials(x.name))+'</span>'+esc(x.name)+' <span class="pill">#'+(i+1)+'</span></div><div class="row"><button class="btn" data-action="edit-team" data-id="'+esc(x.id)+'">Edit roster</button><button class="btn danger" data-action="delete-team" data-id="'+esc(x.id)+'">Remove</button></div></div>').join(''):'<div class="empty">Add teams to start your tournament.</div>')+'</div>';
 case 'Standings':return head(page,'Cumulative scores for '+t.name,button('Open studio','studio','primary','layers'))+'<section class="panel"><div class="panelhead"><h2>Overall standings</h2></div>'+table(standings(t.teams,t.matches,t.rules))+'</section>';
 case 'Match history':return head(page,'Review or correct saved results.',button('Enter next match','process','primary','spark'))+'<section class="panel pad cards">'+(t.matches.length?t.matches.slice().sort((a,b)=>a.number-b.number).map(m=>'<div class="item row between"><div><b>Match '+m.number+'</b><p class="muted">'+esc(m.date||'')+' · '+m.rows.length+' teams</p></div><button class="btn" data-action="edit-match" data-id="'+esc(m.id)+'">Review / correct</button></div>').join(''):'<p class="muted">No matches saved yet.</p>')+'</section>';
 case 'Scoring rules':return rulesView(t);
 case 'Lobby analysis':return uploadView('lobby');
 case 'Match processing':return uploadView('match');
 case 'Point table studio':case 'Export center':return studioView();
 case 'Manual points':return head(page,'Change saved points, kills and wins for a match. Standings and the studio update when you save.',button('Open point table studio','studio','','layers'))+studioScoreEditor(t,studioEditMatch)+(t.matches.length?'':'<div class="panel pad sectiongap">'+button('Enter match results','process','primary','spark')+'</div>');
 case 'Settings':return settingsView();
 default:return dashboard();
 }
}
function rulesView(t){
 const tie=t.rules.tie||['kp','wins','best'];
 const tieFields=tie.map((v,i)=>'<label class="field">Tie-break '+(i+1)+'<select name="tie'+i+'">'+[['kp','Kill points'],['wins','Wins'],['best','Best placement']].map(([k,n])=>'<option value="'+k+'" '+(k===v?'selected':'')+'>'+n+'</option>').join('')+'</select></label>').join('');
 return head(page,'Configure scoring for '+t.name)+ '<form id="rules-form" class="panel pad"><div class="formgrid"><label class="field">Points per kill<input name="kill" type="number" min="0" step="0.1" required value="'+t.rules.kill+'"></label><label class="field">Placement points, in order<input name="placement" required value="'+esc(t.rules.placement.join(', '))+'"></label>'+tieFields+'</div><p class="muted">Separate placement values with commas. Changes recalculate all confirmed matches.</p><button class="btn primary">Save scoring rules</button></form>';
}
function uploadView(kind){
 return head(kind==='lobby'?'Lobby analysis':'Match processing',kind==='lobby'?'Review player names and confirm lobby slots.':'Extract screenshot text and verify results before confirming.')+
 '<form id="upload-form" data-kind="'+kind+'" class="panel pad"><label class="field">Screenshot images<input name="images" type="file" accept="image/*" multiple required></label><p class="muted">OCR runs locally in your browser. Review extracted text before confirming.</p><div class="row"><button class="btn primary">'+icon('spark')+'Analyze screenshots</button>'+button('Enter manually',kind==='lobby'?'manual-lobby':'process')+'</div><div id="upload-status" class="muted"></div></form>'+
 (kind==='lobby'&&active().lobbies.length?'<div class="panel pad sectiongap"><h2>Confirmed lobby mappings</h2>'+active().lobbies.map(l=>'<div class="item"><b>'+esc(l.team)+'</b> · Slot '+esc(l.slot)+'<p class="muted">'+esc(l.players.join(' · '))+'</p></div>').join('')+'</div>':'');
}
function settingsView(){
 return head('Settings','Manage social links and workspace backups.')+
 '<form id="settings-form" class="panel pad"><div class="formgrid"><label class="field full">Discord invite URL<input name="discord" type="url" placeholder="https://discord.gg/..." value="'+esc(state.social.discord)+'"></label><label class="field">Instagram profile URL<input name="instagram" type="url" required value="'+esc(state.social.instagram)+'"></label><label class="field">Instagram handle<input name="handle" required value="'+esc(state.social.handle)+'"></label></div><div class="dialogfoot"><button class="btn primary">Save settings</button></div></form>'+
 '<div class="panel pad sectiongap"><h2>Workspace backup</h2><p class="muted">Download or restore your locally stored tournaments.</p><div class="row">'+button('Download backup','backup','','download')+'<label class="btn">Restore backup<input id="restore" type="file" accept="application/json" hidden></label></div></div>';
}
function studioView(){
 const t=active();
 return head(page,'Design and export share-ready NEXIS standings.',button('Manual points','manual-points','primary','sliders'))+
 '<div class="grid"><div class="panel pad"><div class="row between"><div><h2 style="margin:0">Live preview</h2><p class="muted">Rendered from confirmed scores</p></div><span class="badge">NEXIS Studio</span></div><div class="preview"><canvas id="poster" style="width:100%;height:auto;display:block"></canvas></div></div>'+
 '<div class="panel pad"><h2>Export settings</h2><div class="cards"><label class="field">Standings<select id="mode" class="control"><option value="overall">Overall standings</option><option value="match">Match standings</option><option value="final">Final standings</option></select></label>'+
 '<label class="field">Match<select id="export-match" class="control"><option value="">Latest match</option>'+t.matches.slice().sort((a,b)=>b.number-a.number).map(m=>'<option value="'+esc(m.id)+'">Match '+m.number+'</option>').join('')+'</select></label>'+
 '<label class="field">Dimensions<select id="dimensions" class="control"><option>1080x1080</option><option>1080x1350</option><option>1920x1080</option><option value="custom">Custom</option></select></label>'+
 '<div class="formgrid"><label class="field">Width<input id="cw" type="number" min="600" max="5000" value="1080"></label><label class="field">Height<input id="ch" type="number" min="600" max="5000" value="1080"></label></div>'+
 '<label class="field">Format<select id="format" class="control"><option>PNG</option><option>JPG</option><option>PDF</option></select></label>' +button('Download graphic','download-poster','primary','download')+'</div></div></div>'+studioScoreEditor(t,studioEditMatch);
}
const terrainImage=new Image();terrainImage.src='/terrain.svg';terrainImage.onload=()=>{if(document.querySelector('#poster'))drawPoster();};
const logoImage=new Image();logoImage.src='/nexis-logo.png';logoImage.onload=()=>{if(document.querySelector('#poster'))drawPoster();};
function posterRows(){
 const t=active();
 if(exportMode==='match'){const m=t.matches.find(x=>x.id===exportMatch)||t.matches.slice().sort((a,b)=>b.number-a.number)[0];return m?standings(t.teams.filter(x=>m.rows.some(r=>r.teamId===x.id)),[m],t.rules):[];}
 return standings(t.teams,t.matches,t.rules);
}
function drawPoster(){
 const c=document.querySelector('#poster');if(!c)return;
 const [w,h]=dimensions==='custom'?[customW,customH]:dimensions.split('x').map(Number);
 c.width=w;c.height=h;
 const ctx=c.getContext('2d'), rows=posterRows(),t=active(),s=w/1080,H=h/s;
 ctx.scale(s,s);
 const g=ctx.createLinearGradient(0,0,1080,H);g.addColorStop(0,'#382614');g.addColorStop(.45,'#151117');g.addColorStop(1,'#0b0d13');ctx.fillStyle=g;ctx.fillRect(0,0,1080,H);
 if(terrainImage.complete&&terrainImage.naturalWidth){ctx.save();ctx.globalAlpha=.45;ctx.drawImage(terrainImage,390,0,680,H);ctx.restore();}
 ctx.save();ctx.strokeStyle='#b78a4955';ctx.lineWidth=2;
 for(let n=0;n<14;n++){ctx.beginPath();ctx.moveTo(500+n*42,0);ctx.lineTo(750+n*42,H);ctx.stroke();}ctx.restore();
 ctx.strokeStyle='#c69a58';ctx.lineWidth=5;ctx.strokeRect(12,12,1056,H-24);
 if(logoImage.complete&&logoImage.naturalWidth){ctx.save();ctx.globalCompositeOperation='screen';ctx.drawImage(logoImage,35,28,140,140);ctx.restore();}
 ctx.fillStyle='#f3d398';ctx.font='bold 34px Arial';ctx.fillText('NEXIS ESPORTS',190,75);
 ctx.fillStyle='#fff0cf';ctx.font='bold 32px Arial';ctx.fillText(exportMode==='match'?'MATCH STANDINGS':exportMode==='final'?'FINAL STANDINGS':'OVERALL STANDINGS',190,119);
 ctx.font='20px Arial';ctx.fillStyle='#d8b981';ctx.fillText(t.name+'  |  '+(t.date||''),190,151,840);
 const top=185,bottom=H-85, rowH=Math.min(65,(bottom-top-42)/Math.max(1,rows.length));
 if(rowH<18){ctx.fillStyle='#fff';ctx.font='24px Arial';ctx.fillText('Use a taller dimension to fit all teams.',40,240);return;}
 const xs=[35,130,570,700,820,940,1045],headers=['RANK','TEAM NAME','WIN','K.P','P.P','T.P'];
 ctx.fillStyle='#362615';ctx.fillRect(35,top,1010,42);
 ctx.font='bold 19px Arial';ctx.fillStyle='#f6d18f';headers.forEach((v,i)=>ctx.fillText(v,xs[i]+8,top+28));
 rows.forEach((r,i)=>{
  const y=top+42+i*rowH;ctx.fillStyle=['#f2d08a','#d9d9d7','#d7a17a'][i]||'#f2e5cb';ctx.fillRect(35,y,1010,rowH-2);
  ctx.fillStyle='#211a11';ctx.font='bold '+Math.min(24,rowH*.58)+'px Arial';const vals=[i+1,r.name,r.wins,r.kp,r.pp,r.tp];
  vals.forEach((v,j)=>ctx.fillText(String(v),xs[j]+8,y+rowH*.68,xs[j+1]-xs[j]-15));
 });
 ctx.fillStyle='#f1cf92';ctx.strokeStyle='#f1cf92';ctx.font='bold 22px Arial';ctx.textAlign='left';
 ctx.save();ctx.translate(215,H-57);ctx.fill(new Path2D('M4 4 Q12 0 18 4 L23 20 Q18 24 14 20 L16 17 Q11 19 7 17 L9 20 Q4 24 0 20 Z'));
 ctx.fillStyle='#211710';ctx.beginPath();ctx.arc(7,12,2,0,Math.PI*2);ctx.arc(16,12,2,0,Math.PI*2);ctx.fill();ctx.restore();
 ctx.fillText('NEXIS ESPORTS',250,H-38);
 ctx.lineWidth=2.5;ctx.beginPath();ctx.roundRect(520,H-58,22,22,6);ctx.stroke();ctx.beginPath();ctx.arc(531,H-47,5,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(537,H-53,1.5,0,Math.PI*2);ctx.fill();
 ctx.fillText(state.social.handle,555,H-38,460);
}
function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
function pdfFromJpeg(bytes,w,h){
 const enc=new TextEncoder(),parts=[],offsets=[0];let length=0;
 const add=x=>{const b=typeof x==='string'?enc.encode(x):x;parts.push(b);length+=b.length;};
 add('%PDF-1.4\n');const obj=(n,s)=>{offsets[n]=length;add(n+' 0 obj\n'+s+'\nendobj\n');};
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
 obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /XObject << /Im 4 0 R >> >> /Contents 5 0 R >>');
 offsets[4]=length;add('4 0 obj\n<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+bytes.length+' >>\nstream\n');add(bytes);add('\nendstream\nendobj\n');
 const stream='q '+w+' 0 0 '+h+' 0 0 cm /Im Do Q';obj(5,'<< /Length '+enc.encode(stream).length+' >>\nstream\n'+stream+'\nendstream');
 const x=length;add('xref\n0 6\n0000000000 65535 f \n');for(let i=1;i<=5;i++)add(String(offsets[i]).padStart(10,'0')+' 00000 n \n');add('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+x+'\n%%EOF');return new Blob(parts,{type:'application/pdf'});
}
async function exportPoster(){
 drawPoster();const c=document.querySelector('#poster'),f=document.querySelector('#format').value;
 if((posterRows().length&&((c.height/(c.width/1080)-312)/posterRows().length)<18)){toast('Choose a taller size to fit all teams.');return;}
 const blob=await new Promise(r=>c.toBlob(r,f==='PNG'?'image/png':'image/jpeg',.95));if(!blob){toast('Export failed.');return;}
 download(f==='PDF'?pdfFromJpeg(new Uint8Array(await blob.arrayBuffer()),c.width,c.height):blob,'nexis-standings.'+f.toLowerCase());toast('Graphic exported.');
}
const modal=document.querySelector('#modal');
function dialog(title,body,submit,handler,wide=false){
 modal.style.width=wide?'min(1000px,96vw)':'min(580px,94vw)';
 modal.innerHTML='<form id="dialog-form"><h2>'+esc(title)+'</h2>'+body+'<div class="dialogfoot"><button type="button" class="btn" data-action="close">Cancel</button><button class="btn primary" type="submit">'+esc(submit)+'</button></div><p id="form-error" class="danger" role="alert"></p></form>';
 modal.querySelector('form').onsubmit=async e=>{e.preventDefault();try{const result=await handler(new FormData(e.target),e.target);if(result!==false)modal.close();}catch(err){modal.querySelector('#form-error').textContent=err.message||'Unable to save.';}};
 if(!modal.open)modal.showModal();
}
function field(label,name,value='',type='text',extra=''){return '<label class="field">'+esc(label)+'<input type="'+type+'" name="'+name+'" value="'+esc(value)+'" '+extra+'></label>';}
function tournamentForm(id){
 const old=state.tournaments.find(t=>t.id===id), today=new Date().toISOString().slice(0,10);
 dialog(old?'Edit tournament':'Create tournament','<div class="formgrid">'+field('Tournament name','name',old?.name||'','text','required')+field('Date','date',old?.date||today,'date','required')+field('Category','category',old?.category||'Free Fire · Battle Royale','text','required')+field('Team capacity','capacity',old?.capacity||12,'number','min="1" max="100" required')+field('Planned matches','planned',old?.planned||6,'number','min="1" required')+'<label class="field">Status<select name="status">'+['Upcoming','Active','Completed'].map(s=>'<option '+(old?.status===s?'selected':'')+'>'+s+'</option>').join('')+'</select></label><label class="field">Tournament logo<input type="file" name="logo" accept="image/*"></label></div>',old?'Save changes':'Create tournament',async fd=>{
 const data={name:fd.get('name').trim(),date:fd.get('date'),category:fd.get('category').trim(),capacity:Number(fd.get('capacity')),planned:Number(fd.get('planned')),status:fd.get('status')};
 if(!data.name||!data.category)throw Error('Enter a name and category.');
 const logo=await imageData(fd.get('logo'));if(logo)data.logo=logo;
 if(old)Object.assign(old,data);else{const t={id:uid(),...data,rules:defaultRules(),teams:[],matches:[],lobbies:[],uploads:[]};state.tournaments.push(t);state.active=t.id;}
 page='Dashboard';commit(old?'Tournament updated.':'Tournament created.');
 });
}
function addTeams(){
 const t=active();
 dialog('Import teams','<div class="cards"><label class="field">Team names, one per line<textarea name="names" required placeholder="NEXIS ESPORTS&#10;TAMIL KINGS"></textarea></label><label class="field">CSV file (team name in first column, players in remaining columns)<input type="file" name="csv" accept=".csv,text/csv"></label><p class="muted">Duplicates are skipped. '+t.teams.length+' of '+t.capacity+' team slots are filled.</p></div>','Import teams',async fd=>{
 let txt=fd.get('names');const file=fd.get('csv');let csv=[];
 if(file?.size){csv=(await file.text()).split(/\r?\n/).filter(Boolean).map(parseCSV);if(csv[0]&&/^(team|team name|name)$/i.test(csv[0][0]))csv.shift();}
 const parsed=parseTeams([txt,...csv.map(r=>r[0])].join('\n'),t.teams.map(x=>x.name));
 if(!parsed.names.length)throw Error('No new team names found.');
 if(t.teams.length+parsed.names.length>t.capacity)throw Error('Import exceeds tournament capacity.');
 for(const name of parsed.names){const row=csv.find(r=>normalize(r[0])===normalize(name));t.teams.push({id:uid(),name,players:row?row.slice(1).filter(Boolean):[],logo:''});}
 commit(parsed.names.length+' teams added'+(parsed.duplicates.length?' · '+parsed.duplicates.length+' duplicates skipped.':'.'));
 });
 modal.querySelector('[name=csv]').onchange=()=>{const n=modal.querySelector('[name=names]');n.required=!modal.querySelector('[name=csv]').files.length;};
}
function parseCSV(line){return (line.match(/("(?:[^"]|"")*"|[^,]*)(,|$)/g)||[]).map(s=>s.replace(/,$/,'').trim().replace(/^"|"$/g,'').replace(/""/g,'"')).filter((x,i,a)=>x||i<a.length-1);}
async function imageData(file){
 if(!file?.size)return '';
 const bmp=await createImageBitmap(file),c=document.createElement('canvas'),scale=Math.min(1,160/Math.max(bmp.width,bmp.height));c.width=bmp.width*scale;c.height=bmp.height*scale;c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);bmp.close();return c.toDataURL('image/png');
}
function editTeam(id){
 const t=active(),team=t.teams.find(x=>x.id===id);if(!team)return;
 dialog('Edit team','<div class="cards">'+field('Team name','name',team.name,'text','required')+'<label class="field">Player names, one per line<textarea name="players">'+esc(team.players.join('\n'))+'</textarea></label><label class="field">Team logo<input type="file" name="logo" accept="image/*"></label></div>','Save team',async fd=>{
 const name=fd.get('name').trim();if(!name||t.teams.some(x=>x.id!==id&&normalize(x.name)===normalize(name)))throw Error('Team name is empty or duplicated.');
 const players=parseTeams(fd.get('players')).names;const logo=await imageData(fd.get('logo'));
 Object.assign(team,{name,players,logo:logo||team.logo});commit('Team updated.');
 });
}
function confirmAction(title,desc,fn){
 dialog(title,'<p class="muted">'+esc(desc)+'</p>','Confirm',()=>{fn();commit('Changes saved.');});
}
function matchForm(id,seed=[]){
 const t=active(),old=t.matches.find(m=>m.id===id);
 if(!t.teams.length){toast('Register teams first.');go('Teams');return;}
 const number=old?.number||Math.max(0,...t.matches.map(m=>m.number))+1;
 const existing=old?.rows||seed;
 const rows=t.teams.map((team,i)=>{const r=existing.find(x=>x.teamId===team.id);return {team,r:r||{place:i+1,kills:0,bonus:0,penalty:0},included:old?!!r:seed.length?!!r:true};});
 const body='<div class="formgrid">'+field('Match number','number',number,'number','min="1" required')+field('Date','date',old?.date||new Date().toISOString().slice(0,10),'date','required')+'</div><p class="muted">Select participating teams and verify placement and kills. Bonuses and penalties are added to the total.</p>'+
 '<div class="tablewrap"><table><thead><tr><th>Use</th><th>Team</th><th>Place</th><th>Kills</th><th>Bonus</th><th>Penalty</th></tr></thead><tbody>'+rows.map(({team,r,included},i)=>'<tr><td><input type="checkbox" name="use'+i+'" '+(included?'checked':'')+'></td><td>'+esc(team.name)+'</td>'+['place','kills','bonus','penalty'].map(k=>'<td><input class="control" style="width:75px" name="'+k+i+'" type="number" min="'+(k==='place'?1:0)+'" step="'+(['bonus','penalty'].includes(k)?'0.1':'1')+'" value="'+(k==='place'&&r[k]===''?'':Number(r[k]||0))+'" required></td>').join('')+'</tr>').join('')+'</tbody></table></div>'+
 '<details class="sectiongap"><summary>Player statistics</summary><p class="muted">Optional. Enter one player per line as name: kills. Team totals update from these entries.</p>'+rows.map(({team,r},i)=>'<label class="field">'+esc(team.name)+'<textarea name="players'+i+'" style="min-height:48px">'+esc((r.players||[]).map(p=>p.name+': '+p.kills).join('\n'))+'</textarea></label>').join('')+'</details>'+
 '<label class="field"><span><input type="checkbox" name="verified" required> I have verified these results.</span></label>';
 dialog(old?'Correct match '+number:'Confirm match results',body,'Save confirmed match',fd=>{
 const n=Number(fd.get('number'));if(t.matches.some(m=>m.number===n&&m.id!==id))throw Error('This match number already exists. Edit it from match history.');
 const result=rows.flatMap(({team},i)=>fd.has('use'+i)?[{teamId:team.id,place:Number(fd.get('place'+i)),kills:Number(fd.get('kills'+i)),bonus:Number(fd.get('bonus'+i)),penalty:Number(fd.get('penalty'+i)),players:String(fd.get('players'+i)||'').split(/\r?\n/).filter(x=>x.trim()).map(line=>{const m=line.match(/^(.+):\s*(\d+)\s*$/);if(!m)throw Error('Use name: kills for player statistics.');return {name:m[1].trim(),kills:Number(m[2])};})}]:[]);
 const seenPlayers=new Set();
 for(const r of result){for(const p of r.players){const key=normalize(p.name);if(seenPlayers.has(key))throw Error('A player appears more than once.');seenPlayers.add(key);}if(r.players.length&&r.players.reduce((sum,p)=>sum+p.kills,0)!==r.kills)throw Error('Player kills must equal the team kill total.');}
 const err=validateRows(result,t.teams,t.rules);if(err)throw Error(err);
 if(old)Object.assign(old,{number:n,date:fd.get('date'),rows:result});else t.matches.push({id:uid(),number:n,date:fd.get('date'),rows:result});
 page='Standings';commit('Match confirmed. Standings recalculated.');
 },true);
}
function lobbyForm(lines=[]){
 const t=active();
 if(!t.teams.length){toast('Register teams first.');go('Teams');return;}
 const initial=lines.length?lines:[{slot:1,teamId:'',players:['']}];
 const block=(l,i)=>{
 const options=t.teams.map(x=>'<option value="'+esc(x.id)+'" '+(x.id===l.teamId?'selected':'')+'>'+esc(x.name)+'</option>').join('');
 return '<div class="item cards">'+field('Lobby slot','slot'+i,l.slot,'number','min="1" required')+'<label class="field">Team<select name="team'+i+'" required class="control"><option value="">Select team</option>'+options+'</select></label><label class="field">Players, one per line<textarea name="players'+i+'" required>'+esc(l.players.join('\n'))+'</textarea></label></div>';
 };
 dialog('Review lobby mapping','<p class="muted">Confirm each slot and team. Uncertain names require manual selection.</p><div id="lobby-blocks" class="cards">'+initial.map(block).join('')+'</div><button type="button" class="btn sectiongap" id="add-slot">Add slot</button>','Confirm mapping',(fd,form)=>{
 const count=form.querySelectorAll('#lobby-blocks .item').length,slots=new Set(),teams=new Set(),records=[];
 for(let i=0;i<count;i++){const slot=Number(fd.get('slot'+i)),teamId=fd.get('team'+i),players=parseTeams(fd.get('players'+i)).names;if(slots.has(slot)||teams.has(teamId)||!players.length)throw Error('Use unique slots and teams with at least one player.');slots.add(slot);teams.add(teamId);records.push({slot,teamId,team:t.teams.find(x=>x.id===teamId)?.name||'',players});}
 t.lobbies=records;commit('Lobby mapping confirmed.');
 },true);
 let count=initial.length;modal.querySelector('#add-slot').onclick=()=>{modal.querySelector('#lobby-blocks').insertAdjacentHTML('beforeend',block({slot:count+1,teamId:'',players:['']},count));count++;};
}
async function analyze(form){
 const files=[...form.elements.images.files],kind=form.dataset.kind,status=document.querySelector('#upload-status');
 if(!files.length)return;
 status.textContent='Loading OCR…';form.querySelector('button').disabled=true;
 try{
  const results=await recognizeImages(files,(index,total,stage,progress)=>{
   const percent=Number.isFinite(progress)?' · '+Math.round(progress*100)+'%':'';
   status.textContent='Image '+Math.min(index+1,total)+' of '+total+' · '+stage+percent;
  });
  const lines=results.flatMap(r=>r.lines||[]),t=active();
  const previews=await Promise.all(files.map(file=>new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);})));
  dialog('Review extracted text','<p class="muted">Review OCR text before continuing. Each line can be corrected. For match results, use one "player name: kills" line per player.</p><div class="cards">'+results.map(r=>'<div class="item"><b>'+esc(r.file)+'</b><p class="muted">'+(r.lines||[]).length+' lines detected</p><img class="shot" src="'+previews[results.indexOf(r)]+'" alt="Uploaded screenshot"></div>').join('')+'</div><label class="field sectiongap">Extracted lines<textarea name="text" style="min-height:220px">'+esc(lines.map(l=>l.text).join('\n'))+'</textarea></label>','Continue review',fd=>{
   const text=fd.get('text').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
   if(kind==='lobby'){
    const groups=new Map();
    for(const name of [...new Set(text)]){
     const candidates=t.teams.flatMap(team=>team.players.map(p=>({team,confidence:similarity(name,p)}))).sort((a,b)=>b.confidence-a.confidence);
     const best=candidates[0], second=candidates.find(c=>c.team.id!==best?.team.id);
     if(best&&best.confidence>=.88&&(!second||best.confidence-second.confidence>=.12)){const k=best.team.id;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(name);}
     else{if(!groups.has(''))groups.set('',[]);groups.get('').push(name);}
    }
    const records=[...groups].map(([teamId,players],i)=>({slot:i+1,teamId,players}));
    modal.close();lobbyForm(records.length?records:[]);
   }else{
    const found=new Map(),placements=new Map();
    let currentTeam='';
    for(const line of text){
     const header=t.teams.find(team=>normalize(team.name)===normalize(line));
     if(header){currentTeam=header.id;continue;}
     const place=line.match(/(?:placement|place|rank|#)\s*[:=-]?\s*(\d+)/i);
     if(place&&currentTeam){placements.set(currentTeam,Number(place[1]));continue;}
     const m=line.match(/^(.*?)\s*[:|=-]\s*(\d+)\s*(?:kills?)?$/i)||line.match(/^(.*?)\s+(\d+)\s*kills?$/i);
     if(!m)continue;
     const name=normalize(m[1]),kill=Number(m[2]), candidates=t.teams.flatMap(team=>[team.name,...team.players,...t.lobbies.filter(l=>l.teamId===team.id).flatMap(l=>l.players)].map(p=>({team,confidence:similarity(name,p)}))).sort((a,b)=>b.confidence-a.confidence);
     if(candidates[0]?.confidence>=.88&&(!candidates.find(c=>c.team.id!==candidates[0].team.id)||candidates[0].confidence-candidates.find(c=>c.team.id!==candidates[0].team.id).confidence>=.12)){const key=candidates[0].team.id+':'+name;if(!found.has(key))found.set(key,{teamId:candidates[0].team.id,kills:kill,name:m[1].trim()});}
    }
    const sums=new Map();for(const r of found.values()){if(!sums.has(r.teamId))sums.set(r.teamId,[]);sums.get(r.teamId).push({name:r.name,kills:r.kills});}
    const seed=[...sums].map(([teamId,players])=>({teamId,players,kills:players.reduce((a,p)=>a+p.kills,0),place:placements.get(teamId)||'',bonus:0,penalty:0}));
    if(!seed.length)toast('No player scores matched. Enter the results manually.');
    modal.close();matchForm(undefined,seed);
   }
   return false;
  },true);
 }catch(e){status.textContent='OCR failed: '+(e.message||String(e))+'. Try refreshing or enter results manually.';}
 finally{form.querySelector('button').disabled=false;}
}
document.addEventListener('click',e=>{
 const n=e.target.closest('[data-nav]');if(n){go(n.dataset.nav);return;}
 const b=e.target.closest('[data-action]');if(!b)return;
 const a=b.dataset.action,id=b.dataset.id,t=active();
 switch(a){
 case 'menu':document.querySelector('.sidebar').classList.toggle('open');break;
 case 'close':modal.close();break;
 case 'load-demo':if(!state.tournaments.some(x=>x.id==='demo'))state.tournaments.push(demo());state.active='demo';page='Dashboard';commit('Sample workspace opened.');break;
 case 'new-tournament':go('Tournament setup',{new:true});break;
 case 'setup':go('Tournament setup');break;
 case 'fill-template':{const box=document.querySelector('#entry-text');if(box){box.value=matchTemplate(t.teams,[],t.rules);box.dispatchEvent(new Event('input',{bubbles:true}));}break;}
 case 'clear-entry':{const box=document.querySelector('#entry-text');if(box){box.value='';box.dispatchEvent(new Event('input',{bubbles:true}));}break;}
 case 'edit-tournament':tournamentForm(id);break;
 case 'switch':go('Tournaments');break;
 case 'switch-to':state.active=id;setupNew=false;entryNumber=null;page='Dashboard';commit('Tournament switched.');break;
 case 'manual-points':go('Manual points');break;
 case 'reset-active-tournament':{
  confirmAction('Reset tournament','Reset '+t.name+'? This clears its teams, matches, points and lobby data, and unlocks setup. The name, planned match count and scoring rules stay. You can restore the previous tournament from the dashboard.',()=>{
   resetTournament(t);studioEditMatch='';entryNumber=null;exportMatch='';
   for(const key of entryDrafts.keys())if(key.startsWith(t.id+':'))entryDrafts.delete(key);
   page='Dashboard';
  });break;
 }
 case 'restore-tournament':{
  if(!t.tournamentResetBackup)break;
  confirmAction('Restore tournament','Restore the previous tournament? The current tournament state will be kept as the next restore backup.',()=>{
   restoreTournament(t);studioEditMatch='';entryNumber=null;exportMatch='';
   for(const key of entryDrafts.keys())if(key.startsWith(t.id+':'))entryDrafts.delete(key);
   page='Dashboard';
  });break;
 }
 case 'reset-scores':{
  if(!t.matches.length)break;
  confirmAction('Reset tournament scores','Clear all '+t.matches.length+' saved matches for '+t.name+'? The roster and planned match count will stay. '+(t.scoreResetBackup?'This replaces the previous reset backup. ':'')+'You can restore this reset from the dashboard.',()=>{
   resetResults(t);for(const key of entryDrafts.keys())if(key.startsWith(t.id+':'))entryDrafts.delete(key);
  });break;
 }
 case 'restore-scores':{
  if(!t.scoreResetBackup)break;
  confirmAction('Restore reset scores','Restore the scores from the last reset? '+(t.matches.length?'Your current matches will become the restore backup, so you can switch back.':'The roster and match plan will stay unchanged.'),()=>{
   restoreResults(t);for(const key of entryDrafts.keys())if(key.startsWith(t.id+':'))entryDrafts.delete(key);
  });break;
 }
 case 'reset-tournament':{const x=state.tournaments.find(z=>z.id===id);if(x)confirmAction('Reset matches','Delete all confirmed matches for '+x.name+'? This cannot be undone.',()=>{x.matches=[];});break;}
 case 'add-teams':go('Tournament setup');break;
 case 'edit-team':editTeam(id);break;
 case 'delete-team':if(t.matches.some(m=>m.rows.some(r=>r.teamId===id))){toast('Remove this team’s match results before removing the team.');break;}confirmAction('Remove team','Remove this team from the tournament?',()=>{t.teams=t.teams.filter(x=>x.id!==id);t.lobbies=t.lobbies.filter(x=>x.teamId!==id);});break;
 case 'lobby':go('Lobby analysis');break;
 case 'manual-lobby':lobbyForm();break;
 case 'process':go(locked(t)?'Match entry':'Tournament setup');break;
 case 'edit-match':{const m=t.matches.find(x=>x.id===id);if(m)go('Match entry',{number:m.number});break;}
 case 'delete-match':confirmAction('Delete match','Delete this match and recalculate overall standings?',()=>{t.matches=t.matches.filter(m=>m.id!==id);});break;
 case 'view-match':{const m=t.matches.find(x=>x.id===id);if(!m)break;dialog('Match '+m.number,table(standings(t.teams.filter(x=>m.rows.some(r=>r.teamId===x.id)),[m],t.rules)),'Done',()=>{},true);break;}
 case 'standings':go('Overall standings');break;
 case 'history':go('Match history');break;
 case 'studio':go('Point table studio');break;
 case 'download-poster':exportPoster().catch(()=>toast('Could not export graphic.'));break;
 case 'backup':download(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),'nexis-workspace.json');break;
 }
});

function updateSetupPreview(){
 const box=document.querySelector('#setup-teams');if(!box)return;
 const count=document.querySelector('#team-count'),preview=document.querySelector('#roster-preview'),error=document.querySelector('#setup-error');
 try {
  const names=orderedNames(box.value);
  count.textContent=names.length+' teams';
  preview.innerHTML=names.length?rosterList(names.map(name=>({name}))):'';
  error.textContent='';
 } catch(err){count.textContent='Check shortlist';preview.innerHTML='';error.textContent=err.message;}
}
function updateEntryPreview(showError=false){
 const box=document.querySelector('#entry-text');if(!box)return;
 const preview=document.querySelector('#entry-preview'),error=document.querySelector('#entry-error');
 try{
  const rows=parseMatchPaste(box.value,active().teams,active().rules);
  preview.innerHTML='<h3>Results preview</h3>'+previewRows(rows,active());error.textContent='';
 }catch(err){preview.innerHTML='';error.textContent=showError?err.message:'Complete every team line to preview results.';}
}
function submitSetup(form,submitter){
 const fd=new FormData(form),intent=submitter?.value||'start',t=active();
 try{
  if(!setupNew&&locked(t))throw Error('This tournament is already started. Create a new tournament to change the roster.');
  const names=orderedNames(fd.get('teams')),planned=Number(fd.get('planned')),kill=Number(fd.get('kill')),name=String(fd.get('name')).trim();
  if(!name||!names.length||!Number.isInteger(planned)||planned<1||planned>1000||!Number.isFinite(kill)||kill<0)throw Error('Enter a name, valid match count, and at least one team.');
  if(names.length>100)throw Error('Use at most 100 teams.');
  const target=setupNew?{id:uid(),teams:[],matches:[],lobbies:[],uploads:[],rules:defaultRules()}:t;
  const prior=new Map(target.teams.map(team=>[normalize(orderedNames(team.name)[0]||team.name),team]));
  target.teams=names.map(n=>({...prior.get(normalize(n)),id:prior.get(normalize(n))?.id||uid(),name:n,players:prior.get(normalize(n))?.players||[],logo:prior.get(normalize(n))?.logo||''}));
  Object.assign(target,{name,date:fd.get('date'),planned,capacity:Math.max(12,names.length),category:target.category||'Free Fire · Battle Royale',status:intent==='start'?'Active':'Upcoming',workflowLocked:intent==='start',rules:{...target.rules,kill}});
  if(setupNew){state.tournaments.push(target);state.active=target.id;}
  setupNew=false;entryNumber=null;
  page=intent==='start'?'Match entry':'Dashboard';commit(intent==='start'?'Tournament started. Enter match 1.':'Draft saved.');
 }catch(err){document.querySelector('#setup-error').textContent=err.message;}
}
function submitEntry(form){
 const t=active(),number=Number(form.dataset.number),box=form.elements.results;
 try{
  if(!locked(t))throw Error('Start the tournament first.');
  const old=t.matches.find(m=>m.number===number);
  if(!old&&number!==nextMatch(t))throw Error('Save the next match in sequence.');
  if(number<1||number>t.planned)throw Error('Match exceeds the planned count.');
  const rows=parseMatchPaste(box.value,t.teams,t.rules);
  const data={number,date:old?.date||new Date().toISOString().slice(0,10),rows};
  if(old)Object.assign(old,data);else t.matches.push({id:uid(),...data});
  entryDrafts.delete(t.id+':'+number);
  const next=nextMatch(t);entryNumber=null;page=next?'Match entry':'Overall standings';
  commit(old?'Correction saved. Standings updated.':next?'Match saved. Ready for match '+next+'.':'Tournament complete. Final standings updated.');
 }catch(err){document.querySelector('#entry-error').textContent=err.message;}
}
document.addEventListener('submit',e=>{
 const f=e.target;if(f.id==='dialog-form')return;
 if(f.id==='setup-form'){e.preventDefault();submitSetup(f,e.submitter);return;}
 if(f.id==='entry-form'){e.preventDefault();submitEntry(f);return;}
 if(f.id==='studio-score-form'){
  e.preventDefault();const t=active(),match=t.matches.find(m=>m.id===f.dataset.id),error=document.querySelector('#studio-score-error');
  try{
   if(!match)throw Error('Select a saved match.');
   const teams=t.teams.filter(team=>match.rows.some(r=>r.teamId===team.id)),fd=new FormData(f);
   const text=teams.map((team,i)=>[fd.get('points'+i),fd.get('kills'+i),fd.has('win'+i)?1:0].join(', ')).join('\n');
   const rows=parseMatchPaste(text,teams,t.rules);
   saveMatchRows(t,match.number,rows);entryDrafts.delete(t.id+':'+match.number);
   studioEditMatch=match.id;if(exportMode==='match')exportMatch=match.id;
   commit('Scores saved. Studio and standings updated.');
  }catch(err){error.textContent=err.message;}
  return;
 }
 if(f.id==='upload-form'){e.preventDefault();analyze(f);return;}
 if(f.id==='rules-form'){e.preventDefault();const fd=new FormData(f),p=String(fd.get('placement')).split(',').map(x=>Number(x.trim())),k=Number(fd.get('kill'));if(!p.length||p.some(x=>!Number.isFinite(x)||x<0)||!Number.isFinite(k)||k<0){toast('Enter nonnegative scoring values.');return;}const tie=[0,1,2].map(i=>fd.get('tie'+i));if(new Set(tie).size!==3){toast('Choose each tie-break once.');return;}active().rules={kill:k,placement:p,tie};commit('Scoring saved and standings recalculated.');}
 if(f.id==='settings-form'){e.preventDefault();const fd=new FormData(f);state.social={discord:fd.get('discord'),instagram:fd.get('instagram'),handle:fd.get('handle')};commit('Settings saved.');}
});
document.addEventListener('input',e=>{
 const el=e.target;
 if(el.id==='setup-teams'){updateSetupPreview();return;}
 if(el.id==='entry-text'){const n=Number(document.querySelector('#entry-form').dataset.number);entryDrafts.set(active().id+':'+n,el.value);updateEntryPreview();return;}
 const m=el.name?.match(/^players(\d+)$/);
 if(!m||!el.closest('#dialog-form'))return;
 const form=el.closest('form'),lines=el.value.split(/\r?\n/).filter(x=>x.trim());
 const values=lines.map(x=>x.match(/^(.+):\s*(\d+)\s*$/));
 if(values.every(Boolean)){const kills=form.elements['kills'+m[1]];if(kills)kills.value=values.reduce((sum,x)=>sum+Number(x[2]),0);}
});
document.addEventListener('change',async e=>{
 const el=e.target;
 if(el.id==='entry-number'){go('Match entry',{number:Number(el.value)});return;}
 if(el.id==='studio-score-match'){studioEditMatch=el.value;render();return;}
 if(el.id==='mode'){exportMode=el.value;drawPoster();}
 if(el.id==='export-match'){exportMatch=el.value;drawPoster();}
 if(el.id==='dimensions'){dimensions=el.value;drawPoster();}
 if(el.id==='cw'||el.id==='ch'){customW=Math.max(600,Math.min(5000,Number(document.querySelector('#cw').value)||1080));customH=Math.max(600,Math.min(5000,Number(document.querySelector('#ch').value)||1080));if(dimensions==='custom')drawPoster();}
 if(el.id==='restore'&&el.files[0]){
  try{const data=JSON.parse(await el.files[0].text());if(!Array.isArray(data.tournaments)||!data.tournaments.length||!data.social||data.tournaments.some(t=>!Array.isArray(t.teams)||!Array.isArray(t.matches)||!t.rules||!Array.isArray(t.lobbies)))throw Error();confirmAction('Restore workspace','Replace the current local workspace with this backup?',()=>{state=data;page='Dashboard';});}catch{toast('This file is not a valid NEXIS backup.');}
 }
});
const originalRender=render;
render=function(){originalRender();updateSetupPreview();updateEntryPreview();if(document.querySelector('#poster')){document.querySelector('#mode').value=exportMode;document.querySelector('#export-match').value=exportMatch;document.querySelector('#dimensions').value=dimensions;document.querySelector('#cw').value=customW;document.querySelector('#ch').value=customH;drawPoster();}};
render();

