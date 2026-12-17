export async function verifySource(address) {
  if (!address) throw Error('Vite did not report a local address.');
  async function read(path) {
    const response = await fetch(new URL(path,address),{signal:AbortSignal.timeout(30000),cache:'no-store'});
    if (!response.ok) throw Error(path+' failed with HTTP '+response.status+' — check the Vite output.');
    return response.text();
  }
  const html = await read('/');
  if (!html.includes('/@vite/client') || !html.includes('/src/main.tsx')) {
    throw Error('This is not the source preview. Check the address and project folder.');
  }
  const [main,app,css] = await Promise.all(['/src/main.tsx','/src/App.tsx','/src/edition.css'].map(read));
  if(!main.includes('App.tsx') || !app.includes('main-feed') || !css.includes('edition-head'))
    throw Error('The editable news app did not load correctly.');
}
