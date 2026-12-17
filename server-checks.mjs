// An HTTP fixture tests the development launcher independently of Vite and npm.
import http from 'node:http';
import {verifySource} from './verify-development.mjs';
import assert from 'node:assert/strict';
const pages={
  '/':'<script src="/@vite/client"></script><script src="/src/main.tsx"></script>',
  '/src/main.tsx':'import App from "./App.tsx"',
  '/src/App.tsx':'main-feed',
  '/src/edition.css':'.edition-head{}'
};
const server=http.createServer((req,res)=>{
  res.setHeader('Connection','close');
  if(Object.hasOwn(pages,req.url))res.end(pages[req.url]);
  else res.writeHead(404).end();
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const address='http://127.0.0.1:'+server.address().port+'/';
try {
  await verifySource(address);
  delete pages['/src/App.tsx'];
  await assert.rejects(verifySource(address),/404/);
  pages['/']='<script src="assets/index-old.js"></script>';
  await assert.rejects(verifySource(address),/source preview/);
  console.log('PASS: source preview checks detect missing modules and old builds.');
} finally {server.close()}
