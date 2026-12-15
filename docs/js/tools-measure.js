// Tools that measure with the tinySA: spectrum, generator,
// screen and console.
'use strict';

// ================================================================ spectrum
const SP = {
  running: false, data: null, hold: null, marker: -1, rbw: null,
  start: 14, stop: 14.35, points: 290, rbwSel: 'auto', att: 0, band: 7,
  txt: {
    band: { en: 'Band', it: 'Banda' }, start: { en: 'Start (MHz)', it: 'Inizio (MHz)' }, stop: { en: 'Stop (MHz)', it: 'Fine (MHz)' },
    points: { en: 'Points', it: 'Punti' }, rbw: { en: 'RBW (kHz)', it: 'RBW (kHz)' }, att: { en: 'External attenuator (dB)', it: 'Attenuatore esterno (dB)' },
    run: { en: 'Run', it: 'Avvia' }, stopB: { en: 'Stop', it: 'Ferma' }, single: { en: 'Single', it: 'Singolo' },
    hold: { en: 'Max hold', it: 'Max hold' }, clear: { en: 'Clear hold', it: 'Azzera hold' },
    marker: { en: 'Marker', it: 'Marker' }, peak: { en: 'Peak', it: 'Picco' },
    title: { en: 'Spectrum', it: 'Spettro' },
  },
};
tool({
  id: 'spectrum', cat: 'rx',
  title: { en: 'Spectrum', it: 'Spettro' },
  summary: { en: 'The spectrum on the computer screen: amateur bands ready, max hold, a marker, CSV and PNG.',
             it: 'Lo spettro sullo schermo del computer: bande radioamatoriali pronte, max hold, marker, CSV e PNG.' },
  needs: [
    { en: 'An antenna, or the signal to look at through a suitable attenuator.', it: 'Un\'antenna, o il segnale da osservare tramite un attenuatore adatto.' },
  ],
  diagram: [
    { t: { en: 'Antenna or signal', it: 'Antenna o segnale' }, k: 'src' },
    { t: { en: 'tinySA LOW input', it: 'tinySA ingresso LOW' }, k: 'sa', n: { en: 'HIGH above 350 MHz', it: 'HIGH sopra 350 MHz' } },
  ],
  safety: [
    { en: 'Up to +10 dBm at the input. With a strong signal nearby (your own transmitter, a broadcast site) add an attenuator.',
      it: 'Al massimo +10 dBm all\'ingresso. Con un segnale forte vicino (il tuo trasmettitore, un sito di radiodiffusione) aggiungi un attenuatore.' },
  ],
  steps: [
    { en: 'Pick a band, or write start and stop.', it: 'Scegli una banda, o scrivi inizio e fine.' },
    { en: 'Above 350 MHz move the cable to the HIGH input: the page switches the tinySA by itself.', it: 'Sopra 350 MHz sposta il cavo sull\'ingresso HIGH: la pagina commuta il tinySA da sola.' },
    { en: 'Press Run for a live view, Single for one sweep.', it: 'Premi Avvia per la vista continua, Singolo per un solo sweep.' },
    { en: 'Click the chart to put the marker on a signal.', it: 'Clicca sul grafico per mettere il marker su un segnale.' },
  ],
  reading: [
    { en: 'RBW is the width of the measuring filter: narrower shows weaker signals and separates close ones, but the sweep gets slower.',
      it: 'RBW è la larghezza del filtro di misura: più stretta mostra segnali più deboli e separa quelli vicini, ma lo sweep è più lento.' },
    { en: 'Max hold keeps the highest level seen at every frequency: good for signals that come and go.', it: 'Max hold tiene il livello più alto visto a ogni frequenza: utile per segnali che vanno e vengono.' },
    { en: 'The levels include the external attenuator you entered.', it: 'I livelli includono l\'attenuatore esterno che hai scritto.' },
  ],
  limits: [
    { en: 'At most 290 points a sweep: on wide spans close signals merge.', it: 'Al massimo 290 punti per sweep: su intervalli larghi i segnali vicini si fondono.' },
    { en: 'The LOW input covers 0.1-350 MHz, the HIGH input 240-960 MHz.', it: 'L\'ingresso LOW copre 0,1-350 MHz, l\'ingresso HIGH 240-960 MHz.' },
  ],
  render(body) {
    const x = SP.txt;
    body.innerHTML = `<div class="card"><div class="row">
      <label><span>${L(x.band)}</span><select id="sp-band">${BANDS.map((b, i) => `<option value="${i}">${b[0]}</option>`).join('')}</select></label>
      <label><span>${L(x.start)}</span><input type="number" id="sp-start" step="any" value="${SP.start}"></label>
      <label><span>${L(x.stop)}</span><input type="number" id="sp-stop" step="any" value="${SP.stop}"></label>
      <label><span>${L(x.points)}</span><input type="number" id="sp-points" min="2" max="290" value="${SP.points}"></label>
      <label><span>${L(x.rbw)}</span><select id="sp-rbw">${['auto', 3, 10, 30, 100, 300, 600].map(v => `<option>${v}</option>`).join('')}</select></label>
      <label><span>${L(x.att)}</span><input type="number" id="sp-att" value="${SP.att}" step="1"></label></div>
      <div class="row">
      <button class="b primary" id="sp-run">${SP.running ? L(x.stopB) : L(x.run)}</button>
      <button class="b" id="sp-single">${L(x.single)}</button>
      <label class="inline"><input type="checkbox" id="sp-hold" ${SP.hold ? 'checked' : ''}><span>${L(x.hold)}</span></label>
      <button class="b" id="sp-clear">${L(x.clear)}</button><span class="grow"></span>
      <button class="b" id="sp-csv">${L(T.saveCsv)}</button><button class="b" id="sp-png">${L(T.savePng)}</button></div>
      <canvas class="chart" id="sp-chart"></canvas><div class="readout" id="sp-readout"></div></div>`;
    $('sp-band').value = SP.band; $('sp-rbw').value = SP.rbwSel;
    const keep = () => { SP.start = +$('sp-start').value; SP.stop = +$('sp-stop').value; SP.points = +$('sp-points').value; SP.att = +$('sp-att').value; SP.rbwSel = $('sp-rbw').value; };
    ['sp-start', 'sp-stop', 'sp-points', 'sp-att', 'sp-rbw'].forEach(id => $(id).onchange = keep);
    $('sp-band').onchange = () => {
      const b = BANDS[SP.band = +$('sp-band').value];
      $('sp-start').value = b[1]; $('sp-stop').value = b[2]; keep();
      SP.hold = null; SP.marker = -1;
    };
    $('sp-single').onclick = () => this.sweep().then(() => dev.cmd('resume')).catch(e => App.status(e.message));
    $('sp-run').onclick = () => this.run();
    $('sp-clear').onclick = () => { SP.hold = $('sp-hold').checked ? [] : null; this.draw(); };
    $('sp-hold').onchange = () => { SP.hold = $('sp-hold').checked ? [] : null; };
    $('sp-csv').onclick = () => { if (SP.data) download(`tinysa-spectrum-${stamp()}.csv`, new Blob([this.csv()], { type: 'text/csv' })); };
    $('sp-png').onclick = () => $('sp-chart').toBlob(b => download(`tinysa-spectrum-${stamp()}.png`, b));
    $('sp-chart').onclick = ev => {
      if (!SP.data) return;
      const r = $('sp-chart').getBoundingClientRect(), g = SP.geom;
      const i = Math.round(((ev.clientX - r.left) * (g.W / r.width) - g.x0) / (g.x1 - g.x0) * (SP.data.f.length - 1));
      SP.marker = Math.max(0, Math.min(SP.data.f.length - 1, i)); this.draw();
    };
    logBox(body, this.id, () => SP.data && {
      title: `${L(x.title)} ${fmtMHz(SP.data.f[0], 3)}-${fmtMHz(SP.data.f[SP.data.f.length - 1], 3)} MHz`,
      summary: this.logSummary(), csv: this.csv(),
    });
    this.draw();
    this.onresize = () => this.draw();
    window.addEventListener('resize', this.onresize);
  },
  leave() { SP.running = false; window.removeEventListener('resize', this.onresize); },
  async run() {
    const x = SP.txt;
    if (SP.running) { SP.running = false; return; }
    SP.running = true; $('sp-run').textContent = L(x.stopB);
    while (SP.running) {
      try { await this.sweep(); } catch (e) { App.status(e.message); SP.running = false; }
    }
    if ($('sp-run')) $('sp-run').textContent = L(x.run);
    dev.cmd('resume').catch(() => {});            // the scan command leaves the sweep paused
  },
  async sweep() {
    const lo = SP.start * 1e6, hi = SP.stop * 1e6;
    const pts = Math.max(2, Math.min(290, SP.points | 0));
    if (!(hi > lo)) throw new Error('Start < Stop');
    if (SP.rbwSel !== SP.rbw) { await dev.cmd(`rbw ${SP.rbwSel}`); SP.rbw = SP.rbwSel; }
    const d = await scan(lo, hi, pts);
    d.l = d.l.map(v => v + (SP.att || 0));
    if (SP.hold) SP.hold = SP.hold.length === d.l.length ? SP.hold.map((v, i) => Math.max(v, d.l[i])) : d.l.slice();
    if (!SP.data || SP.data.f.length !== d.f.length || SP.data.f[0] !== d.f[0]) SP.marker = -1;
    SP.data = d;
    this.draw();
  },
  logSummary() {
    const d = SP.data, p = peak(d), m = SP.marker >= 0 ? SP.marker : p;
    return [[L(SP.txt.start), `${fmtMHz(d.f[0], 3)} MHz`], [L(SP.txt.stop), `${fmtMHz(d.f[d.f.length - 1], 3)} MHz`],
            ['RBW', SP.rbwSel], [L(SP.txt.att), `${SP.att} dB`],
            [L(SP.txt.peak), `${fmtMHz(d.f[p])} MHz ${d.l[p].toFixed(1)} dBm`],
            ...(SP.marker >= 0 ? [[L(SP.txt.marker), `${fmtMHz(d.f[m])} MHz ${d.l[m].toFixed(1)} dBm`]] : [])];
  },
  csv() {
    const d = SP.data, h = SP.hold && SP.hold.length === d.l.length ? SP.hold : null;
    let s = 'frequency_hz,level_dbm' + (h ? ',max_hold_dbm' : '') + '\n';
    d.f.forEach((f, i) => s += `${f},${d.l[i].toFixed(2)}` + (h ? `,${h[i].toFixed(2)}` : '') + '\n');
    return s;
  },
  draw() {
    const c = $('sp-chart'); if (!c) return;
    const d = SP.data, dpr = window.devicePixelRatio || 1;
    const W = c.clientWidth * dpr, H = c.clientHeight * dpr;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const g = c.getContext('2d');
    g.fillStyle = '#0b0e11'; g.fillRect(0, 0, W, H);
    if (!d) return;
    const hold = SP.hold && SP.hold.length === d.l.length ? SP.hold : null;
    g.font = `${12 * dpr}px ui-monospace, Menlo, monospace`;
    const x0 = 56 * dpr, x1 = W - 12 * dpr, y0 = 12 * dpr, y1 = H - 30 * dpr;
    SP.geom = { W, x0, x1 };
    const all = hold ? d.l.concat(hold) : d.l;
    const top = Math.ceil((Math.max(...all) + 5) / 10) * 10, bottom = top - 100;
    const X = i => x0 + (x1 - x0) * i / (d.f.length - 1);
    const Y = v => y0 + (y1 - y0) * (top - v) / (top - bottom);
    const f0 = d.f[0], f1 = d.f[d.f.length - 1];
    const F = f => x0 + (x1 - x0) * (f - f0) / (f1 - f0);
    const b = BANDS.slice(2).find(b => b[1] * 1e6 >= f0 && b[2] * 1e6 <= f1);
    if (b) { g.fillStyle = 'rgba(242,199,68,0.08)'; g.fillRect(F(b[1] * 1e6), y0, F(b[2] * 1e6) - F(b[1] * 1e6), y1 - y0); }
    g.strokeStyle = '#26303a'; g.fillStyle = '#8b97a3'; g.lineWidth = 1;
    for (let v = bottom; v <= top; v += 10) {
      g.beginPath(); g.moveTo(x0, Y(v)); g.lineTo(x1, Y(v)); g.stroke();
      g.fillText(`${v}`, 6 * dpr, Y(v) + 4 * dpr);
    }
    for (let k = 0; k <= 10; k++) { const x = x0 + (x1 - x0) * k / 10; g.beginPath(); g.moveTo(x, y0); g.lineTo(x, y1); g.stroke(); }
    g.fillText(`${fmtMHz(f0, 3)} MHz`, x0, H - 10 * dpr);
    const ts = `${fmtMHz(f1, 3)} MHz`; g.fillText(ts, x1 - g.measureText(ts).width, H - 10 * dpr);
    const cs = `${((f1 - f0) / 10 / 1e3).toFixed(1)} kHz/div   10 dB/div   dBm`;
    g.fillText(cs, (x0 + x1 - g.measureText(cs).width) / 2, H - 10 * dpr);
    const trace = (arr, col) => {
      g.strokeStyle = col; g.lineWidth = 1.5 * dpr; g.beginPath();
      arr.forEach((v, i) => i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))); g.stroke();
    };
    if (hold) trace(hold, '#c26b2e');
    trace(d.l, '#f2c744');
    const p = peak(d), m = SP.marker >= 0 ? SP.marker : p;
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(X(m), Y(d.l[m]) - 4 * dpr); g.lineTo(X(m) - 5 * dpr, Y(d.l[m]) - 12 * dpr);
    g.lineTo(X(m) + 5 * dpr, Y(d.l[m]) - 12 * dpr); g.fill();
    const lab = SP.marker >= 0 ? L(SP.txt.marker) : L(SP.txt.peak);
    $('sp-readout').textContent = `${lab}: ${fmtMHz(d.f[m])} MHz  ${d.l[m].toFixed(1)} dBm` +
      (SP.marker >= 0 ? `     ${L(SP.txt.peak)}: ${fmtMHz(d.f[p])} MHz  ${d.l[p].toFixed(1)} dBm` : '');
  },
});

// ================================================================ generator
tool({
  id: 'generator', cat: 'gen',
  title: { en: 'Signal generator', it: 'Generatore di segnale' },
  summary: { en: 'A CW signal on the LOW output: to check a receiver, align a filter or feed a test signal.',
             it: 'Un segnale CW sull\'uscita LOW: per provare un ricevitore, tarare un filtro o iniettare un segnale di prova.' },
  needs: [
    { en: 'A coaxial cable from the LOW output to the device under test.', it: 'Un cavo coassiale dall\'uscita LOW al dispositivo in prova.' },
    { en: 'For receivers, fixed attenuators to go below -76 dBm (see the Signal levels calculator).', it: 'Per i ricevitori, attenuatori fissi per scendere sotto -76 dBm (vedi il calcolatore Livelli di segnale).' },
  ],
  diagram: [
    { t: { en: 'tinySA LOW output', it: 'tinySA uscita LOW' }, k: 'sa', n: { en: '-76 to -6 dBm', it: 'da -76 a -6 dBm' } },
    { t: { en: 'Attenuator (if needed)', it: 'Attenuatore (se serve)' }, k: 'att' },
    { t: { en: 'Receiver or device under test', it: 'Ricevitore o dispositivo in prova' }, k: 'dut' },
  ],
  safety: [
    { en: 'Never transmit into the tinySA output: switch the radio to receive only, or use a T/R protection.', it: 'Non trasmettere mai nell\'uscita del tinySA: tieni la radio solo in ricezione, o usa una protezione T/R.' },
  ],
  steps: [
    { en: 'Connect the LOW output to the device as in the drawing.', it: 'Collega l\'uscita LOW al dispositivo come nel disegno.' },
    { en: 'Write frequency and level, then press Output on. Change them and press again to update.', it: 'Scrivi frequenza e livello, poi premi Uscita accesa. Cambiali e ripremi per aggiornare.' },
    { en: 'Press Output off when done: the output also stays on while you use other pages (see the badge at the top).', it: 'Premi Uscita spenta alla fine: l\'uscita resta accesa anche nelle altre pagine (vedi il segnale in alto).' },
  ],
  reading: [
    { en: 'The level is at the LOW output into 50 Ω. Subtract your attenuators to know what reaches the device.', it: 'Il livello è all\'uscita LOW su 50 Ω. Togli gli attenuatori per sapere cosa arriva al dispositivo.' },
  ],
  limits: [
    { en: 'The signal is not filtered: harmonics are present. Use a low-pass filter if they matter.', it: 'Il segnale non è filtrato: ci sono armoniche. Usa un filtro passa-basso se contano.' },
    { en: 'Level accuracy about ±2 dB; frequency as exact as the reference of the tinySA.', it: 'Precisione di livello circa ±2 dB; frequenza precisa quanto il riferimento del tinySA.' },
  ],
  txt: {
    freq: { en: 'Frequency (MHz)', it: 'Frequenza (MHz)' }, level: { en: 'Level (dBm)', it: 'Livello (dBm)' },
    on: { en: 'Output on', it: 'Uscita accesa' }, off: { en: 'Output off', it: 'Uscita spenta' },
  },
  render(body) {
    const x = this.txt;
    body.innerHTML = `<div class="card"><div class="row">
      <label><span>${L(x.freq)}</span><input type="number" id="gen-freq" value="${Gen.f / 1e6}" step="any" min="0.1" max="350"></label>
      <label><span>${L(x.level)}</span><input type="number" id="gen-level" value="${Gen.level}" step="1" min="-76" max="-6"></label>
      <button class="b primary" id="gen-on">${L(x.on)}</button><button class="b" id="gen-off">${L(x.off)}</button></div>
      <div class="big" id="gen-state">&nbsp;</div></div>`;
    const state = () => $('gen-state').innerHTML = Gen.on
      ? `<span class="good">${L(x.on)}</span>: ${fmtMHz(Gen.f)} MHz, ${Gen.level} dBm` : `<span class="hint">${L(x.off)}</span>`;
    state();
    $('gen-on').onclick = async () => {
      try {
        const f = Math.max(0.1, Math.min(350, +$('gen-freq').value)) * 1e6;
        const l = Math.max(-76, Math.min(-6, Math.round(+$('gen-level').value)));
        await Gen.set(f, l); state();
      } catch (e) { $('gen-state').innerHTML = `<span class="bad">${esc(e.message)}</span>`; }
    };
    $('gen-off').onclick = async () => { try { await Gen.off(); state(); } catch (e) { $('gen-state').innerHTML = `<span class="bad">${esc(e.message)}</span>`; } };
  },
});

// ================================================================ screen
const SCR = { auto: false };
tool({
  id: 'screen', cat: 'dev',
  title: { en: 'Instrument screen', it: 'Schermo dello strumento' },
  summary: { en: 'The screen of the tinySA in the page, saved as PNG.', it: 'Lo schermo del tinySA nella pagina, da salvare in PNG.' },
  txt: { cap: { en: 'Capture', it: 'Cattura' }, auto: { en: 'Refresh every 2 s', it: 'Aggiorna ogni 2 s' } },
  render(body) {
    const x = this.txt;
    body.innerHTML = `<div class="card"><div class="row"><button class="b primary" id="scr-get">${L(x.cap)}</button>
      <label class="inline"><input type="checkbox" id="scr-auto"><span>${L(x.auto)}</span></label>
      <button class="b" id="scr-save">${L(T.savePng)}</button></div><canvas id="screen" width="320" height="240"></canvas></div>`;
    $('scr-get').onclick = () => this.grab().catch(e => App.status(e.message));
    $('scr-save').onclick = () => $('screen').toBlob(b => download(`tinysa-screen-${stamp()}.png`, b));
    $('scr-auto').onchange = async () => {
      SCR.auto = $('scr-auto').checked;
      while (SCR.auto) {
        try { await this.grab(); } catch (e) { App.status(e.message); SCR.auto = false; }
        await sleep(2000);
      }
      if ($('scr-auto')) $('scr-auto').checked = false;
    };
  },
  leave() { SCR.auto = false; },
  async grab() {
    const px = await dev.capture(320, 240);
    const c = $('screen'); if (!c) return;
    const g = c.getContext('2d'), img = g.createImageData(320, 240);
    for (let i = 0, j = 0; i < px.length; i += 2, j += 4) {
      const v = (px[i] << 8) | px[i + 1];
      const r = v >> 11, gg = (v >> 5) & 63, b = v & 31;
      img.data[j] = (r << 3) | (r >> 2); img.data[j + 1] = (gg << 2) | (gg >> 4);
      img.data[j + 2] = (b << 3) | (b >> 2); img.data[j + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  },
});

// ================================================================ console
const CON = { hist: [], pos: 0, out: '' };
tool({
  id: 'console', cat: 'dev',
  title: { en: 'Console', it: 'Console' },
  summary: { en: 'Every console command of the tinySA firmware, for what the other pages do not cover. "help" lists them.',
             it: 'Tutti i comandi della console del firmware tinySA, per quello che le altre pagine non coprono. "help" li elenca.' },
  txt: { send: { en: 'Send', it: 'Invia' } },
  render(body) {
    body.innerHTML = `<div class="card"><pre id="console-out"></pre><div class="row">
      <input type="text" id="console-in" class="grow" placeholder="help" autocomplete="off" spellcheck="false">
      <button class="b primary" id="console-send">${L(this.txt.send)}</button></div></div>`;
    const out = $('console-out'); out.textContent = CON.out; out.scrollTop = out.scrollHeight;
    const send = async () => {
      const line = $('console-in').value.trim();
      if (!line) return;
      CON.hist.push(line); CON.pos = CON.hist.length; $('console-in').value = '';
      CON.out += `ch> ${line}\n`;
      try {
        if (/^(capture|scanraw)\b/.test(line)) throw new Error('binary output: use the Instrument screen page');
        if (/^mode\b/.test(line)) input = '';
        CON.out += await dev.cmd(line, 60000);
      } catch (e) { CON.out += `[${e.message}]\n`; }
      if ($('console-out')) { $('console-out').textContent = CON.out; $('console-out').scrollTop = 1e9; }
    };
    $('console-send').onclick = send;
    $('console-in').onkeydown = e => {
      if (e.key === 'Enter') send();
      else if (e.key === 'ArrowUp' && CON.pos > 0) { $('console-in').value = CON.hist[--CON.pos]; e.preventDefault(); }
      else if (e.key === 'ArrowDown' && CON.pos < CON.hist.length) { $('console-in').value = CON.hist[++CON.pos] || ''; e.preventDefault(); }
    };
  },
});
