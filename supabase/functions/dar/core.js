// منطق الخدمة. st هو مخزن البيانات (Supabase بالحقيقة، وذاكرة بالفحص).
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const TYPES = { 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/aac': 'aac' };
const str = (v, n) => String(v ?? '').trim().slice(0, n);
const int = (v, a, b) => { const n = Math.round(Number(v)); return v != null && v !== '' && n >= a && n <= b ? n : null; };
class Bad extends Error { constructor(s, m) { super(m); this.status = s; } }
export const hash = async (k) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k)))].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function handle(b, key, st) {
  try {
    if (!key || key.length > 200) throw new Bad(403, 'link');
    const me = await st.link(await hash(key));
    if (!me) throw new Bad(403, 'link');
    const id = () => { if (!UUID.test(b.id)) throw new Bad(400, 'id'); return b.id; };
    const person = async () => { const p = (await st.people()).find((p) => p.id === b.person); if (!p) throw new Bad(400, 'person'); return p.id; };
    const mine = (s) => { if (!s || (me.role !== 'keeper' && s.link !== me.id)) throw new Bad(404, 'story'); return s; };

    if (b.op === 'hello') {
      const done = (await st.stories()).filter((s) => s.status !== 'pending').map((s) => ({ person: s.person, q: s.q }));
      return ok({ name: me.name, self: me.person, people: (await st.people()).map(({ id, name }) => ({ id, name })), done });
    }
    if (b.op === 'begin') {
      const type = str(b.type, 60).split(';')[0], ext = TYPES[type];
      if (!ext) throw new Bad(400, 'type');
      const old = await st.story(id());
      if (old) { mine(old); if (old.status !== 'pending') return ok({ done: true }); return ok({ url: await st.upUrl(old.path) }); }
      if (await st.count() >= 3000) throw new Bad(429, 'full');
      const q = str(b.q, 300), path = b.id + '.' + ext;
      await st.addStory({ id: b.id, person: await person(), q, title: q.split(':')[0] || 'حكاية', teller: me.name, path, type, secs: int(b.secs, 0, 86400), status: 'pending', link: me.id, at: new Date().toISOString() });
      return ok({ url: await st.upUrl(path) });
    }
    if (b.op === 'finish') {
      const s = mine(await st.story(id()));
      if (s.status === 'pending') { if (!(await st.has(s.path))) throw new Bad(409, 'upload'); await st.setStory(s.id, { status: 'new' }); }
      return ok({ done: true });
    }

    if (me.role !== 'keeper') throw new Bad(403, 'role');
    if (b.op === 'list') return ok({ people: await st.people(), stories: (await st.stories()).filter((s) => s.status !== 'pending').map(({ path, link, ...s }) => ({ ...s, audio: !!path })) });
    if (b.op === 'audio') { const s = mine(await st.story(id())); if (!s.path) throw new Bad(404, 'audio'); return ok({ url: await st.downUrl(s.path) }); }
    if (b.op === 'save') {
      const f = { person: await person(), title: str(b.title, 120) || 'حكاية', text: str(b.text, 40000), teller: str(b.teller, 80), year: int(b.year, 1, 2200), place: str(b.place, 80), status: 'done' };
      const old = await st.story(id());
      if (old) await st.setStory(b.id, f);
      else { if (!f.text) throw new Bad(400, 'text'); await st.addStory({ ...f, id: b.id, q: str(b.q, 300), link: me.id, at: new Date().toISOString() }); }
      return ok({ done: true });
    }
    if (b.op === 'del') { const s = await st.story(id()); if (s) { if (s.path) await st.rm(s.path); await st.delStory(s.id); } return ok({ done: true }); }
    if (b.op === 'person') {
      const name = str(b.name, 60); if (!name || !/^[\w-]{1,40}$/.test(b.id)) throw new Bad(400, 'name');
      await st.putPerson({ id: b.id, name, rel: str(b.rel, 60), born: int(b.born, 1, 2200), place: str(b.place, 80), ord: int(b.ord, 0, 999) ?? 1 });
      return ok({ done: true });
    }
    throw new Bad(400, 'op');
  } catch (e) {
    if (e instanceof Bad) return { status: e.status, body: { error: e.message } };
    console.error(e); return { status: 500, body: { error: 'server' } };
  }
}
const ok = (body) => ({ status: 200, body });
