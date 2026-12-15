// tinySA HamTools companion: the common core.
// Languages, the USB link to the tinySA, the guided page every tool uses,
// connection diagrams, the measurement log and the router.
'use strict';

// ---------------------------------------------------------------- helpers
const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtMHz = (f, d = 6) => (f / 1e6).toFixed(d);
const stamp = () => new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
function download(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function el(tag, attrs = {}, html = '') {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) e[k] = v; else e.setAttribute(k, v);
  }
  if (html) e.innerHTML = html;
  return e;
}

// ---------------------------------------------------------------- languages
// Every text is an object { en: '...', it: '...' }; L() picks the language.
let lang = localStorage.getItem('hamtools-lang') || (navigator.language.startsWith('it') ? 'it' : 'en');
const L = o => (o && typeof o === 'object') ? (o[lang] ?? o.en) : (o ?? '');

const T = {
  connect: { en: 'Connect', it: 'Collega' },
  disconnect: { en: 'Disconnect', it: 'Scollega' },
  notConnected: { en: 'Not connected', it: 'Non collegato' },
  needConnect: { en: 'Connect the tinySA first.', it: 'Collega prima il tinySA.' },
  noSerial: { en: 'This browser has no Web Serial: use Chrome, Edge or Opera on a computer. The calculators and the log work anyway.',
              it: 'Questo browser non ha Web Serial: usa Chrome, Edge o Opera su un computer. Calcolatori e registro funzionano comunque.' },
  tipMenu: { en: 'Leave the tinySA on its main menu or on the classic screen while the companion measures.',
             it: 'Mentre la companion misura, lascia il tinySA sul menu principale o sulla schermata classica.' },
  before: { en: 'Before you measure', it: 'Prima di misurare' },
  youNeed: { en: 'You need', it: 'Ti serve' },
  connection: { en: 'Connection', it: 'Collegamento' },
  steps: { en: 'Steps', it: 'Passi' },
  safety: { en: 'Safety', it: 'Sicurezza' },
  reading: { en: 'Reading the result', it: 'Come leggere il risultato' },
  limits: { en: 'Limits of this measurement', it: 'Limiti di questa misura' },
  saveLog: { en: 'Save to log', it: 'Salva nel registro' },
  notes: { en: 'Notes (optional)', it: 'Note (facoltative)' },
  saved: { en: 'Saved in the log.', it: 'Salvato nel registro.' },
  nothingToSave: { en: 'Nothing to save yet: measure first.', it: 'Niente da salvare: prima misura.' },
  saveCsv: { en: 'Save CSV', it: 'Salva CSV' },
  savePng: { en: 'Save PNG', it: 'Salva PNG' },
  print: { en: 'Print / PDF', it: 'Stampa / PDF' },
  genOnBadge: { en: 'Generator ON', it: 'Generatore ACCESO' },
  off: { en: 'off', it: 'spegni' },
  exp: { en: 'experimental', it: 'sperimentale' },
  expNote: { en: 'Experimental: the controls and the commands to the tinySA are tested, but not yet a real measurement with this tool. Check the results against something you know, and report what you find.',
             it: 'Sperimentale: comandi e dialogo con il tinySA sono provati, ma non ancora una misura vera con questo strumento. Confronta i risultati con qualcosa che conosci e segnala quello che trovi.' },
};

// ---------------------------------------------------------------- the instrument
// Console over USB: every command is echoed, then its output, then "ch> ".
const dev = {
  port: null, reader: null, writer: null, wake: null, chain: Promise.resolve(), version: '',
  // received bytes: a growing buffer, so a 150 KB screen capture is not copied
  // again for every USB packet
  data: new Uint8Array(1 << 16), len: 0,
  get buf() { return this.data.subarray(0, this.len); },
  clear() { this.len = 0; },
  drop(n) { this.data.copyWithin(0, n, this.len); this.len = Math.max(0, this.len - n); },
  append(v) {
    if (this.len + v.length > this.data.length) {
      let size = this.data.length;
      while (size < this.len + v.length) size *= 2;
      const d = new Uint8Array(size); d.set(this.buf); this.data = d;
    }
    this.data.set(v, this.len); this.len += v.length;
  },
  async open() {
    this.closing = this.userClose = false; this.clear();
    this.port = await navigator.serial.requestPort({ filters: [{ usbVendorId: 0x0483 }] });
    // The default 255 byte buffer overruns during a screen capture, and the
    // browser then closes the reader.
    await this.port.open({ baudRate: 115200, bufferSize: 1 << 20 });
    this.writer = this.port.writable.getWriter();
    this.pump();
    await this.write('\r');                     // get to a clean prompt
    await this.waitText('ch> ', 1500).catch(() => {});
    await sleep(100); this.clear();
    const v = await this.cmd('version');
    this.version = v.trim().split(/\r?\n/)[0];
    input = '';
    // The page adds the external attenuator itself: an external gain left set
    // on the tinySA (its transmitter check uses one) would count it twice.
    // Set it to 0 and put the old value back on disconnect.
    this.extGain = 0;
    const g = (await this.cmd('ext_gain')).trim().split(/\r?\n/).pop();
    if (isFinite(+g) && +g !== 0) { this.extGain = +g; await this.cmd('ext_gain 0'); }
  },
  async close() {
    this.closing = this.userClose = true;
    try { await this.cmdNow('resume'); } catch (e) {}   // the scan command leaves the sweep paused
    if (this.extGain) { try { await this.cmdNow(`ext_gain ${this.extGain}`); } catch (e) {} this.extGain = 0; }
    try { await this.reader.cancel(); } catch (e) {}
    await sleep(50);
    try { this.writer.releaseLock(); await this.port.close(); } catch (e) {}
    this.port = null; this.version = ''; this.closing = this.userClose = false;
  },
  async pump() {
    // A read error that is not fatal (an overrun, a framing error) ends this
    // reader only: take a new one while the port is readable.
    while (this.port && this.port.readable) {
      this.reader = this.port.readable.getReader();
      try {
        for (;;) {
          const { value, done } = await this.reader.read();
          if (done) { this.closing = true; break; }   // the port is gone
          this.append(value);
          if (this.wake) this.wake();
        }
      } catch (e) {
        console.warn('serial read:', e);
      } finally {
        try { this.reader.releaseLock(); } catch (e) {}
      }
      if (this.closing) break;
    }
    if (this.port && !this.userClose) { this.port = null; App.disconnected(); }
  },
  write(s) { return this.writer.write(new TextEncoder().encode(s)); },
  indexOf(text, from = 0) {
    const p = new TextEncoder().encode(text);
    outer: for (let i = from; i <= this.buf.length - p.length; i++) {
      for (let j = 0; j < p.length; j++) if (this.buf[i + j] !== p[j]) continue outer;
      return i;
    }
    return -1;
  },
  async waitFor(test, ms) {
    const end = Date.now() + ms;
    for (;;) {
      const r = test(); if (r !== undefined) return r;
      if (!this.port) throw new Error('disconnected');
      const left = end - Date.now();
      if (left <= 0) throw new Error('timeout');
      await new Promise(res => { this.wake = res; setTimeout(res, Math.min(left, 200)); });
    }
  },
  waitText(text, ms) { return this.waitFor(() => { const i = this.indexOf(text); return i < 0 ? undefined : i; }, ms); },
  // one command at a time, in order
  run(fn) { const p = this.chain.then(fn, fn); this.chain = p.catch(() => {}); return p; },
  cmd(line, ms = 15000) { return this.run(() => this.cmdNow(line, ms)); },
  async cmdNow(line, ms = 15000) {
    if (!this.port) throw new Error(L(T.needConnect));
    this.clear();
    await this.write(line + '\r');
    let end;
    try { end = await this.waitText('ch> ', ms); }
    catch (e) { throw new Error(`${line.split(' ')[0]}: ${e.message}`); }
    const text = new TextDecoder().decode(this.buf.slice(0, end));
    this.drop(end + 4);
    const nl = text.indexOf('\n');                // drop the echo
    return nl < 0 ? '' : text.slice(nl + 1);
  },
  capture(w = 320, h = 240) {
    return this.run(async () => {
      if (!this.port) throw new Error(L(T.needConnect));
      this.clear();
      await this.write('capture\r');
      const at = (await this.waitText('capture\r\n', 3000)) + 9;
      const n = w * h * 2;
      await this.waitFor(() => this.buf.length >= at + n ? true : undefined, 10000);
      const px = this.buf.slice(at, at + n);
      await this.waitFor(() => this.indexOf('ch> ', at + n) >= 0 ? true : undefined, 3000).catch(() => {});
      this.clear();
      return px;
    });
  },
};

let input = '';                                 // 'low' or 'high', as last set
async function setInput(stopHz) {
  const want = stopHz > 350e6 ? 'high' : 'low';
  if (want !== input) { await dev.cmd(`mode ${want} input`); input = want; }
}
// One sweep: arrays of frequency (Hz) and level (dBm at the tinySA input)
async function scan(startHz, stopHz, points = 290) {
  await setInput(stopHz);
  const out = await dev.cmd(`scan ${Math.round(startHz)} ${Math.round(stopHz)} ${points} 3`, 30000);
  const f = [], l = [];
  for (const line of out.split(/\r?\n/)) {
    const v = line.trim().split(/\s+/);
    if (v.length >= 2 && isFinite(+v[0]) && isFinite(+v[1])) { f.push(+v[0]); l.push(+v[1]); }
  }
  if (!f.length) throw new Error(out.trim() || 'no data');
  return { f, l };
}
function peak(d, skipBelowHz = 0) {
  let b = -1;
  for (let i = 0; i < d.f.length; i++)
    if (d.f[i] >= skipBelowHz && (b < 0 || d.l[i] > d.l[b])) b = i;
  return b < 0 ? 0 : b;
}

// Amateur bands, IARU Region 1 (the same table as the firmware)
const BANDS = [
  ['LOW (0.1-350)', 0.1, 350], ['HIGH (240-960)', 240, 960],
  ['160m', 1.81, 2.0], ['80m', 3.5, 3.8], ['60m', 5.3515, 5.3665], ['40m', 7.0, 7.2], ['30m', 10.1, 10.15],
  ['20m', 14.0, 14.35], ['17m', 18.068, 18.168], ['15m', 21.0, 21.45], ['12m', 24.89, 24.99], ['10m', 28.0, 29.7],
  ['6m', 50.0, 52.0], ['4m', 70.0, 70.5], ['2m', 144.0, 146.0], ['70cm', 430.0, 440.0],
];
const bandOf = mhz => BANDS.slice(2).find(b => mhz >= b[1] && mhz <= b[2]);

// ---------------------------------------------------------------- connection diagrams
// diagram([{ t: 'Radio', k: 'src' }, { t: 'Attenuator', k: 'att' }, { t: 'tinySA LOW', k: 'sa' }])
// k: src (a source of signal), att (attenuator, filter...), sa (the tinySA),
// dut (the device under test), load (dummy load), pc (the computer)
function diagram(parts) {
  const W = 150, H = 64, G = 46, pad = 6;
  const width = parts.length * W + (parts.length - 1) * G + 2 * pad;
  const colors = { src: '#3b6ea5', att: '#7a5c2e', sa: '#2f7d5a', dut: '#6b4a8a', load: '#555f6b', pc: '#555f6b' };
  let svg = `<svg class="diagram" viewBox="0 0 ${width} ${H + 2 * pad + 18}" role="img" aria-label="${esc(parts.map(p => L(p.t)).join(' → '))}">`;
  parts.forEach((p, i) => {
    const x = pad + i * (W + G), y = pad;
    svg += `<rect x="${x}" y="${y}" width="${W}" height="${H}" rx="8" fill="${colors[p.k] || '#444'}" opacity=".9"/>`;
    const words = L(p.t).split(' '), lines = [];
    for (const w of words) {
      if (lines.length && (lines[lines.length - 1] + ' ' + w).length <= 18) lines[lines.length - 1] += ' ' + w;
      else lines.push(w);
    }
    lines.slice(0, 3).forEach((ln, j) => {
      svg += `<text x="${x + W / 2}" y="${y + H / 2 + (j - (Math.min(lines.length, 3) - 1) / 2) * 15 + 5}" text-anchor="middle" fill="#fff" font-size="13">${esc(ln)}</text>`;
    });
    if (p.n) svg += `<text x="${x + W / 2}" y="${y + H + 15}" text-anchor="middle" fill="#8b97a3" font-size="12">${esc(L(p.n))}</text>`;
    if (i < parts.length - 1) {
      const ax = x + W + 4, ay = y + H / 2;
      svg += `<line x1="${ax}" y1="${ay}" x2="${ax + G - 12}" y2="${ay}" stroke="#c9d1d9" stroke-width="2"/>` +
             `<path d="M${ax + G - 8} ${ay} l-9 -5 v10 z" fill="#c9d1d9"/>`;
    }
  });
  return svg + '</svg>';
}

// ---------------------------------------------------------------- measurement log
// Kept in the browser (localStorage). An entry:
// { id, date, tool, title, station, summary: [[label, value], ...], notes, csv }
const Log = {
  key: 'hamtools-log',
  all() { try { return JSON.parse(localStorage.getItem(this.key)) || []; } catch (e) { return []; } },
  put(list) { localStorage.setItem(this.key, JSON.stringify(list)); },
  add(entry) {
    const list = this.all();
    entry.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    entry.date = new Date().toISOString();
    entry.station = Station.get();
    list.push(entry); this.put(list);
    return entry;
  },
  remove(id) { this.put(this.all().filter(e => e.id !== id)); },
};
const Station = {
  get() { try { return JSON.parse(localStorage.getItem('hamtools-station')) || {}; } catch (e) { return {}; } },
  set(s) { localStorage.setItem('hamtools-station', JSON.stringify(s)); },
};

// A "save to log" box: notes and a button. make() returns the entry fields
// ({ title, summary, csv }) or null when there is nothing to save.
function logBox(container, toolId, make) {
  const box = el('div', { class: 'logbox noprint' });
  box.innerHTML = `<label class="grow"><span>${L(T.notes)}</span><input type="text" class="notes"></label>
                   <button class="b">${L(T.saveLog)}</button><span class="hint msg"></span>`;
  box.querySelector('button').onclick = () => {
    const e = make();
    const msg = box.querySelector('.msg');
    if (!e) { msg.textContent = L(T.nothingToSave); return; }
    Log.add({ tool: toolId, notes: box.querySelector('.notes').value, ...e });
    msg.textContent = L(T.saved);
    box.querySelector('.notes').value = '';
  };
  container.appendChild(box);
}

// ---------------------------------------------------------------- tools and the guided page
// A tool: { id, cat, title, summary, needs[], diagram[], steps[], safety[],
//           reading[], limits[], render(el), leave() }  (texts as {en, it})
const Tools = [];
const CATS = [
  { id: 'tx', t: { en: 'Transmitters', it: 'Trasmettitori' } },
  { id: 'rx', t: { en: 'Signals and spectrum', it: 'Segnali e spettro' } },
  { id: 'gen', t: { en: 'Signal generator', it: 'Generatore' } },
  { id: 'acc', t: { en: 'With a noise source', it: 'Con il generatore di rumore' } },
  { id: 'calc', t: { en: 'Calculators', it: 'Calcolatori' } },
  { id: 'dev', t: { en: 'Instrument', it: 'Strumento' } },
  { id: 'log', t: { en: 'Log', it: 'Registro' } },
];
function tool(def) {
  // the guide fields are data; a method with one of these names would replace it
  for (const k of ['title', 'summary', 'needs', 'diagram', 'safety', 'steps', 'reading', 'limits'])
    if (typeof def[k] === 'function') throw new Error(`tool ${def.id}: ${k} must be data, not a method`);
  Tools.push(def);
}

function renderGuide(tl) {
  const list = (a, tag = 'ul') => a && a.length ? `<${tag}>${a.map(x => `<li>${L(x)}</li>`).join('')}</${tag}>` : '';
  let h = `<h2>${L(tl.title)}${tl.experimental ? ` <span class="exp">${L(T.exp)}</span>` : ''}</h2><p class="lead">${L(tl.summary)}</p>`;
  if (tl.experimental) h += `<p class="exp-note">${L(T.expNote)}</p>`;
  if (tl.needs || tl.steps) {
    h += `<details class="guide" open><summary>${L(T.before)}</summary><div class="guide-grid">`;
    if (tl.needs) h += `<div><h3>${L(T.youNeed)}</h3>${list(tl.needs)}</div>`;
    if (tl.diagram) h += `<div><h3>${L(T.connection)}</h3>${diagram(tl.diagram)}</div>`;
    h += `</div>`;
    if (tl.safety) h += `<div class="safety"><h3>${L(T.safety)}</h3>${list(tl.safety)}</div>`;
    if (tl.steps) h += `<h3>${L(T.steps)}</h3><ol class="steps">${tl.steps.map((s, i) =>
      `<li><label><input type="checkbox"> <span>${L(s)}</span></label></li>`).join('')}</ol>`;
    h += `</details>`;
  }
  h += `<div class="tool-body"></div>`;
  if (tl.reading) h += `<details class="guide"><summary>${L(T.reading)}</summary>${list(tl.reading)}</details>`;
  if (tl.limits) h += `<details class="guide"><summary>${L(T.limits)}</summary>${list(tl.limits)}</details>`;
  return h;
}

// ---------------------------------------------------------------- the app
const App = {
  current: null,
  start() {
    $('connect').onclick = () => this.toggleConnect();
    $('lang').value = lang;
    $('lang').onchange = () => { lang = $('lang').value; localStorage.setItem('hamtools-lang', lang); this.texts(); this.show(this.current?.id); };
    if (!('serial' in navigator)) { $('nosupport').hidden = false; $('connect').disabled = true; }
    window.addEventListener('hashchange', () => this.show(location.hash.slice(1)));
    $('nav-select').onchange = () => location.hash = $('nav-select').value;
    this.texts();
    this.show(location.hash.slice(1) || Tools[0].id);
  },
  texts() {
    document.documentElement.lang = lang;
    $('connect').textContent = dev.port ? L(T.disconnect) : L(T.connect);
    if (!dev.port) $('status').textContent = L(T.notConnected);
    $('nosupport').textContent = L(T.noSerial);
    $('tip').textContent = L(T.tipMenu);
    let nav = '', opts = '';
    for (const c of CATS) {
      const ts = Tools.filter(x => x.cat === c.id);
      if (!ts.length) continue;
      nav += `<div class="cat">${L(c.t)}</div>` + ts.map(x => `<a href="#${x.id}" data-id="${x.id}">${L(x.title)}${x.experimental ? ' <span class="exp">β</span>' : ''}</a>`).join('');
      opts += `<optgroup label="${esc(L(c.t))}">` + ts.map(x => `<option value="${x.id}">${esc(L(x.title))}${x.experimental ? ' (β)' : ''}</option>`).join('') + '</optgroup>';
    }
    $('nav').innerHTML = nav; $('nav-select').innerHTML = opts;
    this.genBadge();
  },
  show(id) {
    const tl = Tools.find(x => x.id === id) || Tools[0];
    if (this.current && this.current.leave) this.current.leave();
    this.current = tl;
    document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('on', a.dataset.id === tl.id));
    $('nav-select').value = tl.id;
    const v = $('view');
    v.innerHTML = renderGuide(tl);
    if (tl.render) tl.render(v.querySelector('.tool-body'));
    document.title = `${L(tl.title)} · tinySA HamTools`;
  },
  async toggleConnect() {
    if (dev.port) { if (this.current?.leave) this.current.leave(); await dev.close(); this.disconnected(); return; }
    try {
      $('status').textContent = '...';
      await dev.open();
      $('status').textContent = dev.version;
      $('connect').textContent = L(T.disconnect);
    } catch (e) {
      $('status').textContent = e.message; try { await dev.close(); } catch (_) {}
    }
  },
  disconnected() {
    if (this.current?.leave) this.current.leave();
    Gen.on = false; this.genBadge();
    $('connect').textContent = L(T.connect);
    $('status').textContent = L(T.notConnected);
  },
  status(s) { $('status').textContent = s; },
  // the generator stays on across pages: a badge in the header says so
  genBadge() {
    const b = $('gen-badge');
    b.hidden = !Gen.on;
    b.innerHTML = `${L(T.genOnBadge)} <button class="b small">${L(T.off)}</button>`;
    b.querySelector('button').onclick = () => Gen.off().then(() => this.show(this.current.id));
  },
};

// generator state, shared by the generator tools and the header badge
const Gen = {
  on: false, f: 10e6, level: -40,
  async set(f, level) {
    if (!this.on) { await dev.cmd('mode low output'); input = ''; }
    await dev.cmd(`freq ${Math.round(f)}`);
    await dev.cmd(`level ${level}`);
    await dev.cmd('output on');
    this.on = true; this.f = f; this.level = level; App.genBadge();
  },
  async off() {
    try { await dev.cmd('output off'); await dev.cmd('mode low input'); input = 'low'; } finally { this.on = false; App.genBadge(); }
  },
};

// ---------------------------------------------------------------- shared measuring helpers
// Peak of a sweep, refined between points with a parabola on the dB values.
function interpPeak(d) {
  const i = peak(d);
  if (i <= 0 || i >= d.f.length - 1) return { f: d.f[i], l: d.l[i], i };
  const a = d.l[i - 1], b = d.l[i], c = d.l[i + 1], den = a - 2 * b + c;
  const p = den < 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (a - c) / den)) : 0;
  return { f: d.f[i] + p * (d.f[i + 1] - d.f[i]), l: b - 0.25 * (a - c) * p, i };
}
// Centre of a carrier: the middle between the two sides of the filter, 10 dB
// below the top. The top of the filter is flat over about 2 kHz, so the
// highest point wanders; the sides are steep and give the centre to a few Hz.
function centerOf(d, dB = 10) {
  const i = peak(d), t = d.l[i] - dB;
  let a = i, b = i;
  while (a > 0 && d.l[a] > t) a--;
  while (b < d.l.length - 1 && d.l[b] > t) b++;
  if (d.l[a] > t || d.l[b] > t) return interpPeak(d);        // a side is outside the sweep
  const fa = d.f[a] + (t - d.l[a]) / (d.l[a + 1] - d.l[a]) * (d.f[a + 1] - d.f[a]);
  const fb = d.f[b - 1] + (d.l[b - 1] - t) / (d.l[b - 1] - d.l[b]) * (d.f[b] - d.f[b - 1]);
  return { f: (fa + fb) / 2, l: d.l[i], i };
}
// Strongest carrier on the LOW input (1-350 MHz), refined in three steps.
// Returns null when nothing is above minDbm at the input.
async function findCarrier(say = () => {}, minDbm = -70) {
  await dev.cmd('rbw auto');
  say(L({ en: 'Searching the carrier...', it: 'Ricerca della portante...' }));
  const wide = await scan(1e6, 350e6, 290);
  const p = peak(wide, 3e6);
  if (wide.l[p] < minDbm) return null;
  return { ...(await refineCarrier(wide.f[p])), wide };
}
// Level from a 200 kHz sweep (the RBW holds the whole carrier),
// frequency from a 20 kHz sweep with a 3 kHz RBW.
async function refineCarrier(f) {
  let z = await scan(f - 2e6, f + 2e6, 290); f = z.f[peak(z)];
  z = await scan(f - 1e5, f + 1e5, 290); const pk = peak(z);
  const level = z.l[pk]; f = z.f[pk];
  await dev.cmd('rbw 3');
  z = await scan(f - 1e4, f + 1e4, 290);
  await dev.cmd('rbw auto');
  return { f: centerOf(z).f, level };
}
// The RBW the tinySA really uses, in Hz ("rbw" without arguments prints it).
async function actualRbw() {
  const o = await dev.cmd('rbw');
  const m = /([\d.]+)\s*([kM]?)Hz/.exec(o);
  return m ? +m[1] * ({ k: 1e3, M: 1e6 }[m[2]] || 1) : null;
}
// Leave the tinySA as we found it: auto RBW, LOW input, sweep running.
async function restore() {
  try { await dev.cmd('rbw auto'); await setInput(0); await dev.cmd('resume'); } catch (e) {}
}
const dbmToW = dbm => 10 ** ((dbm - 30) / 10);
const fmtW = w => w >= 1 ? `${w.toFixed(w >= 10 ? 0 : 1)} W` : w >= 1e-3 ? `${(w * 1e3).toFixed(1)} mW` : `${(w * 1e6).toFixed(1)} µW`;

// Round tick values (1, 2, 5 x 10^n) between lo and hi, about n of them.
function niceTicks(lo, hi, n = 6) {
  const raw = (hi - lo) / n, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map(m => m * mag).find(s => s >= raw * 0.7);
  const out = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + step * 1e-9; v += step) out.push(+v.toPrecision(12));
  return { ticks: out, step };
}
const tickFmt = step => v => v.toFixed(Math.max(0, -Math.floor(Math.log10(step) + 1e-9)));
// A simple line chart on a canvas.
// o = { series: [{ x: [], y: [], color }], xmin, xmax, ymin, ymax, xfmt, yfmt,
//       xlabel, ylabel, hlines: [{ y, color, label }], marks: [{ x, y, label, color }], band: [x0, x1] }
function drawChart(c, o) {
  const dpr = window.devicePixelRatio || 1;
  const W = c.clientWidth * dpr, H = c.clientHeight * dpr;
  if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const g = c.getContext('2d');
  g.fillStyle = '#0b0e11'; g.fillRect(0, 0, W, H);
  const xs = o.series.flatMap(s => s.x), ys = o.series.flatMap(s => s.y).filter(isFinite);
  if (!xs.length) return null;
  let xmin = o.xmin ?? Math.min(...xs), xmax = o.xmax ?? Math.max(...xs);
  let ymin = o.ymin ?? Math.min(...ys), ymax = o.ymax ?? Math.max(...ys);
  if (xmax === xmin) xmax = xmin + 1;
  if (ymax - ymin < 1e-9) { ymin -= 1; ymax += 1; }
  const x0 = 64 * dpr, x1 = W - 14 * dpr, y0 = 14 * dpr, y1 = H - 34 * dpr;
  const X = v => x0 + (x1 - x0) * (v - xmin) / (xmax - xmin);
  const Y = v => y0 + (y1 - y0) * (ymax - v) / (ymax - ymin);
  g.font = `${12 * dpr}px ui-monospace, Menlo, monospace`;
  if (o.band) { g.fillStyle = 'rgba(242,199,68,0.08)'; g.fillRect(X(o.band[0]), y0, X(o.band[1]) - X(o.band[0]), y1 - y0); }
  g.strokeStyle = '#26303a'; g.fillStyle = '#8b97a3'; g.lineWidth = 1;
  const yt = niceTicks(ymin, ymax, 5), yf = o.yfmt || tickFmt(yt.step);
  for (const v of yt.ticks) {
    g.beginPath(); g.moveTo(x0, Y(v)); g.lineTo(x1, Y(v)); g.stroke();
    const s = yf(v); g.fillText(s, x0 - 6 * dpr - g.measureText(s).width, Y(v) + 4 * dpr);
  }
  const xt = niceTicks(xmin, xmax, 6);
  const xf = o.xfmt || tickFmt(xt.step);
  const ticks = o.xticks || xt.ticks;
  for (const v of ticks) {
    const x = X(v);
    g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke();
    const s = xf(v), w = g.measureText(s).width;
    g.fillText(s, Math.max(0, Math.min(W - w, x - w / 2)), y1 + 16 * dpr);
  }
  if (o.xlabel) { const w = g.measureText(o.xlabel).width; g.fillText(o.xlabel, (x0 + x1 - w) / 2, H - 4 * dpr); }
  if (o.ylabel) g.fillText(o.ylabel, 4 * dpr, y0 - 2 * dpr > 10 * dpr ? y0 - 2 * dpr : 11 * dpr);
  for (const h of o.hlines || []) {
    g.strokeStyle = h.color || '#ef5d5d'; g.setLineDash([6 * dpr, 4 * dpr]); g.lineWidth = 1.5 * dpr;
    g.beginPath(); g.moveTo(x0, Y(h.y)); g.lineTo(x1, Y(h.y)); g.stroke(); g.setLineDash([]);
    if (h.label) { g.fillStyle = h.color || '#ef5d5d'; g.fillText(h.label, x1 - g.measureText(h.label).width - 4 * dpr, Y(h.y) - 4 * dpr); }
  }
  for (const s of o.series) {
    g.strokeStyle = s.color || '#f2c744'; g.lineWidth = (s.width || 1.5) * dpr; g.beginPath();
    let first = true;
    s.x.forEach((v, i) => { if (!isFinite(s.y[i])) return; first ? g.moveTo(X(v), Y(s.y[i])) : g.lineTo(X(v), Y(s.y[i])); first = false; });
    g.stroke();
    if (s.dots) { g.fillStyle = s.color || '#f2c744'; s.x.forEach((v, i) => { g.beginPath(); g.arc(X(v), Y(s.y[i]), 3 * dpr, 0, 7); g.fill(); }); }
  }
  for (const m of o.marks || []) {
    g.fillStyle = m.color || '#ffffff';
    g.beginPath(); g.moveTo(X(m.x), Y(m.y) - 4 * dpr); g.lineTo(X(m.x) - 5 * dpr, Y(m.y) - 12 * dpr); g.lineTo(X(m.x) + 5 * dpr, Y(m.y) - 12 * dpr); g.fill();
    if (m.label) g.fillText(m.label, Math.min(X(m.x) + 6 * dpr, x1 - g.measureText(m.label).width), Y(m.y) - 14 * dpr);
  }
  return { X, Y, x0, x1, y0, y1, xmin, xmax };
}
// Same safety box for every tool that receives a transmitter: the power the
// operator expects and the attenuation in use give the level at the input.
function attCheck(pW, att) {
  if (!(pW > 0)) return '';
  const inDbm = 10 * Math.log10(pW * 1000) - att;
  const cls = inDbm > 0 ? 'bad' : inDbm > -10 ? 'warn' : 'good';
  const msg = inDbm > 10 ? { en: 'DANGER: above the +10 dBm limit of the tinySA. Do not transmit: add attenuation.', it: 'PERICOLO: oltre il limite di +10 dBm del tinySA. Non trasmettere: aggiungi attenuazione.' }
    : inDbm > 0 ? { en: 'Too much: add at least 10 dB of attenuation before transmitting.', it: 'Troppo: aggiungi almeno 10 dB di attenuazione prima di trasmettere.' }
    : inDbm > -10 ? { en: 'Safe for the tinySA, but above -10 dBm it may add harmonics of its own.', it: 'Sicuro per il tinySA, ma sopra -10 dBm può aggiungere armoniche sue.' }
    : { en: 'Good level for measuring.', it: 'Livello buono per misurare.' };
  return `<span class="${cls}">${L({ en: 'Expected at the tinySA input', it: 'Atteso all\'ingresso del tinySA' })}: ${inDbm.toFixed(1)} dBm. ${L(msg)}</span>`;
}
