import '@fontsource/anton/latin-400.css';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import './styles/reports.css';
import './styles/app.css';
import { supabase } from './supabase.js';
import { openStore } from './cloud-store.js';

const $ = s => document.querySelector(s);
let started = false;

function showLogin(msg = '', signedIn = false) {
  $('#booting').hidden = true;
  $('#login').hidden = false;
  $('#loginMsg').textContent = msg;
  $('#loginOut').hidden = !signedIn;
  $('#loginGo').disabled = false;
}

async function start(session) {
  if (started) return;
  started = true;
  $('#login').hidden = true;
  $('#booting').hidden = false;
  try {
    const r = await fetch('/api/app', { headers: { Authorization: `Bearer ${session.access_token}` }, cache: 'no-store' });
    if (r.status === 403) { started = false; return showLogin("This account isn't on the member list yet. Ask your admin to add it.", true); }
    if (r.status === 401) { started = false; await supabase.auth.signOut({ scope: 'local' }); return showLogin('Your session ended. Sign in again.'); }
    if (!r.ok) throw new Error('The app could not be loaded');
    const app = await r.json();

    const store = await openStore(supabase, state => {
      const el = $('#syncMsg');
      if (el) el.textContent = { saving: 'Saving team settings…', saved: 'Team settings saved', error: "Team settings aren't saving. Retrying…" }[state];
      document.body.classList.toggle('sync-error', state === 'error');
    });
    window.flashStore = store;
    window.flashCloud = { supabase, user: session.user };
    addEventListener('beforeunload', e => { if (store.busy) { store.flush(); e.preventDefault(); e.returnValue = ''; } });

    $('#app').innerHTML = app.html;
    $('#sapRefGz').textContent = app.sapRef;
    for (const { name, code } of app.scripts) {
      const s = document.createElement('script');
      s.textContent = `${code}\n//# sourceURL=${name}`;
      document.body.append(s);
    }
    $('#booting').hidden = true;
  } catch (err) {
    console.error(err);
    started = false;
    showLogin("Couldn't load the app. Check your connection and refresh the page.", true);
  }
}

$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  $('#loginGo').disabled = true;
  $('#loginMsg').textContent = 'Signing in…';
  const { data, error } = await supabase.auth.signInWithPassword({ email: $('#email').value.trim(), password: $('#password').value });
  $('#password').value = '';
  if (error) return showLogin(error.status === 400 ? "That email and password don't match." : "Couldn't sign in. Try again in a moment.");
  start(data.session);
});
$('#loginOut').addEventListener('click', async () => { await supabase.auth.signOut({ scope: 'local' }); showLogin(); });

if (!supabase) showLogin('Setup needed: add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');
else supabase.auth.getSession().then(({ data }) => { data.session ? start(data.session) : showLogin(); });
