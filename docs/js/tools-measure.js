// Tools that measure with the tinySA: TX report, spectrum, generator,
// screen and console.
'use strict';

// ================================================================ TX report
// Same method as the instrument, with more room: the carrier on the LOW input,
// harmonics up to 960 MHz (HIGH input above 350 MHz), the strongest spur over
// 1-960 MHz. Levels at the tinySA input; the attenuator is added for power.
const TX = {
  res: null,
  txt: {
    att: { en: 'External attenuator (dB)', it: 'Attenuatore esterno (dB)' },
    limit: { en: 'Reference limit (dBc)', it: 'Limite di riferimento (dBc)' },
    station: { en: 'Radio and setting (for the report)', it: 'Radio e impostazione (per il report)' },
    ph: { en: 'e.g. IC-7300, 14.200 MHz, 5 W', it: 'es. IC-7300, 14.200 MHz, 5 W' },
    measure: { en: 'Measure', it: 'Misura' },
    empty: { en: 'No measurement yet.', it: 'Nessuna misura.' },
    searching: { en: 'Searching the carrier...', it: 'Ricerca della portante...' },
    measuring: { en: 'Measuring', it: 'Misura' },
    none: { en: 'No carrier above -70 dBm at the tinySA input (1-350 MHz). Is the radio transmitting? Is the attenuation too high?',
            it: 'Nessuna portante sopra -70 dBm all\'ingresso del tinySA (1-350 MHz). La radio sta trasmettendo? L\'attenuazione è troppo alta?' },
    report: { en: 'Transmitter report', it: 'Report trasmettitore' },
    date: { en: 'Date', it: 'Data' }, attS: { en: 'Attenuator', it: 'Attenuatore' },
    freq: { en: 'Frequency', it: 'Frequenza' }, power: { en: 'Power', it: 'Potenza' },
    input: { en: 'Level at the tinySA input', it: 'Livello all\'ingresso del tinySA' },
    harm: { en: 'Harmonic', it: 'Armonica' }, level: { en: 'Level', it: 'Livello' },
    spur: { en: 'Strongest spur', it: 'Spuria più forte' }, over: { en: 'above 960 MHz', it: 'oltre 960 MHz' },
    inHigh: { en: 'Input above -10 dBm: the tinySA may add harmonics of its own. Add 10 dB of attenuation and measure again.',
              it: 'Ingresso sopra -10 dBm: il tinySA può aggiungere armoniche sue. Aggiungi 10 dB di attenuazione e rimisura.' },
    inDanger: { en: 'Input above 0 dBm: stop transmitting and add attenuation now.', it: 'Ingresso sopra 0 dBm: smetti di trasmettere e aggiungi subito attenuazione.' },
    ref: { en: 'Green: at or below the reference limit you chose. A reference, not a regulation.',
           it: 'Verde: uguale o sotto il limite di riferimento che hai scelto. È un riferimento, non una norma.' },
    highNote: { en: 'Harmonics above 350 MHz are measured on the HIGH input: lower level accuracy.',
                it: 'Le armoniche sopra 350 MHz sono misurate sull\'ingresso HIGH: precisione di livello minore.' },
  },
};
tool({
  id: 'tx-report', cat: 'tx',
  title: { en: 'Transmitter report', it: 'Report trasmettitore' },
  summary: { en: 'Frequency and power of the carrier, harmonics up to 960 MHz and the strongest spur, in a report you can print or keep in the log.',
             it: 'Frequenza e potenza della portante, armoniche fino a 960 MHz e spuria più forte, in un report da stampare o tenere nel registro.' },
  needs: [
    { en: 'An attenuator (or a dummy load with a sampling port) rated for the power of the radio. See the "Attenuator for a transmitter" calculator.',
      it: 'Un attenuatore (o un carico fittizio con presa campione) adatto alla potenza della radio. Vedi il calcolatore "Attenuatore per un trasmettitore".' },
    { en: 'A short coaxial cable from the attenuator to the LOW input.', it: 'Un cavo coassiale corto dall\'attenuatore all\'ingresso LOW.' },
    { en: 'The radio set to an unmodulated carrier: CW key down, or FM without speaking.', it: 'La radio su portante senza modulazione: CW a tasto abbassato, o FM senza parlare.' },
  ],
  diagram: [
    { t: { en: 'Transmitter', it: 'Trasmettitore' }, k: 'src' },
    { t: { en: 'Attenuator', it: 'Attenuatore' }, k: 'att', n: { en: 'rated for the power', it: 'adatto alla potenza' } },
    { t: { en: 'tinySA LOW input', it: 'tinySA ingresso LOW' }, k: 'sa', n: { en: 'max +10 dBm', it: 'max +10 dBm' } },
  ],
  safety: [
    { en: 'Never connect a transmitter straight to the tinySA: +10 dBm (10 mW) is its absolute limit.', it: 'Non collegare mai un trasmettitore direttamente al tinySA: +10 dBm (10 mW) è il suo limite assoluto.' },
    { en: 'Aim for -20 to -10 dBm at the input: below -10 dBm the tinySA does not add harmonics of its own.', it: 'Punta a -20 / -10 dBm all\'ingresso: sotto -10 dBm il tinySA non aggiunge armoniche sue.' },
    { en: 'Check the power rating of the first attenuator: it takes almost all of the power.', it: 'Controlla la potenza sopportata dal primo attenuatore: dissipa quasi tutta la potenza.' },
  ],
  steps: [
    { en: 'Write the attenuation below, the exact value of your attenuator chain.', it: 'Scrivi qui sotto l\'attenuazione, il valore esatto della catena di attenuatori.' },
    { en: 'Connect radio, attenuator and tinySA LOW input as in the drawing.', it: 'Collega radio, attenuatore e ingresso LOW del tinySA come nel disegno.' },
    { en: 'Set the radio to its lowest power and to an unmodulated carrier.', it: 'Porta la radio alla potenza minima e su una portante senza modulazione.' },
    { en: 'Start transmitting, then press Measure. Keep transmitting until the report appears (about 30 s).', it: 'Inizia a trasmettere, poi premi Misura. Continua finché compare il report (circa 30 s).' },
    { en: 'Check the input level in the report; raise the power step by step only if it stays below -10 dBm.', it: 'Controlla il livello d\'ingresso nel report; alza la potenza un passo alla volta solo se resta sotto -10 dBm.' },
  ],
  reading: [
    { en: 'dBc is the level of a harmonic below the carrier: -50 dBc means 100 000 times weaker in power.', it: 'dBc è il livello di un\'armonica sotto la portante: -50 dBc vuol dire 100 000 volte più debole in potenza.' },
    { en: 'Overload test: add 10 dB of attenuation and measure again. Real harmonics keep the same dBc; harmonics made by the tinySA drop.', it: 'Prova di sovraccarico: aggiungi 10 dB di attenuazione e rimisura. Le armoniche vere restano uguali in dBc; quelle create dal tinySA calano.' },
    { en: 'Red harmonics on HF often mean a missing or wrong low-pass filter for the band.', it: 'Armoniche rosse in HF spesso indicano un filtro passa-basso assente o sbagliato per la banda.' },
    { en: 'The power is as exact as the value of the attenuator you entered.', it: 'La potenza è precisa quanto il valore dell\'attenuatore che hai scritto.' },
  ],
  limits: [
    { en: 'Level accuracy of the tinySA basic: about ±2 dB; harmonics on the HIGH input are less exact.', it: 'Precisione di livello del tinySA basic: circa ±2 dB; le armoniche sull\'ingresso HIGH sono meno precise.' },
    { en: 'The carrier is searched from 1 to 350 MHz: transmitters above 350 MHz are not measured here.', it: 'La portante si cerca da 1 a 350 MHz: i trasmettitori sopra 350 MHz qui non si misurano.' },
    { en: 'The frequency is good to about ±1.5 kHz; the reference of the tinySA has its own tolerance.', it: 'La frequenza è precisa a circa ±1,5 kHz; il riferimento del tinySA ha una sua tolleranza.' },
  ],
  render(body) {
    const x = TX.txt;
    body.innerHTML = `<div class="card noprint"><div class="row">
      <label><span>${L(x.att)}</span><input type="number" id="tx-att" value="${TX.att ?? 40}" step="1"></label>
      <label><span>${L(x.limit)}</span><input type="number" id="tx-limit" value="${TX.limit ?? -40}" step="1"></label>
      <label class="grow"><span>${L(x.station)}</span><input type="text" id="tx-label" placeholder="${esc(L(x.ph))}" value="${esc(TX.label || '')}"></label>
      <button class="b primary" id="tx-run">${L(x.measure)}</button>
      <button class="b" id="tx-csv">${L(T.saveCsv)}</button>
      <button class="b" id="tx-print">${L(T.print)}</button></div></div>
      <div class="card print-area" id="tx-result"><p class="hint">${L(x.empty)}</p></div>`;
    ['tx-att', 'tx-limit', 'tx-label'].forEach(id => $(id).oninput = () => {
      TX.att = +$('tx-att').value; TX.limit = +$('tx-limit').value; TX.label = $('tx-label').value;
    });
    $('tx-run').onclick = () => this.measure();
    $('tx-csv').onclick = () => { if (TX.res) download(`tinysa-tx-report-${stamp()}.csv`, new Blob([this.csv()], { type: 'text/csv' })); };
    $('tx-print').onclick = () => window.print();
    logBox(body, this.id, () => TX.res && {
      title: `${L(x.report)} ${fmtMHz(TX.res.f, 4)} MHz`,
      summary: this.logSummary(), csv: this.csv(),
    });
    this.show();
  },
  async measure() {
    const x = TX.txt, btn = $('tx-run'); btn.disabled = true;
    const att = +$('tx-att').value || 0, limit = +$('tx-limit').value || -40;
    const say = s => $('tx-result').innerHTML = `<p class="hint">${s}</p>`;
    try {
      await dev.cmd('rbw auto');
      say(L(x.searching));
      const wide = await scan(1e6, 350e6, 290);
      let p = peak(wide, 3e6);
      if (wide.l[p] < -70) { TX.res = null; say(L(x.none)); return; }
      let f = wide.f[p];
      let z = await scan(f - 2e6, f + 2e6, 290); f = z.f[peak(z)];
      z = await scan(f - 1e5, f + 1e5, 290); p = peak(z);
      const level = z.l[p]; f = z.f[p];
      z = await scan(f - 1e4, f + 1e4, 290); f = z.f[peak(z)];
      const harm = [];
      for (let n = 2; n <= 10; n++) {
        const h = f * n;
        if (h > 960e6) { harm.push({ n, f: h, over: true }); break; }
        say(`${L(x.measuring)}: ${L(x.harm).toLowerCase()} ${n}...`);
        const hz = await scan(h - 1e5, h + 1e5, 290);
        harm.push({ n, f: h, l: hz.l[peak(hz)], high: h > 350e6 });
      }
      say(`${L(x.measuring)}: ${L(x.spur).toLowerCase()}...`);
      const highWide = await scan(350e6, 960e6, 290);
      let spur = { l: -200, f: 0 };
      for (const d of [wide, highWide]) d.f.forEach((v, i) => {
        if (v < 3e6) return;
        for (let h = f; h < 1e9; h += f) if (Math.abs(v - h) < 3e6) return;
        if (d.l[i] > spur.l) spur = { l: d.l[i], f: v };
      });
      await setInput(0);
      await dev.cmd('resume');
      TX.res = { f, level, att, limit, harm, spur, label: $('tx-label').value, date: new Date(), version: dev.version };
      this.show();
    } catch (e) { say(`<span class="bad">${esc(e.message)}</span>`); }
    finally { btn.disabled = false; }
  },
  power(r) {
    const P = r.level + r.att, w = Math.pow(10, (P - 30) / 10);
    return [P, w >= 1 ? `${w.toFixed(w >= 10 ? 0 : 1)} W` : w >= 1e-3 ? `${(w * 1e3).toFixed(1)} mW` : `${(w * 1e6).toFixed(1)} µW`];
  },
  logSummary() {
    const r = TX.res, x = TX.txt, [P, pw] = this.power(r);
    const s = [[L(x.freq), `${fmtMHz(r.f)} MHz`], [L(x.power), `${P.toFixed(1)} dBm (${pw})`], [L(x.input), `${r.level.toFixed(1)} dBm`], [L(x.attS), `${r.att} dB`]];
    r.harm.filter(h => !h.over).forEach(h => s.push([`${L(x.harm)} ${h.n}`, `${(h.l - r.level).toFixed(1)} dBc`]));
    s.push([L(x.spur), `${(r.spur.l - r.level).toFixed(1)} dBc @ ${fmtMHz(r.spur.f, 3)} MHz`]);
    if (r.label) s.unshift(['', r.label]);
    return s;
  },
  show() {
    const r = TX.res, x = TX.txt;
    if (!r) return;
    const [P, pw] = this.power(r);
    const col = dbc => dbc <= r.limit ? 'good' : 'bad';
    let rows = r.harm.map(h => h.over
      ? `<tr><td>${h.n}</td><td class="num">${fmtMHz(h.f, 3)}</td><td colspan="2" class="hint">${L(x.over)}</td></tr>`
      : `<tr><td>${h.n}${h.high ? ' *' : ''}</td><td class="num">${fmtMHz(h.f, 3)}</td><td class="num">${(h.l + r.att).toFixed(1)} dBm</td>` +
        `<td class="num ${col(h.l - r.level)}">${(h.l - r.level).toFixed(1)} dBc</td></tr>`).join('');
    const sd = r.spur.l - r.level;
    rows += `<tr><td>${L(x.spur)}</td><td class="num">${fmtMHz(r.spur.f, 3)}</td><td class="num">${(r.spur.l + r.att).toFixed(1)} dBm</td>` +
            `<td class="num ${col(sd)}">${sd.toFixed(1)} dBc</td></tr>`;
    const warn = r.level > 0 ? `<p class="bad">${L(x.inDanger)}</p>` : r.level > -10 ? `<p class="warn">${L(x.inHigh)}</p>` : '';
    const st = Station.get();
    $('tx-result').innerHTML = `
      <h2 style="margin:0 0 4px">${L(x.report)}</h2>
      <p class="hint" style="margin:0 0 12px">${[st.call, st.name, r.label].filter(Boolean).map(esc).join(' · ')}${(st.call || r.label) ? ' · ' : ''}
        ${L(x.date)}: ${r.date.toLocaleString()} · ${L(x.attS)}: ${r.att} dB · ${esc(r.version)}</p>
      <div class="row" style="gap:32px">
        <div><div class="hint">${L(x.freq)}</div><div class="big">${fmtMHz(r.f)} MHz</div></div>
        <div><div class="hint">${L(x.power)}</div><div class="big">${P.toFixed(1)} dBm · ${pw}</div></div>
        <div><div class="hint">${L(x.input)}</div><div class="big">${r.level.toFixed(1)} dBm</div></div>
      </div>${warn}
      <table><tr><th>${L(x.harm)}</th><th>MHz</th><th>${L(x.level)}</th><th>dBc</th></tr>${rows}</table>
      <p class="hint">${L(x.ref)} (${r.limit} dBc)${r.harm.some(h => h.high) ? '<br>* ' + L(x.highNote) : ''}</p>`;
  },
  csv() {
    const r = TX.res;
    let s = `# transmitter report, ${r.date.toISOString()}, ${r.version}, attenuator ${r.att} dB, ${r.label}\n`;
    s += 'item,frequency_hz,level_dbm,dbc\n';
    s += `carrier,${Math.round(r.f)},${(r.level + r.att).toFixed(2)},0\n`;
    r.harm.filter(h => !h.over).forEach(h => s += `harmonic_${h.n},${Math.round(h.f)},${(h.l + r.att).toFixed(2)},${(h.l - r.level).toFixed(2)}\n`);
    s += `spur,${Math.round(r.spur.f)},${(r.spur.l + r.att).toFixed(2)},${(r.spur.l - r.level).toFixed(2)}\n`;
    return s;
  },
});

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
