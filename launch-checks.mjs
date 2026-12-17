import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {pageMeta} from './src/utils/pageMeta.ts'
const read=name=>readFileSync(name,'utf8')
const html=read('index.html')
for(const part of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g))JSON.parse(part[1])
assert.match(read('src/App.tsx'),/Skip to headlines/)
assert.match(read('src/components/layout/DailyDesk.tsx'),/aria-controls="extra-tools"/)
assert.match(read('src/components/layout/SiteInfo.tsx'),/TinyAdz and Affizy/)
assert.match(html,/cdn.apitiny.net/)
assert.match(html,/affizy.network/)
assert.equal(pageMeta('crypto',null,false,'coin:ADA').url,'https://hattynews.org/?mode=crypto&coin=ADA')
assert.equal(pageMeta('world',null,true).url,'https://hattynews.org/?mode=world&edition=tech')
assert.match(pageMeta('crypto',null,false,'learn:Bitcoin').title,/Bitcoin/)
for(const fn of ['market','news','community','extract'])assert.ok(existsSync('netlify/functions/'+fn+'.ts'))
assert.match(read('netlify.toml'),/publish = "dist"/)
assert.match(read('public/_redirects'),/\/api\/\*\s+\/.netlify\/functions\/:splat/)
if(process.argv.includes('--built')){
  const out=read('dist/index.html')
  for(const [,asset] of out.matchAll(/(?:src|href)="(\/[^"]+)"/g))assert.ok(existsSync('dist'+asset),asset)
  assert(!out.includes('/src/main.tsx'))
  assert.match(read('dist/sw.js'),/index\.html/)
  for(const icon of JSON.parse(read('dist/manifest.webmanifest')).icons)assert(existsSync('dist/'+icon.src))
}
console.log('Launch checks passed for navigation, metadata, ads, privacy, and deployment files.')
