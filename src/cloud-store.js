const LOCAL = new Set(['evcTheme']);

export async function openStore(supabase, onStatus) {
  const { data, error } = await supabase.from('flash_settings').select('key,value');
  if (error) throw error;
  const map = new Map(data.map(r => [r.key, r.value]));
  const waiting = new Set();
  let timer = 0, saving = false;

  async function flush() {
    clearTimeout(timer);
    if (saving || !waiting.size) return;
    saving = true;
    const keys = [...waiting];
    waiting.clear();
    onStatus('saving');
    const rows = keys.map(key => ({ key, value: map.get(key) }));
    const { error } = await supabase.from('flash_settings').upsert(rows);
    saving = false;
    if (error) {
      keys.forEach(k => waiting.add(k));
      onStatus('error');
      timer = setTimeout(flush, 5000);
    } else if (waiting.size) flush();
    else onStatus('saved');
  }

  return {
    getItem: k => LOCAL.has(k) ? localStorage.getItem(k) : map.get(k) ?? null,
    setItem(k, v) {
      v = String(v);
      if (LOCAL.has(k)) return localStorage.setItem(k, v);
      if (map.get(k) === v) return;
      map.set(k, v);
      waiting.add(k);
      clearTimeout(timer);
      timer = setTimeout(flush, 600);
    },
    removeItem: k => { if (LOCAL.has(k)) localStorage.removeItem(k); },
    flush,
    get busy() { return saving || waiting.size > 0; },
  };
}
