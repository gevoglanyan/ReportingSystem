import { readFile } from 'node:fs/promises';
import path from 'node:path';

const SCRIPTS = ['01-core.js', '02-overview.js', '03-reports.js', '04-render.js', '05-events.js'];
const read = file => readFile(path.join(process.cwd(), 'private', file), 'utf8');

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'private, no-store');
  res.end(JSON.stringify(body));
}

async function checkMember(token) {
  const url = process.env.VITE_SUPABASE_URL, key = process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Supabase environment variables are missing');
  const r = await fetch(`${url}/rest/v1/rpc/is_flash_member`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (r.status === 401 || r.status === 403) return 401;
  if (!r.ok) throw new Error(`Supabase answered ${r.status}`);
  return (await r.json()) === true ? 200 : 403;
}

export default async function handler(req, res) {
  const token = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(req.headers.authorization || '')?.[1];
  if (!token) return send(res, 401, { error: 'Sign in first' });
  try {
    const status = await checkMember(token);
    if (status !== 200) return send(res, status, { error: status === 403 ? 'Not on the member list' : 'Sign in again' });
    const [html, sapRef, ...scripts] = await Promise.all([
      read('app.html'), read('sap-reference.b64'), ...SCRIPTS.map(f => read('js/' + f)),
    ]);
    send(res, 200, { html, sapRef: sapRef.trim(), scripts: SCRIPTS.map((name, i) => ({ name, code: scripts[i] })) });
  } catch (err) {
    console.error(err);
    send(res, 500, { error: "The app couldn't be loaded" });
  }
}
