import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { verifySource } from './verify-development.mjs';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
mkdirSync('.hatty-check',{recursive:true});
function report(message){
  console.log(message);
  appendFileSync('.hatty-check/startup.log',new Date().toISOString()+' '+message+'\n');
}
async function launch(){
  const stamp='node_modules/.hatty-lock';
  const hash=createHash('sha256').update(readFileSync('package-lock.json')).digest('hex');
  report('Node '+process.version+' · checking dependencies');
  if(!existsSync('node_modules/vite/bin/vite.js') || !existsSync(stamp) || readFileSync(stamp,'utf8')!==hash){
    report('Installing dependencies. This can take a few minutes on the first run.');
    const args=['ci','--include=dev','--no-audit','--no-fund','--fetch-retries=2'];
    const result=process.platform==='win32'
      ? spawnSync('cmd.exe',['/d','/c','npm.cmd',...args],{stdio:'inherit'})
      : spawnSync('npm',args,{stdio:'inherit'});
    if(result.error)throw result.error;
    if(result.status!==0)throw Error('npm ci failed. See the npm error above.');
    writeFileSync(stamp,hash);
  }
  report('Starting Vite on the Windows loopback address...');
  const {createServer}=await import('vite');
  const server=await createServer({server:{host:'127.0.0.1',port:5173,strictPort:false,open:false},clearScreen:false});
  try{
    await server.listen();
    const address=server.resolvedUrls.local[0];
    await verifySource(address);
    report('LIVE · '+address+' · source and Vite client verified');
    report('Keep this window open. Changes to the source will refresh your browser.');
    server.openBrowser();
  }catch(error){
    await server.close();
    throw error;
  }
}
launch().catch(error=>{
  report('Failed: '+error.message);
  process.exitCode=1;
});
