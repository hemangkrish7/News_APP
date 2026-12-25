'use strict';
// Exercise the application's schema and SELECTs using the host SQLite engine.
const {DatabaseSync}=require('node:sqlite');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const store=fs.readFileSync('src/in/ga/learner/NewsStore.java','utf8');
const db=new DatabaseSync(':memory:');
for(const [,statement] of store.matchAll(/db\.execSQL\("([^"]*)"\);/g)) db.exec(statement);
const [,select,order]=store.match(/String sql = "([^"]+)" \+\s*"([^"]+)";/);
const query=db.prepare(select+order);
const insert=db.prepare('INSERT INTO news (id,day,body,keywords) VALUES(?,?,?,?)');
const update=db.prepare('UPDATE news SET body=?, keywords=?, day=? WHERE id=?');
const page=(prefix='',term='',skip=0)=>query.all(prefix,prefix+'~',term.toLowerCase(),String(skip)).map(r=>JSON.parse(r.body));
const assets=process.env.GA_ASSETS || 'assets';
const stories=JSON.parse(fs.readFileSync(assets+'/edition.json','utf8'));
const library=JSON.parse(fs.readFileSync(assets+'/library.json','utf8'));
assert.equal(new Set(library.concat(stories).map(i=>i.id)).size,stories.length+library.length);
for (const i of stories.concat(library)) {
  assert.ok(i.title && i.summary && i.source && i.points.length>=2 && new URL(i.url).protocol==='https:');
  if (i.id.startsWith('base-')) {
    assert.equal(new Set(i.options).size,4);
    assert.ok(i.options[i.answer] && i.question && i.explanation);
  }
}
function save(item) {
  const body=JSON.stringify(item);
  const terms=[item.title,item.source,item.category,item.summary,item.points.join(' ')].join(' ').toLowerCase();
  if (!update.run(body,terms,item.date,item.id).changes) insert.run(item.id,item.date,body,terms);
}
for(let i=0;i<2;i++) stories.forEach(save);
assert.equal(page().length,stories.length);
assert.equal(page('2026-12').length,20);
assert.equal(page('2026-12-23').length,5);
assert.ok(page('','rBI').length>0);
assert.equal(page('','%').length,stories.filter(i=>JSON.stringify(i).includes('%')).length);
db.exec('BEGIN');
save({...stories[0],title:'New version'});
assert.equal(page()[0].title,'New version');
db.exec('ROLLBACK');
assert.equal(page()[0].title,stories[0].title);
for(let i=0;i<211;i++)save({...stories[0],id:'extra-'+i,date:'2026-11-30'});
assert.equal(page('2026-11').length,100);
assert.equal(page('2026-11','',200).length,11);
assert.equal(page('2026-12').length,20);
assert.equal(page('2027').length,0);
db.close();
console.log('Verified the SQLite schema, day/month filtering, pagination, search, upsert and rollback. Verified '+library.length+' lessons and '+stories.length+' starter stories.');
