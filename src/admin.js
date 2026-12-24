// The owner's page: who comes, what they write, and a few levers. Everything is asked from server/admin.js with the
// password in a header; it is kept only until this tab is closed. Names and notes are text from strangers: textContent only.
const $ = (id) => document.getElementById(id), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const num = (n) => Math.round(n || 0).toLocaleString('en-IN'), stars = (n) => '★'.repeat(n).padEnd(5, '☆'), day = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' }), time = (at) => new Date(at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
let key = '', data = null, show = 'open'; try { key = sessionStorage.getItem('ponman.keeper') || ''; } catch { /* asked again each time */ }
const WHY = { password: 'That password is not right.', closed: 'This page is not switched on yet: set a password of at least 16 characters with npm run password.', 'slow down': 'Too many tries. Wait a minute.', store: 'The database did not answer. Try again.' };

async function ask(body) {
  let r, a; try { r = await fetch('/api/admin', { method: body ? 'POST' : 'GET', cache: 'no-store', headers: { authorization: `Bearer ${encodeURIComponent(key)}`, ...(body && { 'content-type': 'application/json' }) }, ...(body && { body: JSON.stringify(body) }) }); a = await r.json(); } catch { throw new Error('No connection to the server.'); }
  if (!r.ok) { const e = new Error(WHY[a.error] || 'That did not work.'); e.lock = r.status === 401; throw e; } return a;
}
function lock(text = '') { key = ''; data = null; try { sessionStorage.removeItem('ponman.keeper'); } catch { /* nothing kept */ } $('desk').hidden = true; $('lock').hidden = false; $('lockTell').textContent = text; $('key').value = ''; $('key').focus(); }
const failed = (e) => { if (e.lock || !data) lock(e.message); else $('tell').textContent = e.message; };
async function load() { data = await ask(); try { sessionStorage.setItem('ponman.keeper', key); } catch { /* asked again */ } $('lock').hidden = true; $('desk').hidden = false; $('tell').textContent = ''; $('newsText').value = data.news; draw(); }
const act = (b, body, then) => { b.disabled = true; $('tell').textContent = ''; ask(body).then(then).catch(failed).finally(() => { b.disabled = false; }); };
const button = (text, tap, cls = '') => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', () => tap(b)); return b; };

function draw() { $('when').textContent = `as of ${time(data.now)}`; players(); feedback(); realms(); }
function players() {
  const D = data.days, t = D.at(-1), A = data.all, sum = (k) => D.reduce((s, d) => s + (d[k] || 0), 0), w = sum('waits');
  const tile = (n, text) => { const d = el('div'); d.append(el('b', '', n), el('span', '', text)); return d; };
  $('tiles').replaceChildren(tile(num(t.visitors), 'visitors today'), tile(num(t.players), 'started flying today'), tile(num(A.newcomers), 'new people so far'), tile((A.minutes || 0) < 600 ? ((A.minutes || 0) / 60).toFixed(1) : num(A.minutes / 60), 'hours flown so far'), tile(w ? `${num(sum('waited') / w)} s` : '–', 'average loading time'), tile(num(data.board.hour), 'Realms scoring in the last hour'));
  $('charts').replaceChildren(chart('Visitors', 'visitors'), chart('Started flying', 'players'), chart('Minutes flown', 'minutes'));
  const cols = [['visitors', 'Visitors'], ['newcomers', 'New'], ['phones', 'On a phone'], ['players', 'Started flying'], ['opens', 'Page opened'], ['flights', 'Flights'], ['minutes', 'Minutes']], head = el('tr'); head.append(el('th', '', 'Day'), ...cols.map(([, n]) => el('th', '', n)));
  $('table').replaceChildren(head, ...[...D].reverse().map((d) => { const r = el('tr'); r.append(el('td', '', day(d.day)), ...cols.map(([k]) => el('td', '', num(d[k])))); return r; }));
}
function chart(name, k) {
  const D = data.days, top = Math.max(1, ...D.map((d) => d[k] || 0)), f = el('figure'), c = el('figcaption'), rest = `most in a day: ${num(Math.max(0, ...D.map((d) => d[k] || 0)))}`, tell = el('span', '', rest), p = el('div', 'plot'), ends = el('div', 'ends'); c.append(el('b', '', name), tell);
  for (const d of D) { const b = el('button'), i = el('i'), text = `${day(d.day)}: ${num(d[k])}`; b.type = 'button'; b.setAttribute('aria-label', `${name}, ${text}`); i.style.height = d[k] ? `max(3px, ${100 * d[k] / top}%)` : '0'; b.append(i); for (const e of ['pointerenter', 'focus']) b.addEventListener(e, () => { tell.textContent = text; }); for (const e of ['pointerleave', 'blur']) b.addEventListener(e, () => { tell.textContent = rest; }); p.append(b); }
  ends.append(el('span', '', day(D[0].day)), el('span', '', 'today')); f.append(c, p, ends); return f;
}
function feedback() {
  const S = data.stars, n = Object.values(S).reduce((a, b) => a + b, 0), most = Math.max(1, ...Object.values(S)), N = data.notes, low = (q) => q.stars <= 3;
  $('stars').replaceChildren(el('p', 'avg', n ? `${(Object.entries(S).reduce((a, [k, v]) => a + k * v, 0) / n).toFixed(1)} stars on average, from ${num(n)} ${n === 1 ? 'player' : 'players'}` : 'No stars yet.'), ...(n ? [5, 4, 3, 2, 1].map((k) => { const r = el('div', 'row'), t = el('span'), i = el('i'); i.style.width = `${100 * (S[k] || 0) / most}%`; t.append(i); r.append(el('span', 'starline', stars(k)), t, el('b', '', num(S[k]))); return r; }) : []));
  const sets = { open: ['To read', (q) => !q.done], low: ['3 stars or less', low], text: ['With words', (q) => q.text], all: ['All', () => true] };
  $('filters').replaceChildren(...Object.entries(sets).map(([k, [name, f]]) => { const b = button(`${name} (${N.filter(f).length})`, () => { show = k; feedback(); }); b.setAttribute('aria-pressed', show === k); return b; }));
  const list = N.filter(sets[show][1]); $('notes').replaceChildren(...(list.length ? list.map(note) : [el('p', 'none', 'Nothing here.')]));
}
function note(q) {
  const r = el('div', `item${q.done ? ' off' : ''}`), d = el('div'), a = el('div', 'acts'), top = el('p'); top.append(el('span', 'starline', stars(q.stars)), el('span', 'dim', `  ${time(q.at)} · ${q.device} · flown ${num(q.minutes)} min`)); d.append(top);
  if (q.text) d.append(el('p', '', q.text)); if (q.loved) d.append(el('p', 'dim', `Loved: ${q.loved}`)); if (q.better) d.append(el('p', 'dim', `Could be better: ${q.better}`));
  a.append(button(q.done ? 'Not done' : 'Done', (b) => act(b, { do: 'done', id: q.id, v: !q.done }, () => { q.done = q.done ? 0 : 1; feedback(); })), sure('Delete', 'Delete for good?', (b) => act(b, { do: 'delete', id: q.id }, () => { data.notes = data.notes.filter((x) => x !== q); data.stars[q.stars]--; feedback(); })));
  r.append(d, a); return r;
}
function sure(text, question, tap) { let armed = 0; return button(text, (b) => { if (armed) return tap(b); armed = setTimeout(() => { armed = 0; b.textContent = text; }, 4000); b.textContent = question; }, 'danger'); } // two presses, so a slip deletes nothing
function realms() {
  const B = data.board, q = $('find').value.trim().toLowerCase(), list = B.list.filter((r) => !q || [r.name, ...r.members].some((x) => x.toLowerCase().includes(q)));
  $('realmTell').textContent = `${num(B.realms)} in all · ${num(B.day)} scored in the last day · ${num(B.week)} in the last week. Hiding one takes it off the public board; its players can still fly.`;
  $('realms').replaceChildren(...(list.length ? list.map((r) => { const i = el('div', `item${r.hidden ? ' off' : ''}`), d = el('div'), a = el('div', 'acts'); d.append(el('b', '', r.name), el('p', 'dim', `level ${r.level} · ${num(r.score)} points this week · last points ${time(r.at)}${r.hidden ? ' · hidden' : ''}`)); if (r.members.length) d.append(el('p', 'dim', r.members.join(', ')));
    if (!r.fixed) a.append(button(r.hidden ? 'Show on board' : 'Hide from board', (b) => act(b, { do: 'hide', id: r.id, v: !r.hidden }, () => { r.hidden = !r.hidden; realms(); }))); i.append(d, a); return i; }) : [el('p', 'none', 'No Realm found.')]));
}

$('lock').addEventListener('submit', (e) => { e.preventDefault(); key = $('key').value; $('lockTell').textContent = 'Opening…'; load().catch(failed); });
$('again').addEventListener('click', () => load().catch(failed)); $('leave').addEventListener('click', () => lock()); $('find').addEventListener('input', realms);
$('newsForm').addEventListener('submit', (e) => { e.preventDefault(); act(e.submitter || $('newsForm').lastElementChild, { do: 'news', text: $('newsText').value }, (a) => { data.news = $('newsText').value = a.news; $('tell').textContent = a.news ? 'Saved. Players see it from now on.' : 'Saved. No message is shown.'; }); });
if (key) load().catch(failed); else $('key').focus();
