import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const css = read('src/edition.css');
const html = read('phase2-sample.html')
  .replace('/* EDITION_CSS */', () => css)
  .replace('ICON_DATA', 'data:image/svg+xml;base64,' + Buffer.from(read('public/favicon.svg')).toString('base64'));
const nodes = new Map();
const el = id => nodes.get(id);
for (const [,id] of html.matchAll(/\bid="([^"]+)"/g)) {
  nodes.set(id, {value:'',setAttribute(k,v){this[k]=v},showModal(){this.open=true},close(){this.open=false}});
}
let click;
const classList = { toggle(){} };
const document = {getElementById:el,querySelectorAll:()=>[],body:{classList},documentElement:{classList},addEventListener(name,fn){click=fn}};
vm.runInNewContext(html.split('<script>')[1].split('</script>')[0],{document});
const press = dataset=> click({target:{closest:()=>({dataset})}});
assert.match(el('feed').innerHTML,/last bitcoin/);
press({edition:'world'});
assert.match(el('feed').innerHTML,/satellites/);
press({layout:'wire'});
assert.match(el('feed').innerHTML,/class="row"/);
press({layout:'grid'});
assert.match(el('feed').innerHTML,/class="cards"/);
press({articleIdx:'0'});
assert.ok(el('reader').open);
el('save').onclick();
press({topic:'Saved'});
assert.match(el('feed').innerHTML,/satellites/);
assert.doesNotMatch(el('feed').innerHTML,/ice core/);
el('search').value='not a match';
el('search').oninput();
assert.match(el('feed').innerHTML,/Open an article/);
press({layout:'front'});
assert.equal(el('search').value,'');
el('ticker').onclick();
assert.equal(el('top-sub-bar').hidden,true);
const source = read('src/App.tsx');
assert.match(source,/viewMode === 'front' &&/);
assert.match(source,/viewMode === 'wire' \?/);
for(const zone of ['1021','1007'])assert.ok(source.includes('zoneId="'+zone+'"'));
for(const file of ['cards/SponsoredCard','views/TerminalWireView'])assert.match(read('src/components/'+file+'.tsx'),/zoneId="1015"/);
assert.match(read('index.html'),/cdn.apitiny.net/);
assert.match(read('src/main.tsx'),/edition.css/);
assert.equal(css.split('{').length,css.split('}').length);
console.log('PASS: offline edition, layouts, reader, bookmarks, search and ticker. Source references all ad placements.');
if(process.argv.includes('--preview'))writeFileSync(new URL('Hatty-Phase-2.html',import.meta.url),html);
