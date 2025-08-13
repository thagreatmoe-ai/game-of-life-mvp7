// Utility
const $ = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));
const todayKey = () => new Date().toISOString().slice(0,10);
const uid = () => Math.random().toString(36).slice(2,10);

function save(){ localStorage.setItem('gol3', JSON.stringify(state)); }
function load(){ try{ return JSON.parse(localStorage.getItem('gol3')||'{}'); }catch(e){ return {}; } }

const DEFAULT_LEVELS = [200,300,400,500,600,800,1000,1200,1400,1600,1900,2200,2500,2800,3100,3500,3900,4300,4700,5100];

const defaultState = {
  user:{ name:'Mohammed', avatarStage:0, prestigeBonus:0 },
  theme:{
    bg:'#0b0f1a', panel:'#12172a', card:'#18203a', text:'#f4f7ff', muted:'#a6b0d6',
    accent:'#7b8cff', accent2:'#38d39f', danger:'#ff6b6b', border:'#253055'
  },
  levels: DEFAULT_LEVELS,
  config:{
    staminaLimit:500, perfectDayBonus:20, resistHourBonus:15, resistAllDayBonus:50,
    tokenDaily:5, tokenWeekly:20, tokenMonthly:80
  },
  streak:{ d:0, w:0, m:0, protected:false },
  xp:0, level:1, tokens:0,
  day:{ date: todayKey(), resistance:false, perfect:false, pointsToday:0 },
  skills:[ {id:'studying', name:'Studying', xp:0, level:1}, {id:'work', name:'Work', xp:0, level:1} ],
  tasks:[],
  titles:[],
  rewards:[],
  history:[],
  templates:[
    {id:uid(), name:'Student', tasks:[{name:'Study 1h', points:100, skillId:'studying', levelReq:1, mandatory:'yes', penalty:50}]},
    {id:uid(), name:'Business', tasks:[{name:'Work 1h', points:100, skillId:'work', levelReq:1, mandatory:'yes', penalty:50}]},
  ]
};

let state = Object.assign({}, defaultState, load());
applyTheme(state.theme);
ensureToday();

// ---- Theme ----
function applyTheme(t){
  const r = document.documentElement;
  r.style.setProperty('--bg', t.bg);
  r.style.setProperty('--panel', t.panel);
  r.style.setProperty('--card', t.card);
  r.style.setProperty('--text', t.text);
  r.style.setProperty('--muted', t.muted);
  r.style.setProperty('--accent', t.accent);
  r.style.setProperty('--accent2', t.accent2);
  r.style.setProperty('--danger', t.danger);
  r.style.setProperty('--border', t.border);
}

// ---- Core helpers ----
function ensureToday(){
  const t=todayKey();
  if(!state.day || state.day.date!==t){
    state.day = { date:t, resistance:false, perfect:false, pointsToday:0 };
  }
}
function levelCheck(){
  while(state.level <= state.levels.length && state.xp >= state.levels[state.level-1]){
    state.xp -= state.levels[state.level-1];
    state.level += 1;
  }
  if(state.level>state.levels.length){ state.level=state.levels.length; state.xp = Math.min(state.xp, state.levels[state.level-1]-1); }
}
function addXP(n){
  const total = Math.floor(n*(1 + (state.user.prestigeBonus||0)/100));
  state.xp += total; levelCheck(); return total;
}
function getSkill(id){ return state.skills.find(s=>s.id===id); }
function addSkillXP(skillId, n){
  const s = getSkill(skillId); if(!s) return 0;
  const val = Math.floor(n*(1 + (state.user.prestigeBonus||0)/100));
  const req = 200 + (s.level-1)*100;
  s.xp += val; while(s.xp >= req){ s.xp -= req; s.level += 1; }
  return val;
}
function activeBoostMultiplier(){ const a=state.titles.filter(t=>t.scope==='always').reduce((x,y)=>x+y.boost,0); return 1 + a/100; }
function resistanceMultiplier(){ return state.day.resistance ? 1 + state.config.resistHourBonus/100 : 1; }
function staminaMultiplier(){ return state.day.pointsToday > state.config.staminaLimit ? 2 : 1; }
function perfectDayMultiplier(){ return state.day.perfect ? 1 + state.config.perfectDayBonus/100 : 1; }
function dailyTitlesMultiplier(){ const d=state.titles.filter(t=>t.scope==='daily').reduce((x,y)=>x+y.boost,0); return 1 + d/100; }
function weeklyMonthlyMultiplier(){ const s=state.titles.filter(t=>t.scope==='week'||t.scope==='month').reduce((x,y)=>x+y.boost,0); return 1 + s/100; }
function computeFinal(base){ return Math.floor(base*activeBoostMultiplier()*resistanceMultiplier()*staminaMultiplier()*perfectDayMultiplier()*dailyTitlesMultiplier()*weeklyMonthlyMultiplier()); }
function daysBetween(a,b){ const A=new Date(a), B=new Date(b); return Math.floor((B-A)/86400000); }
function confirmDelete(){ return confirm('You sure you want to delete this?'); }

// ---- Rendering ----
function renderHeader(){
  $('#dateStr').textContent = new Date().toLocaleDateString();
  $('#level').textContent = state.level;
  const req = state.levels[state.level-1]||0;
  $('#xp').textContent = state.xp.toLocaleString();
  $('#xpReq').textContent = (req||0).toLocaleString();
  $('#tokens').textContent = state.tokens;
  $('#prestigeBonus').textContent = state.user.prestigeBonus||0;
  $('#avatarBox').textContent = 'L'+state.level;
  $('#avatarBig').textContent = 'L'+state.level;
  const pct = Math.min(100, req? (state.xp/req*100) : 0);
  $('#xpBar').style.width = pct+'%';
  $('#userName').textContent = state.user.name;
  $('#profName').value = state.user.name;
  $('#profAvatar').value = state.user.avatarStage||0;
  $('#resistState').textContent = state.day.resistance?'ON':'OFF';
}
function renderToday(){
  const list = $('#todayTasks'); list.innerHTML='';
  if(state.tasks.length===0){
    const empty=document.createElement('div'); empty.className='sub small'; empty.textContent='No tasks yet. Tap + Task.'; list.appendChild(empty);
  }else{
    state.tasks.forEach(t=>{
      const locked = state.level < (t.levelReq||1);
      const item=document.createElement('div'); item.className='item'; if(locked) item.style.opacity=.5;
      item.innerHTML = `
        <input type="checkbox" ${locked?'disabled':''}>
        <div class="grow">
          <div class="row-between"><strong>${t.name}</strong><span class="sub small">Base points: ${t.points}</span></div>
          <div class="sub small">Skill: ${getSkill(t.skillId)?.name||'—'} • Required level: ${t.levelReq||1} • ${t.mandatory==='yes'?'Mandatory':''}</div>
          ${t.notes?`<div class="sub small">Notes: ${t.notes}</div>`:''}
          <div class="sub small">Deep link: <code>${location.origin+location.pathname}#do=${t.id}</code></div>
        </div>
        <button class="btn alt small" data-id="${t.id}">Complete</button>`;
      item.querySelector('button').onclick=()=>completeTask(t.id);
      list.appendChild(item);
    });
  }
}
function renderSkills(){
  const box = $('#skillsList'); box.innerHTML='';
  state.skills.forEach(s=>{
    const req = 200 + (s.level-1)*100;
    const pct = Math.min(100, req? (s.xp/req*100):0);
    const item = document.createElement('div'); item.className='item';
    item.innerHTML = `<div class="grow"><strong>${s.name}</strong><div class="bar" style="margin-top:6px"><div class="fill" style="width:${pct}%"></div></div><div class="sub small">Level ${s.level} • ${s.xp}/${req}</div></div><button class="btn alt small" data-id="${s.id}">Delete</button>`;
    item.querySelector('button').onclick=()=>{ if(!confirmDelete()) return; state.skills = state.skills.filter(x=>x.id!==s.id); save(); renderSkills(); };
    box.appendChild(item);
  });
}
function renderTitles(){
  const box = $('#titleList'); box.innerHTML='';
  if(state.titles.length===0){ box.innerHTML='<div class="sub small">No titles yet.</div>'; return; }
  state.titles.forEach(t=>{
    const it=document.createElement('div'); it.className='item';
    it.innerHTML = `<div class="grow"><strong>${t.name}</strong><div class="sub small">Boost: +${t.boost}% • Scope: ${t.scope}</div></div><button class="btn alt small">Delete</button>`;
    it.querySelector('button').onclick=()=>{ if(!confirmDelete()) return; state.titles = state.titles.filter(x=>x.id!==t.id); save(); renderTitles(); };
    box.appendChild(it);
  });
}
function renderShop(){
  const box = $('#shopList'); box.innerHTML='';
  if(state.rewards.length===0){ box.innerHTML='<div class="sub small">No rewards yet.</div>'; return; }
  state.rewards.forEach(r=>{
    const it=document.createElement('div'); it.className='item';
    const can = state.tokens>=r.cost;
    it.innerHTML = `<div class="grow"><strong>${r.name}</strong><div class="sub small">Type: ${r.type} • Cost (tokens): ${r.cost}</div></div><button class="btn ${can?'':'alt'} small" ${can?'':'disabled'}>Buy</button> <button class="btn alt small del">Delete</button>`;
    it.querySelector('.del').onclick=()=>{ if(!confirmDelete()) return; state.rewards = state.rewards.filter(x=>x.id!==r.id); save(); renderShop(); };
    it.querySelector('button').onclick=()=>{
      if(state.tokens<r.cost) return;
      state.tokens -= r.cost;
      if(r.type==='avatar') state.user.avatarStage = Math.min(5,(state.user.avatarStage||0)+1);
      save(); renderHeader(); renderShop();
    };
    box.appendChild(it);
  });
}
function renderHistory(){
  const tbody = $('#histTable tbody'); tbody.innerHTML='';
  state.history.slice().reverse().forEach(h=>{
    const canUndo = daysBetween(h.date, todayKey())<=7;
    const tr=document.createElement('tr');
    tr.innerHTML = `<td>${h.date}</td><td>${h.name}</td><td>${h.base}</td><td>${h.final}</td><td class="small">${h.flags.join(', ')}</td><td>${canUndo?`<button class="btn alt small" data-id="${h.id}">Undo</button>`:''}</td>`;
    if(canUndo){ tr.querySelector('button').onclick=()=>undoEntry(h.id); }
    tbody.appendChild(tr);
  });
}
function renderKPIs(){
  const todayTotal = state.history.filter(h=>h.date===todayKey()&&h.final>0).reduce((a,b)=>a+b.final,0);
  $('#kpiXpToday').textContent = todayTotal;
  const now = new Date();
  const week = state.history.filter(h=> (new Date(h.date)) >= new Date(now-6*864e5) ).reduce((a,b)=>a+b.final,0);
  $('#kpiXpWeek').textContent = week;
  $('#kpiTokens').textContent = state.tokens;
  $('#kpiStreakD').textContent = state.streak.d;
}
function renderInsights(){
  const bySkill = {};
  state.history.forEach(h=>{ bySkill[h.skillId] = (bySkill[h.skillId]||0) + Math.max(0,h.final); });
  let best = Object.entries(bySkill).sort((a,b)=>b[1]-a[1])[0];
  $('#insightsBox').textContent = best ? `Most active skill: ${(getSkill(best[0])?.name)||'—'} • ${best[1]} XP recently.` : 'Use the app to see insights.';
}
function renderAll(){ renderHeader(); renderToday(); renderSkills(); renderTitles(); renderShop(); renderHistory(); renderKPIs(); renderInsights(); }

// ---- Actions ----
function completeTask(id){
  const t = state.tasks.find(x=>x.id===id); if(!t) return;
  if(state.level < (t.levelReq||1)){ alert('Locked by level'); return; }
  const base = Number(t.points)||0;
  const final = computeFinal(base);
  state.day.pointsToday += final;
  addSkillXP(t.skillId, final);
  addXP(final);
  state.history.push({id:uid(), date:todayKey(), taskId:t.id, name:t.name, base, final, flags:[...(state.day.resistance?['resist']:[]), ...(state.day.perfect?['perfect']:[]), ...(state.day.pointsToday>state.config.staminaLimit?['stamina']:[])], skillId:t.skillId});
  save(); renderAll();
}
function undoEntry(hid){
  const i = state.history.findIndex(h=>h.id===hid); if(i<0) return;
  const h = state.history[i];
  if(daysBetween(h.date, todayKey())>7){ alert('Undo window passed'); return; }
  state.xp = Math.max(0, state.xp - h.final);
  const s = getSkill(h.skillId); if(s){ s.xp = Math.max(0, s.xp - h.final); }
  state.history.splice(i,1);
  save(); renderAll();
}
function applyMissedPenalties(){
  const done = new Set(state.history.filter(h=>h.date===todayKey()).map(h=>h.taskId));
  state.tasks.filter(t=>t.mandatory==='yes').forEach(t=>{
    if(!done.has(t.id) && (t.penalty||0)>0){
      let loss = Number(t.penalty)||0;
      const didIRL = confirm(`Did you do your IRL penalty for: ${t.name}? (OK = Yes)`);
      const finalLoss = didIRL ? loss : loss*3;
      state.xp = Math.max(0, state.xp - finalLoss);
      state.history.push({id:uid(), date:todayKey(), taskId:t.id, name:`Penalty: ${t.name}`, base:-loss, final:-finalLoss, flags:['penalty'], skillId:t.skillId});
    }
  });
}
function finalize(kind='day'){
  const allRes = confirm('Mark as ALL-DAY resistance?');
  if(allRes){
    const bonus = state.config.resistAllDayBonus;
    const todayEntries = state.history.filter(h=>h.date===todayKey() && h.final>0);
    let add=0; todayEntries.forEach(h=>{ const inc = Math.floor(h.final*bonus/100); h.final += inc; add+=inc; });
    addXP(add);
  }
  applyMissedPenalties();
  if(kind==='day'){ state.streak.d += 1; state.tokens += state.config.tokenDaily; }
  if(kind==='week'){ state.streak.w += 1; state.tokens += state.config.tokenWeekly; }
  if(kind==='month'){ state.streak.m += 1; state.tokens += state.config.tokenMonthly; }
  state.day.resistance=false; state.day.perfect=false; state.day.pointsToday=0;
  save(); renderAll(); alert(`Finalized ${kind}.`);
}

// ---- Sheets ----
function openSheet(html){ const s=$('#sheet'); s.innerHTML=html; s.classList.add('open'); }
function closeSheet(){ $('#sheet').classList.remove('open'); }

function openTemplates(){
  const rows = state.templates.map(t=>`
    <div class="item">
      <div class="grow"><strong>${t.name}</strong><div class="sub small">${t.tasks.length} tasks</div></div>
      <button class="btn alt small" data-id="${t.id}">Apply</button>
    </div>`).join('') || '<div class="sub small">No templates</div>';
  openSheet(`<div class="row-between"><h3>Templates</h3><button class="btn alt small" id="closeSheet">Close</button></div>${rows}
    <div class="row gap8" style="margin-top:8px">
      <label class="stack small"><span>Template name</span><input id="tplName" class="input" placeholder="e.g., Student Day"></label>
      <button class="btn" id="btnAddTpl">+ Template</button>
    </div>`);
  $('#closeSheet').onclick=closeSheet;
  $$('#sheet .item .btn').forEach(b=> b.onclick=()=>applyTemplate(b.dataset.id));
  $('#btnAddTpl').onclick=()=>{
    const name = $('#tplName').value||'Template';
    state.templates.push({id:uid(), name, tasks:[]});
    save(); closeSheet(); openTemplates();
  };
}
function applyTemplate(id){
  const t = state.templates.find(x=>x.id===id); if(!t) return;
  t.tasks.forEach(tt=> state.tasks.push({...tt, id:uid()}));
  save(); closeSheet(); renderToday();
}

function openTasks(){
  const rows = state.tasks.map(t=>`
    <div class="item">
      <div class="grow"><strong>${t.name}</strong><div class="sub small">Base points: ${t.points} • Skill: ${getSkill(t.skillId)?.name||'—'} • Required level: ${t.levelReq||1}</div></div>
      <button class="btn alt small" data-id="${t.id}">Delete</button>
    </div>`).join('') || '<div class="sub small">No tasks';
  openSheet(`<div class="row-between"><h3>Tasks</h3><button class="btn alt small" id="closeSheet">Close</button></div>
  ${rows}
  <div class="row gap8" style="margin-top:8px">
    <label class="stack small"><span>Task name</span><input id="tName" class="input" placeholder="e.g., Study 1h"></label>
    <label class="stack small"><span>Base points</span><input id="tPts" class="input small" type="number" value="50" inputmode="numeric"></label>
    <label class="stack small"><span>Skill</span><select id="tSkill" class="input small">${state.skills.map(s=>`<option value="${s.id}">${s.name}</option>`).join('')}</select></label>
    <label class="stack small"><span>Required level</span><input id="tLvl" class="input small" type="number" value="1" inputmode="numeric"></label>
  </div>
  <div class="row gap8" style="margin-top:8px">
    <label class="stack small"><span>Is it mandatory?</span><select id="tMand" class="input small"><option value="no">Optional</option><option value="yes">Mandatory</option></select></label>
    <label class="stack small"><span>Penalty (points)</span><input id="tPenalty" class="input small" type="number" value="0" inputmode="numeric"></label>
    <label class="stack small"><span>Notes</span><input id="tNotes" class="input" placeholder="Optional notes"></label>
    <button class="btn" id="btnSaveTask">+ Task</button>
  </div>`);
  $('#closeSheet').onclick=closeSheet;
  $$('#sheet .item .btn').forEach(b=> b.onclick=()=>{ if(!confirmDelete()) return; state.tasks = state.tasks.filter(x=>x.id!==b.dataset.id); save(); openTasks(); });
  $('#btnSaveTask').onclick=()=>{
    const t = {
      id:uid(), name:$('#tName').value||'Task', points:Number($('#tPts').value||0),
      skillId:$('#tSkill').value, levelReq:Number($('#tLvl').value||1),
      mandatory:$('#tMand').value, penalty:Number($('#tPenalty').value||0), notes:$('#tNotes').value
    };
    state.tasks.push(t); save(); openTasks(); renderToday();
  };
}

function openSkills(){
  openSheet(`<div class="row-between"><h3>Skills</h3><button class="btn alt small" id="closeSheet">Close</button></div>
    ${state.skills.map(s=>`<div class="item"><div class="grow"><strong>${s.name}</strong><div class="sub small">Level ${s.level}</div></div><button class="btn alt small" data-id="${s.id}">Delete</button></div>`).join('')}`);
  $('#closeSheet').onclick=closeSheet;
  $$('#sheet .item .btn').forEach(b=> b.onclick=()=>{ if(!confirmDelete()) return; state.skills = state.skills.filter(x=>x.id!==b.dataset.id); save(); openSkills(); renderSkills(); });
}

function openTitles(){
  openSheet(`<div class="row-between"><h3>Titles</h3><button class="btn alt small" id="closeSheet">Close</button></div>
    ${state.titles.map(t=>`<div class="item"><div class="grow"><strong>${t.name}</strong><div class="sub small">+${t.boost}% • ${t.scope}</div></div><button class="btn alt small" data-id="${t.id}">Delete</button></div>`).join('')||'<div class="sub small">No titles</div>'}
    <div class="row gap8" style="margin-top:8px">
      <label class="stack small"><span>Title name</span><input id="ttlName" class="input" placeholder="Title name"></label>
      <label class="stack small"><span>Boost %</span><input id="ttlBoost" class="input small" type="number" value="5" inputmode="numeric"></label>
      <label class="stack small"><span>Scope</span><select id="ttlScope" class="input small"><option value="daily">Daily</option><option value="week">Next Week</option><option value="month">This Month</option><option value="always">Always</option></select></label>
      <button class="btn" id="btnAddT">+ Title</button>
    </div>`);
  $('#closeSheet').onclick=closeSheet;
  $$('#sheet .item .btn').forEach(b=> b.onclick=()=>{ if(!confirmDelete()) return; state.titles = state.titles.filter(x=>x.id!==b.dataset.id); save(); openTitles(); renderTitles(); });
  $('#btnAddT').onclick=()=>{ state.titles.push({id:uid(), name:$('#ttlName').value||'Title', boost:Number($('#ttlBoost').value||0), scope:$('#ttlScope').value}); save(); openTitles(); renderTitles(); };
}

function openRewards(){
  openSheet(`<div class="row-between"><h3>Rewards</h3><button class="btn alt small" id="closeSheet">Close</button></div>
    ${state.rewards.map(r=>`<div class="item"><div class="grow"><strong>${r.name}</strong><div class="sub small">${r.type} • Cost (tokens): ${r.cost}</div></div><button class="btn alt small del" data-id="${r.id}">Delete</button></div>`).join('')||'<div class="sub small">No rewards</div>'}
    <div class="row gap8" style="margin-top:8px">
      <label class="stack small"><span>Reward name</span><input id="rwName" class="input" placeholder="Name"></label>
      <label class="stack small"><span>Cost (tokens)</span><input id="rwCost" class="input small" type="number" value="10" inputmode="numeric"></label>
      <label class="stack small"><span>Type</span><select id="rwType" class="input small"><option value="irl">IRL</option><option value="avatar">Avatar</option><option value="cosmetic">Cosmetic</option><option value="tool">Tool</option></select></label>
      <button class="btn" id="btnAddR">+ Reward</button>
    </div>`);
  $('#closeSheet').onclick=closeSheet;
  $$('#sheet .del').forEach(b=> b.onclick=()=>{ if(!confirmDelete()) return; state.rewards = state.rewards.filter(x=>x.id!==b.dataset.id); save(); openRewards(); renderShop(); });
  $('#btnAddR').onclick=()=>{ state.rewards.push({id:uid(), name:$('#rwName').value||'Reward', cost:Number($('#rwCost').value||0), type:$('#rwType').value}); save(); openRewards(); renderShop(); };
}

function openTheme(){
  const t=state.theme;
  function row(key, label){ return `<label class="stack small"><span>${label}</span><input type="color" id="clr_${key}" value="${t[key]}"></label>`; }
  openSheet(`<div class="row-between"><h3>Theme</h3><button class="btn alt small" id="closeSheet">Close</button></div>
    <div class="row gap8">${row('bg','App background')}${row('panel','Panels')}${row('card','Cards')}${row('text','Primary text')}</div>
    <div class="row gap8" style="margin-top:8px">${row('muted','Muted text')}${row('accent','Accent')}${row('accent2','Accent 2')}${row('danger','Danger')}</div>
    <div class="row gap8" style="margin-top:8px">${row('border','Borders')}</div>
    <div class="row gap8" style="margin-top:8px">
      <button class="btn" id="btnThemeSave">Save</button>
      <button class="btn alt" id="btnThemeReset">Reset Defaults</button>
    </div>`);
  $('#closeSheet').onclick=closeSheet;
  $('#btnThemeSave').onclick=()=>{
    const keys = Object.keys(t);
    keys.forEach(k=> t[k] = $('#clr_'+k).value);
    applyTheme(t); save(); alert('Theme saved');
  };
  $('#btnThemeReset').onclick=()=>{ state.theme = {...defaultState.theme}; applyTheme(state.theme); save(); alert('Theme reset'); };
}

function openInsights(){
  openSheet(`<div class="row-between"><h3>Insights</h3><button class="btn alt small" id="closeSheet">Close</button></div>
    <div class="sub small">More charts & trends coming next. Current best skill/day shown on Stats.</div>`);
  $('#closeSheet').onclick=closeSheet;
}

function openBackup(){
  openSheet(`<div class="row-between"><h3>Backup</h3><button class="btn alt small" id="closeSheet">Close</button></div>
    <div class="row gap8">
      <button class="btn alt" id="btnExport">Export JSON</button>
      <label class="btn alt"><input id="importJson" type="file" accept="application/json" hidden>Import JSON</label>
      <label class="btn alt"><input id="importCsv" type="file" accept=".csv" hidden>Import CSV</label>
      <button class="btn danger" id="btnReset">Reset</button>
    </div>
    <div class="sub small" style="margin-top:8px">CSV format: name,points,skillId,levelReq,mandatory,penalty,notes</div>`);
  $('#closeSheet').onclick=closeSheet;
  $('#btnExport').onclick=()=>{
    const blob = new Blob([JSON.stringify(state,null,2)], {type:'application/json'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download='gol_backup.json'; a.click();
  };
  $('#importJson').onchange = e=>{
    const f=e.target.files[0]; if(!f) return;
    const r=new FileReader(); r.onload=()=>{ try{ state=JSON.parse(r.result); ensureToday(); applyTheme(state.theme||defaultState.theme); save(); renderAll(); alert('Imported'); }catch(err){ alert('Bad JSON'); } }; r.readAsText(f);
  };
  $('#importCsv').onchange = e=>{
    const f=e.target.files[0]; if(!f) return;
    const r=new FileReader(); r.onload=()=>{
      const lines = r.result.split(/\\r?\\n/).filter(Boolean);
      lines.forEach((ln,i)=>{
        if(i===0 && ln.toLowerCase().includes('name')) return;
        const [name,points,skillId,levelReq,mandatory,penalty,notes] = ln.split(',');
        if(name){ state.tasks.push({id:uid(), name:name.trim(), points:Number(points||0), skillId:(skillId||'studying').trim(), levelReq:Number(levelReq||1), mandatory:(mandatory||'no').trim(), penalty:Number(penalty||0), notes:(notes||'').trim()}); }
      });
      save(); renderToday(); alert('CSV imported');
    }; r.readAsText(f);
  };
  $('#btnReset').onclick=()=>{ if(!confirm('You sure you want to delete this?')) return; localStorage.removeItem('gol3'); state = Object.assign({}, defaultState); applyTheme(state.theme); ensureToday(); save(); renderAll(); };
}

function openSettings(){
  openSheet(`<div class="row-between"><h3>Settings</h3><button class="btn alt small" id="closeSheet">Close</button></div>
    <div class="row gap8">
      <label class="stack small"><span>Level thresholds (comma-separated)</span><input id="lvlStr" class="input" value="${state.levels.join(', ')}"></label>
      <button class="btn" id="btnLevels">Save Levels</button>
    </div>
    <div class="row gap8" style="margin-top:8px">
      <label class="stack small"><span>Daily stamina limit (points)</span><input id="stam" class="input small" type="number" value="${state.config.staminaLimit}" inputmode="numeric"></label>
      <label class="stack small"><span>Perfect day bonus %</span><input id="perf" class="input small" type="number" value="${state.config.perfectDayBonus}" inputmode="numeric"></label>
      <label class="stack small"><span>Resistance bonus per hour %</span><input id="rh" class="input small" type="number" value="${state.config.resistHourBonus}" inputmode="numeric"></label>
      <label class="stack small"><span>All-day resistance bonus %</span><input id="ra" class="input small" type="number" value="${state.config.resistAllDayBonus}" inputmode="numeric"></label>
      <button class="btn" id="btnEngine">Save Engine</button>
    </div>`);
  $('#closeSheet').onclick=closeSheet;
  $('#btnLevels').onclick=()=>{
    const arr = $('#lvlStr').value.split(',').map(s=>Number(s.trim())).filter(Boolean);
    if(arr.length){ state.levels = arr; save(); alert('Saved'); renderHeader(); }
  };
  $('#btnEngine').onclick=()=>{
    state.config.staminaLimit=Number($('#stam').value||0);
    state.config.perfectDayBonus=Number($('#perf').value||0);
    state.config.resistHourBonus=Number($('#rh').value||0);
    state.config.resistAllDayBonus=Number($('#ra').value||0);
    save(); alert('Saved');
  };
}

function openFinalizeWM(){
  openSheet(`<div class="row-between"><h3>Finalize Week/Month</h3><button class="btn alt small" id="closeSheet">Close</button></div>
    <div class="row gap8">
      <button class="btn alt" id="btnFinalizeWeek">Finalize Week</button>
      <button class="btn alt" id="btnFinalizeMonth">Finalize Month</button>
    </div>`);
  $('#closeSheet').onclick=closeSheet;
  $('#btnFinalizeWeek').onclick=()=>{ finalize('week'); };
  $('#btnFinalizeMonth').onclick=()=>{ finalize('month'); };
}

// ---- Router & events ----
function router(view){
  $$('#tabbar .tab').forEach(t=>t.classList.toggle('active', t.dataset.view===view));
  $$('.view').forEach(v=>v.classList.remove('active'));
  $('#view-'+view).classList.add('active');
  $('#topTitle').textContent = view[0].toUpperCase()+view.slice(1);
}
function toggleDrawer(open){
  $('#drawer').classList.toggle('open', open);
  $('#backdrop').style.display = open ? 'block' : 'none';
}

window.addEventListener('DOMContentLoaded', ()=>{
  renderAll();

  // bottom tabs
  $$('#tabbar .tab').forEach(b=> b.onclick=()=> router(b.dataset.view));

  // hamburger
  $('#hamburger').onclick=()=> toggleDrawer(true);
  $('#backdrop').onclick=()=> toggleDrawer(false);
  $$('#drawer .nav-item').forEach(b=> b.onclick=()=>{
    toggleDrawer(false);
    const name = b.dataset.open;
    if(name==='templates') openTemplates();
    if(name==='tasks') openTasks();
    if(name==='skills') openSkills();
    if(name==='titles') openTitles();
    if(name==='rewards') openRewards();
    if(name==='theme') openTheme();
    if(name==='insights') openInsights();
    if(name==='backup') openBackup();
    if(name==='settings') openSettings();
    if(name==='finalizeWM') openFinalizeWM();
  });

  // profile save
  $('#btnSaveProfile').onclick=()=>{ state.user.name=$('#profName').value||'Player'; state.user.avatarStage=Number($('#profAvatar').value||0); save(); renderHeader(); };

  // titles add
  $('#btnAddTitle').onclick=()=>{ state.titles.push({id:uid(), name:$('#titleName').value||'Title', boost:Number($('#titleBoost').value||0), scope:$('#titleScope').value}); save(); renderTitles(); };

  // rewards add
  $('#btnAddReward').onclick=()=>{ state.rewards.push({id:uid(), name:$('#rewardName').value||'Reward', cost:Number($('#rewardCost').value||0), type:$('#rewardType').value}); save(); renderShop(); };

  // add skill (stats view)
  $('#btnAddSkill').onclick=()=>{ const nm=$('#skillName').value||'Skill'; state.skills.push({id:uid(), name:nm, xp:0, level:1}); save(); renderSkills(); };

  // add task quick (today view)
  $('#btnAddTask').onclick=()=> openTasks();

  // resistance / perfect / protect
  $('#btnResist').onclick=()=>{ state.day.resistance=!state.day.resistance; save(); renderHeader(); };
  $('#btnPerfect').onclick=()=>{ state.day.perfect=!state.day.perfect; save(); renderHeader(); };
  $('#btnProtect').onclick=()=>{ state.streak.protected=true; alert('Today is protected.'); };

  // finalize day
  $('#btnFinalizeDay').onclick=()=> finalize('day');

  // quick sessions
  let sessMins = 25, timer = null, left=0;
  $$('.sess').forEach(b=> b.onclick=()=>{ sessMins=Number(b.dataset.m); $('#customMin').value=''; });
  $('#btnStartSession').onclick=()=>{
    const cm = Number($('#customMin').value||sessMins);
    if(cm<=0) return;
    left = cm*60;
    clearInterval(timer);
    $('#timerBox').textContent = `Session ${cm}m started…`;
    timer = setInterval(()=>{
      left--;
      if(left<=0){ clearInterval(timer); $('#timerBox').textContent = 'Session complete — log your task now!'; navigator.vibrate?.(200); }
      else{ const m=Math.floor(left/60), s=left%60; $('#timerBox').textContent = `Time left ${m}:${String(s).padStart(2,'0')}`; }
    }, 1000);
  };
  $('#btnStopSession').onclick=()=>{
    clearInterval(timer); timer=null; $('#timerBox').textContent='Session stopped.'; navigator.vibrate?.(50);
  };

  // deep link: #do=taskId
  if(location.hash.startsWith('#do=')){
    const id = location.hash.slice(4);
    setTimeout(()=> completeTask(id), 400);
  }
});

// ---- Prestige ----
$('#btnPrestige').onclick=()=>{
  if($('#prestigeConfirm').value.trim().toUpperCase()!=='PRESTIGE'){ alert('Type PRESTIGE'); return; }
  const pct = Number($('#prestigePct').value||0);
  state.user.prestigeBonus = (state.user.prestigeBonus||0) + pct;
  state.user.avatarStage = Math.min(5,(state.user.avatarStage||0)+1);
  state.level=1; state.xp=0; state.skills.forEach(s=>{ s.level=1; s.xp=0; });
  save(); renderAll(); alert('Prestiged!');
};
