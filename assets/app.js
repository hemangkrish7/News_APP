(function generalAwareness(){
'use strict';
const $ = id => document.getElementById(id);
const device = window.Device;
const topics = ['Finance', 'Schemes', 'Current Affairs', 'GK', 'Economy', 'Science', 'Environment'];
const sections = {brief:'Brief', library:'Library', archive:'Archive', saved:'Saved', quiz:'Quiz'};
const symbols = {
  search:'<circle cx="10.5" cy="10.5" r="7.25"/><path d="m16 16 5 5"/>',
  refresh:'<path d="M20 4v6h-6M4 20v-6h6"/><path d="M4 9a8.5 8.5 0 0 1 14-3l2 4M20 15a8.5 8.5 0 0 1-14 3l-2-4"/>',
  left:'<path d="M20 12H4m7-7-7 7 7 7"/>',
  right:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
  chevron:'<path d="m6.5 9 5.5 5.5L17.5 9"/>',
  upRight:'<path d="M14 4h6v6m0-6-10 10m0-9H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  edit:'<path d="m4 15-1 6 6-1L21 8a2 2 0 0 0 0-3l-2-2a2 2 0 0 0-3 0L4 15Zm10-9 5 5"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  brief:'<path d="M3 5a2 2 0 0 1 2-2h12v15a3 3 0 0 0 3 3H6a3 3 0 0 1-3-3Zm14 3h4v11a2 2 0 0 1-2 2M7 8h6M7 12h6M7 16h3"/>',
  library:'<path d="M12 6Q7 3 2 4v15q5-1 10 2 5-3 10-2V4q-5-1-10 2Zm0 0v15"/>',
  archive:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M7 3v4m10-4v4M8 14h2m4 0h2M8 17h2"/>',
  saved:'<path d="M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-4.5L5 21Z"/>',
  quiz:'<rect x="5" y="4" width="14" height="17" rx="3"/><rect x="9" y="2" width="6" height="4" rx="1.5" fill="white"/><path d="m9 13 2 2 4-4"/>',
  Finance:'<path d="M2 8 12 3l10 5H2Zm2 10h16M2 21h20M6 11v4m6-4v4m6-4v4"/>',
  Schemes:'<path d="M2 14h5l3 2h5q3 0 2 3m-6 2H7l-5-2m9 2h4l6-6q1-3-2-2l-3 3M12 12 6 7a3.3 3.3 0 0 1 6-3 3.3 3.3 0 0 1 6 3Z"/>',
  'Current Affairs':'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3q-8 9 0 18 8-9 0-18"/>',
  GK:'<path d="M3 9 12 4l9 5-9 5Zm3 2v6q6 5 12 0v-6m3-2v7"/>',
  Economy:'<path d="m3 13 6-6 4 4 8-8m-6 0h6v6M4 21v-4m7 4v-7m7 7v-9"/>',
  Science:'<path d="M8 3h8M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8"/>',
  Environment:'<path d="M20 3C19 7 3 3 4 14a7 7 0 0 0 7 6C21 20 22 8 20 3ZM3 22l12-12"/>',
  note:'<path d="M5 3h14v12l-6 6H5Zm8 18v-6h6M9 8h6M9 11h4"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
};
const mark = `<svg class="brand" viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="10" fill="#2752DF"/><path fill="white" d="M6 10Q12 10 17 13V28Q12 25 6 25ZM19 13Q24 10 30 10V25Q24 25 19 28Z"/><path fill="#FFBE48" d="M21.5 8 26 6.5V18L23.75 17 21.5 19Z"/></svg>`;
const icon = (name, size=22, solid=false) => `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" fill="${solid?'currentColor':'none'}" aria-hidden="true">${symbols[name] || symbols.note}</svg>`;
const esc = text => String(text == null ? '' : text).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button = (act, label, cls='', value='', attrs='') => `<button type="button" data-action="${act}" data-key="${esc(value)}" class="${cls}" ${attrs}>${label}</button>`;
const control = (act, glyph, label, value='', cls='', solid=false) => button(act, icon(glyph,22,solid), 'control '+cls, value, `aria-label="${esc(label)}" title="${esc(label)}"`);
const nowIndia = () => new Date(Date.now() + 19800000).toISOString().slice(0,10);
const monthName = s => new Date(s+'-01T12:00:00').toLocaleDateString('en-IN',{month:'long',year:'numeric'});
const dateName = (s,full=false) => s ? new Date(s+'T12:00:00').toLocaleDateString('en-IN',full ? {weekday:'short',day:'numeric',month:'short',year:'numeric'} : {day:'numeric',month:'short',year:'numeric'}) : 'Study library';
const plural = (n, noun='note') => `${n} ${noun}${n===1?'':'s'}`;
const unique = arr => Array.from(new Set(arr));
function merge(items) {
  const seen = new Set();
  return items.filter(i => {if (seen.has(i.id)) return false; seen.add(i.id); return true;});
}
let toastTimer;
function notify(message) {
  $('notice').textContent = message;
  $('notice').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('notice').hidden=true, 3200);
}
function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem('ga.'+key)) || fallback; } catch (_) { return fallback; }
}
function persist(key, value) {
  try { localStorage.setItem('ga.'+key, JSON.stringify(value)); return true; }
  catch (_) { notify('Storage is full or unavailable. This change could not be saved.'); return false; }
}
let library = [], edition = [], days = [], months = [], visible = [], lastSync = 0, fetching = false, failed = false;
let current = 'brief', category = '', daily = '', month = '', day = '', savedView = 'bookmarks', query = '';
let reader = null, editor = null, quiz = null, practiceTopic = '', beforeSearch, pageSize = 25;
let bookmarks = load('bookmarks', []), notes = load('notes', {}), read = new Set(load('read', [])), lastQuiz = load('score',null);
let lastAttempt = 0, locationY = 0, topicX = 0, lastProgress = null, cache = Object.create(null);
const noteIDs = () => Object.keys(notes).sort((a,b) => notes[b].updated - notes[a].updated);

function calendar() {
  const data = device ? JSON.parse(device.calendar()) : {days:[],updated:0};
  days = unique(data.days.concat(edition.map(i=>i.date))).sort().reverse();
  months = unique(days.map(d=>d.slice(0,7)));
  lastSync = data.updated;
  if (!month || !months.includes(month)) month = months[0] || nowIndia().slice(0,7);
  cache = Object.create(null);
  return data.running;
}
function articles(period, term='') {
  const key = period + '|' + term;
  if (cache[key]) return cache[key];
  const offline = edition.filter(i => i.date.indexOf(period)===0 && matches(i,term));
  const live = [];
  if (device) {
    for (;;) {
      const batch = JSON.parse(device.news(period, term, live.length));
      live.push.apply(live,batch);
      if (batch.length < 100) break;
    }
  }
  const rows = merge(offline.concat(live)).sort((a,b) => b.date.localeCompare(a.date));
  if (!term) cache[key]=rows;
  return rows;
}
function matches(i,term) {
  return !term || [i.title,i.category,i.summary,i.source,(i.points || []).join(' ')]
    .join(' ').toLowerCase().indexOf(term)!==-1;
}
function savedItems(ids) {
  const index = new Map(library.concat(edition).map(i => [i.id,i]));
  const missing = ids.filter(id=>!index.has(id) && id.indexOf('news-')===0);
  if (device) for(let n=0;n<missing.length;n+=100) {
    JSON.parse(device.items(JSON.stringify(missing.slice(n,n+100)))).forEach(i=>index.set(i.id,i));
  }
  return ids.map(id=>index.get(id) || (notes[id] && {id,title:notes[id].title,personal:true,category:'My notes'})).filter(Boolean);
}
function sync(manual) {
  if (fetching) return;
  if (!device) { if(manual) notify('Live updates are available in the Android app.'); return; }
  if (!manual && Date.now() - Math.max(lastSync,lastAttempt) < 30*60000) return;
  fetching = true;
  lastAttempt = Date.now();
  failed = false;
  updateSync();
  device.refresh();
}
function updateSync() {
  const btn = document.querySelector('[data-action="refresh"]');
  if (btn) { btn.classList.toggle('waiting',fetching); btn.disabled=fetching; }
  if ($('status')) $('status').innerHTML = syncStatus();
}
function syncStatus() {
  if(fetching) return icon('refresh',15)+'Checking for news…';
  if(failed) return 'Couldn’t update. Showing offline notes. '+button('refresh','Retry','link');
  if(!lastSync) return 'Offline edition · '+dateName(edition[0] && edition[0].date);
  const d = new Date(lastSync);
  const when = d.toDateString()===new Date().toDateString() ? d.toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'}) : d.toLocaleDateString('en-IN',{day:'numeric',month:'short'});
  return icon('check',16)+'Checked '+esc(when)+(device && device.scheduled()?' · Daily updates scheduled':' · Refresh on open');
}
// A scheduled job can still be fetching when the reader opens the app.
function followJob(attempt=0) {
  const before=lastSync;
  fetching=true;
  updateSync();
  setTimeout(()=>{
    if(calendar() && attempt<24) followJob(attempt+1);
    else window.synced(lastSync>before?1:-1);
  },1200);
}
window.synced = count => {
  if(count===-2) { followJob(); return; }
  fetching = false;
  failed = count < 0;
  calendar();
  if(!reader && !editor && (current==='brief' || current==='archive')) render(true);
  else updateSync();
  if (count > 0) notify('News archive updated.');
  else if (count === 0) notify('No new stories since the last update.');
  else if(current!=='brief') notify('News update failed. Check your connection and retry.');
};
window.resumeBrief = () => {
  if(!library.length || fetching) return;
  const previous = lastSync;
  const running = calendar();
  if(previous!==lastSync && !reader && !editor && current!=='quiz') render(true);
  if(running) followJob(); else sync(false);
};
function bookmarkButton(i) {
  const on = bookmarks.indexOf(i.id)!==-1;
  return control('save','saved',on?'Remove bookmark':'Bookmark',i.id,on?'marked':'',on);
}
function top() {
  const back = control('back','left','Back');
  let content;
  if (editor) content = back + `<strong>${editor.existing?'Edit note':'New note'}</strong>` + button('commit','Save','link push');
  else if(reader) content = back + '<strong>Study note</strong>' + '<span class="push"></span>' + bookmarkButton(reader);
  else if(current==='search') content = back + `<input id="searchBox" type="search" maxlength="120" aria-label="Search notes" placeholder="Search news, GK and notes" value="${esc(query)}" autocomplete="off">`;
  else if(quiz) content = back + '<strong>Practice quiz</strong>';
  else {
    const brand = current==='brief'? mark+'<strong>General Awareness</strong>' : `<strong class="page-title">${current==='saved'?'Saved notes':current==='archive'?'Monthly archive':current==='quiz'?'Practice quiz':'Study library'}</strong>`;
    content = brand + '<span class="push"></span>' + control('search','search','Search');
    if(current==='brief') content += control('refresh','refresh','Refresh news');
    if(current==='saved') content += control('new','plus','Write a note','','marked');
  }
  $('top').innerHTML = content;
  updateSync();
  $('nav').hidden = !!(reader || editor || quiz || current==='search');
  if (!$('nav').hidden) $('nav').innerHTML = Object.keys(sections).map(s=>button('section',icon(s,23)+sections[s],current===s?'chosen':'',s,current===s?'aria-current="page"':'')).join('');
}
function picker(id, label, options, selected, text) {
  return `<label class="picker">${text}${icon('chevron',16)}<select id="${id}" aria-label="${label}">${options.map(o=>`<option value="${esc(o.value)}" ${o.value===selected?'selected':''}>${esc(o.label)}</option>`).join('')}</select></label>`;
}
function filters(rows) {
  const available = topics.filter(t=>rows.some(i=>i.category===t));
  if(!available.includes(category)) category='';
  if(available.length<2) return '';
  return '<div class="strip" id="topics" aria-label="Topics">'+[''].concat(available).map(t=>button('filter',esc(t||'All topics'),category===t?'selected':'',t,`aria-pressed="${category===t}"`)).join('')+'</div>';
}
function progress(rows) {
  const n = rows.filter(r=>read.has(r.id)).length;
  const p = rows.length ? Math.round(n*100/rows.length) : 0;
  return `<div class="progress-label">${n===rows.length && n>0 ? icon('check',16):''}${n} of ${plural(rows.length)} read</div><div class="track" role="progressbar" aria-label="Reading progress" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100"><div style="width:${p}%"></div></div>`;
}
function brief(rows, date) {
  const dates = days.map((d,index)=>({value:index?d:'',label:dateName(d,true)+(index?'':' · Latest')}));
  return `<section class="banner"><div class="cover"><h1>Daily brief</h1>${picker('briefDate','Brief date',dates,daily,icon('archive',16)+dateName(date,true))}${progress(rows)}</div></section>`;
}
function archiveHeader(rows) {
  const monthPicker = picker('month','Month',months.map(m=>({value:m,label:monthName(m)})),month,monthName(month));
  const dates = days.filter(d=>d.startsWith(month)).map(d=>({value:d,label:dateName(d,true)}));
  dates.unshift({value:'',label:'All dates'});
  return `<div class="pickers">${monthPicker}${picker('day','Day',dates,day,day?dateName(day):'All dates')}</div>
    <div class="archive-progress">${progress(rows)}</div>`;
}
function topicMark(cat) {
  return `<span class="topic t${topics.indexOf(cat)}">${icon(cat,17)}${esc(cat)}</span>`;
}
function row(i) {
  const n = notes[i.id];
  const extra = i.personal || (current==='saved' && savedView==='notes') || (current==='search' && n);
  const subtitle = extra ? n.body : i.summary;
  const meta = i.personal ? dateName(new Date(n.updated).toISOString().slice(0,10)) : esc(i.source);
  const date = i.date && current!=='brief' && current!=='archive' ? `<span>·</span>${dateName(i.date)}`:'';
  return `<article class="row">
    ${button('open',`<span class="info">${topicMark(i.category)}<span>·</span>${meta}${date}</span>
      <span class="headline">${esc(i.title)}</span>
      ${subtitle?`<span class="summary">${esc(subtitle)}</span>`:''}
      ${read.has(i.id) || n?`<span class="rowstate">${read.has(i.id)?icon('check',15)+' Read':''}${n?icon('edit',14)+' Your note':''}</span>`:''}`,'story',i.id)}
    ${i.personal?control('open','edit','Edit note',i.id):bookmarkButton(i)}
  </article>`;
}
function empty(glyph, title, explanation, action='') {
  return `<div class="empty">${icon(glyph,36)}<h2>${esc(title)}</h2><p>${esc(explanation)}</p>${action}</div>`;
}
function list() {
  let html='', rows=[];
  if (current==='brief') {
    const d = daily || days[0] || nowIndia();
    rows = articles(d).slice();
    const gk = library.filter(i=>i.category==='GK');
    if (gk.length) rows.push(gk[Math.floor(Date.parse(d)/86400000)%gk.length]);
    html += brief(rows,d);
    if (failed) html+='<div class="sync error" id="status">'+syncStatus()+'</div>';
  } else if (current==='library') {
    rows=library;
    html+=`<p class="subtitle">${plural(rows.length)} on exam fundamentals · Available offline</p>`;
  } else if(current==='archive') {
    rows=articles(day||month);
    html+=archiveHeader(rows);
  } else if(current==='saved') {
    html+='<div class="tabs">'+button('savedView',`Bookmarks (${bookmarks.length})`,savedView==='bookmarks'?'selected':'','bookmarks')+button('savedView',`My notes (${noteIDs().length})`,savedView==='notes'?'selected':'','notes')+'</div>';
    rows=savedItems(savedView==='notes'?noteIDs():bookmarks);
    if(savedView==='notes' && !rows.length) return html+empty('edit','Write your first note','Add a thought to a story or write a separate revision note.',button('new','Write a note','primary'));
    if(!rows.length) return html+empty('saved','Keep notes for revision','Tap the bookmark on any story or lesson to find it here.',button('section','Browse library','primary','library'));
  } else if(current==='search') {
    const term = query.trim().toLowerCase();
    if(!term) return empty('search','Search all notes','Try “RBI”, “inflation” or “PM-KISAN”.');
    const personal = noteIDs().filter(id=>(notes[id].title+' '+notes[id].body).toLowerCase().indexOf(term)!==-1);
    rows=merge(savedItems(personal).concat(library.filter(i=>matches(i,term)),articles('',term)));
    if(!rows.length) return empty('search','No matches','Try a shorter keyword or another topic.');
    html+=`<p class="subtitle">${plural(rows.length,'result')}</p>`;
  }
  html+=filters(rows);
  visible=rows.filter(i=>!category || i.category===category);
  let previous='';
  visible.slice(0,pageSize).forEach(i=>{
    if(current==='archive' && previous!==i.date) {
      html+=`<h2 class="day-title">${dateName(i.date,true)}</h2>`;
      previous=i.date;
    }
    html+=row(i);
  });
  if(pageSize<visible.length) html+=button('more',`Show more (${visible.length-pageSize})`,'secondary wide');
  if(!visible.length) html+=empty('archive','No stories for this date','Choose another date or refresh your brief.');
  if(current==='brief' && !failed) html+='<div class="sync" id="status">'+syncStatus()+'</div>';
  if(current==='archive') html+='<p class="foot">Dates follow publication time in India. The archive contains editions included with the app and stories fetched on this phone.</p>';
  return html;
}
function detail(i) {
  const points = i.points.filter(p=>!/^Recall: /.test(p));
  const recall = i.points.find(p=>/^Recall: /.test(p));
  const n=notes[i.id], idx=visible.findIndex(v=>v.id===i.id), next=visible[idx+1];
  const source = button('source',esc(i.source)+icon('upRight',15),'link');
  return `<article class="reader">
    ${topicMark(i.category)}<h1>${esc(i.title)}</h1>
    <div class="byline">${source}<span>·</span>${dateName(i.date)}</div>
    <p class="lead">${esc(i.summary)}</p>
    ${points.length?'<h2>Key points</h2><ul>'+points.map(p=>`<li>${esc(p)}</li>`).join('')+'</ul>':''}
    ${recall?`<div class="callout"><h3>${icon('quiz',18)}Quick recall</h3><p>${esc(recall.slice(8))}</p></div>`:''}
    ${i.date && !edition.some(e=>e.id===i.id)?'<p class="foot">Created automatically from the publisher’s feed. Check the source for details.</p>':''}
    <div class="annotation">${n?'<h2>My note</h2><p>'+esc(n.body)+'</p>':''}
    ${button('annotate',icon('edit',18)+(n?'Edit my note':'Add my note'),'secondary')}</div>
    <div class="reader-bottom">${button('back','Back to list','link')}${next && !next.personal?button('next','Next note'+icon('right',17),'primary',next.id):''}</div>
  </article>`;
}
function openNote(id) {
  const i = visible.find(v=>v.id===id);
  if(!i) return;
  if(!reader) rememberPosition();
  if(i.personal) { editNote(i.id); return; }
  reader=i;
  read.add(i.id);
  persist('read',Array.from(read));
  render();
}
function editNote(id) {
  const existing=notes[id];
  editor={id,existing,standalone:id.indexOf('mine-')===0};
  render();
  $(editor.standalone?'noteTitle':'body').focus();
}
function editView() {
  const n = editor.existing;
  return `<div class="edit">
    ${editor.standalone?`<label for="noteTitle">Title</label><input id="noteTitle" maxlength="150" placeholder="Give your note a title" value="${esc(n && n.title)}">`:`<h2>${esc(reader.title)}</h2>`}
    <label for="body">My note</label>
    <textarea id="body" rows="9" maxlength="12000" placeholder="Write a key fact, question or memory aid…">${esc(n && n.body)}</textarea>
    <p class="foot">Saved on this phone under Saved → My notes.</p>
    ${n?button('delete','Delete my note','link danger'):''}
    <div id="confirm" role="alert"></div>
  </div>`;
}
function confirmChange(text, action, label) {
  $('confirm').innerHTML = `<div class="confirm">${esc(text)}<div>${button('cancel','Cancel','link')}${button(action,label,'link danger')}</div></div>`;
  $('confirm').scrollIntoView({block:'nearest'});
}
function commit(deleting) {
  const title = editor.standalone ? $('noteTitle').value.trim() : reader.title;
  const body = $('body').value.trim();
  if(!deleting && (!title || !body)) {
    notify('Enter a title and some text before saving.');
    $(!title?'noteTitle':'body').focus(); return;
  }
  const updated=Object.assign({},notes);
  if(deleting) delete updated[editor.id];
  else updated[editor.id]={title,body,updated:Date.now()};
  if(!persist('notes',updated)) return;
  notes=updated;
  if(!deleting && !editor.existing && editor.standalone) {savedView='notes'; category=''; locationY=0;}
  editor=null;
  render();
  if(!reader) restorePosition();
  notify(deleting?'Your note was deleted.':'Note saved.');
}
function startQuiz() {
  const pool=library.filter(i=>!practiceTopic || i.category===practiceTopic);
  for(let i=pool.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1));
    const swap=pool[i]; pool[i]=pool[j]; pool[j]=swap;
  }
  quiz = {items:pool.slice(0,5), answers:[], index:0};
  render();
}
function quizView() {
  if (!quiz) {
    return `<div class="practice"><div class="quizIntro">${icon('quiz',32)}<h1>Five quick questions</h1><p>Practise exam fundamentals with an explanation after every answer.</p></div>
      <h2>Choose a topic</h2><div class="topicChoices">${[''].concat(topics.filter(t=>library.some(i=>i.category===t))).map(t=>button('choose',t?topicMark(t):icon('library',18)+'Mixed topics',practiceTopic===t?'selected':'',t,`aria-pressed="${practiceTopic===t}"`)).join('')}</div>
      ${button('start','Start quiz'+icon('right',19),'primary wide')}
      ${lastQuiz?`<p class="foot">Last result · ${esc(lastQuiz.topic)} · ${lastQuiz.score} out of ${lastQuiz.total}</p>`:''}</div>`;
  }
  const i = quiz.index, total = quiz.items.length;
  if(i>=total) {
    return `<div class="practice"><div class="quizIntro"><h1>${lastQuiz.score} out of ${total}</h1><p>${esc(lastQuiz.topic)} · Quiz complete</p></div>
      <h2>Answer review</h2>
      ${quiz.items.map((v,n)=>`<div class="review"><h3>${icon(v.answer===quiz.answers[n]?'check':'close',18)}${esc(v.question)}</h3><p>${esc(v.options[v.answer])}</p></div>`).join('')}
      ${button('start','Play again','primary wide')}${button('finish','Choose another topic','link wide')}</div>`;
  }
  const item=quiz.items[i], answer=quiz.answers[i], done=answer!==undefined;
  return `<div class="question">
    <div class="question-meta">${topicMark(item.category)}<span>${i+1} / ${total}</span></div>
    <div class="track"><div style="width:${(i+1)*100/total}%"></div></div>
    <h1>${esc(item.question)}</h1>
    ${item.options.map((o,n)=>button('answer',`<span>${String.fromCharCode(65+n)}</span>${esc(o)}`,
      'choice '+(done?(n===item.answer?'correct':n===answer?'incorrect':''):''),n,done?'disabled':'')).join('')}
    ${done?`<div class="feedback" role="status"><h3>${answer===item.answer?'Correct':'Correct answer · '+String.fromCharCode(65+item.answer)}</h3>
      <p>${esc(item.explanation)}</p></div>${button('continue',i===total-1?'See results':'Next question'+icon('right',18),'primary wide')}`:''}
  </div>`;
}
function rememberPosition() {
  locationY=window.scrollY;
  topicX=$('topics')?$('topics').scrollLeft:0;
  const bar=document.querySelector('.banner .track div');
  lastProgress=bar?bar.style.width:null;
}
function restorePosition() {
  window.scrollTo(0,locationY);
  if ($('topics')) $('topics').scrollLeft=topicX;
  const bar=document.querySelector('.banner .track div');
  if(bar && lastProgress) {
    const end=bar.style.width;
    bar.style.width=lastProgress;
    requestAnimationFrame(()=>requestAnimationFrame(()=>bar.style.width=end));
  }
}
function render(keep=false) {
  if(keep && !reader && !editor) rememberPosition();
  top();
  $('main').innerHTML=editor?editView():reader?detail(reader):current==='quiz'?quizView():list();
  if(keep && !reader && !editor) restorePosition(); else window.scrollTo(0,0);
}
function section(s) {
  current=s;
  category='';
  pageSize=25;
  reader=editor=quiz=null;
  daily=day='';
  month=months[0] || '';
  if(s==='saved') savedView='bookmarks';
  render();
}
window.backInApp = () => {
  if(editor) {
    const n=editor.existing;
    if($('body').value!==(n?n.body:'') || (editor.standalone && $('noteTitle').value!==(n?n.title:''))) {
      confirmChange('Discard your unsaved changes?','discard','Discard'); return true;
    }
    editor=null;
    render();
    if(!reader) restorePosition();
  } else if(reader) {
    reader=null; render(); restorePosition();
  } else if(current==='search') {
    current=beforeSearch.current; category=beforeSearch.category; pageSize=beforeSearch.size;
    render(); window.scrollTo(0,beforeSearch.y);
    if($('topics')) $('topics').scrollLeft=beforeSearch.x;
  } else if(quiz) {
    quiz=null; render();
  } else if(current!=='brief' || daily || category) section('brief');
  else return false;
  return true;
};
document.addEventListener('click',ev=>{
  const el=ev.target.closest('button[data-action]');
  if(!el || el.disabled) return;
  $('notice').hidden=true;
  const key=el.dataset.key;
  switch(el.dataset.action) {
    case 'section': section(key); break;
    case 'filter': {
      category=key; pageSize=25;
      const x=$('topics').scrollLeft;
      $('main').innerHTML=list();
      $('topics').scrollLeft=x;
      const chip=$('topics').querySelector('.selected');
      $('topics').scrollLeft=chip.offsetLeft - ($('topics').clientWidth-chip.offsetWidth)/2;
      break;
    }
    case 'more': pageSize+=25; render(true); break;
    case 'refresh': sync(true); break;
    case 'search':
      beforeSearch={current,category,size:pageSize,x:$('topics')?$('topics').scrollLeft:0,y:window.scrollY};
      query=category=''; current='search'; pageSize=25; render(); $('searchBox').focus(); break;
    case 'savedView': savedView=key; category=''; pageSize=25; render(); break;
    case 'open':
    case 'next': openNote(key); break;
    case 'back': window.backInApp(); break;
    case 'save': {
      const exists=bookmarks.includes(key);
      const update=exists?bookmarks.filter(x=>x!==key):[key].concat(bookmarks);
      if(!persist('bookmarks',update)) break;
      bookmarks=update;
      if(current==='saved' && !reader) render(true); else el.outerHTML=bookmarkButton({id:key});
      notify(exists?'Bookmark removed.':'Bookmark saved.');
      break;
    }
    case 'source':
      if(device) device.openSource(reader.url);
      else window.open(reader.url,'_blank','noopener,noreferrer');
      break;
    case 'new': rememberPosition(); editNote('mine-'+Date.now()); break;
    case 'annotate': editNote(reader.id); break;
    case 'commit': commit(false); break;
    case 'delete': confirmChange('Delete your personal note?','remove','Delete'); break;
    case 'remove': commit(true); break;
    case 'cancel': $('confirm').textContent=''; break;
    case 'discard': editor=null; render(); if(!reader) restorePosition(); break;
    case 'choose': practiceTopic=key; render(true); break;
    case 'start': startQuiz(); break;
    case 'answer':
      if(quiz.answers.length!==quiz.index) break;
      quiz.answers.push(Number(key)); render();
      document.querySelector('.feedback').scrollIntoView({block:'nearest'}); break;
    case 'continue':
      if(++quiz.index===quiz.items.length) {
        const score=quiz.items.filter((q,index)=>q.answer===quiz.answers[index]).length;
        lastQuiz={score,total:quiz.items.length,topic:practiceTopic||'Mixed topics'};
        persist('score',lastQuiz);
      }
      render(); break;
    case 'finish': quiz=null; render(); break;
  }
});
document.addEventListener('change',ev=>{
  const sel=ev.target;
  if(sel.id==='briefDate') daily=sel.value;
  else if(sel.id==='month') {month=sel.value; day='';}
  else if(sel.id==='day') day=sel.value;
  else return;
  category=''; pageSize=25; render();
});
let searchTimer;
document.addEventListener('input',ev=>{
  if(ev.target.id!=='searchBox') return;
  query=ev.target.value;
  clearTimeout(searchTimer);
  searchTimer=setTimeout(()=>{
    if(current==='search' && !reader && !editor) {
      category=''; pageSize=25; $('main').innerHTML=list(); window.scrollTo(0,0);
    }
  },150);
});
document.addEventListener('keydown',ev=>{
  if(ev.key==='Escape') window.backInApp();
  if(ev.key==='Enter' && ev.target.id==='searchBox') ev.target.blur();
});
function asset(name, done) {
  const xhr=new XMLHttpRequest();
  xhr.open('GET',name);
  xhr.onload=()=>{
    try { if(xhr.status===200) {const json=JSON.parse(xhr.responseText); done(json); return;} }
    catch (e) { console.error(e); }
    xhr.onerror();
  };
  xhr.onerror=()=>{ $('main').innerHTML='<p class="subtitle">Unable to open the study files. Please restart the app.</p>'; };
  xhr.send();
}
asset('library.json',data=>{
  library=data;
  asset('edition.json',stories=>{
    edition=stories;
    const running=calendar();
    render();
    if(running) followJob(); else sync(false);
    setInterval(()=>{ if(!document.hidden) window.resumeBrief(); },30*60000);
  });
});
})();
