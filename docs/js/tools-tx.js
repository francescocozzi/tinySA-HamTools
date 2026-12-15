// Transmitter tools: report, frequency drift, channel power and occupied
// bandwidth, spurious mask, power ramp.
'use strict';

// Attenuator and expected power, shared by every transmitter tool and kept.
const TXS = Object.assign({ att: 40, pW: 5, limit: -40 }, (() => { try { return JSON.parse(localStorage.getItem('hamtools-tx')) || {}; } catch (e) { return {}; } })());
const saveTXS = () => localStorage.setItem('hamtools-tx', JSON.stringify(TXS));

// Guide parts every transmitter tool shares
const TXG = {
  needs: [
    { en: 'An attenuator (or a dummy load with a sampling port) rated for the power of the radio. The "Attenuator for a transmitter" calculator gives the value.',
      it: 'Un attenuatore (o un carico fittizio con presa campione) adatto alla potenza della radio. Il calcolatore "Attenuatore per un trasmettitore" dà il valore.' },
    { en: 'A short coaxial cable from the attenuator to the LOW input.', it: 'Un cavo coassiale corto dall\'attenuatore all\'ingresso LOW.' },
  ],
  diagram: [
    { t: { en: 'Transmitter', it: 'Trasmettitore' }, k: 'src' },
    { t: { en: 'Attenuator or dummy load with tap', it: 'Attenuatore o carico con presa' }, k: 'att', n: { en: 'rated for the power', it: 'adatto alla potenza' } },
    { t: { en: 'tinySA LOW input', it: 'tinySA ingresso LOW' }, k: 'sa', n: { en: 'max +10 dBm', it: 'max +10 dBm' } },
  ],
  safety: [
    { en: 'Never connect a transmitter straight to the tinySA: +10 dBm (10 mW) is its absolute limit.', it: 'Non collegare mai un trasmettitore direttamente al tinySA: +10 dBm (10 mW) è il suo limite assoluto.' },
    { en: 'Write the power you will use and your attenuation below: the page tells you the level at the input before you transmit.',
      it: 'Scrivi qui sotto la potenza che userai e l\'attenuazione: la pagina ti dice il livello all\'ingresso prima che tu trasmetta.' },
    { en: 'The first attenuator takes almost all of the power: check its rating, and its duty cycle for long transmissions.',
      it: 'Il primo attenuatore dissipa quasi tutta la potenza: controlla quanta ne regge, e per quanto tempo nelle trasmissioni lunghe.' },
  ],
  limits: [
    { en: 'Level accuracy of the tinySA basic: about ±2 dB, plus the tolerance of your attenuator.', it: 'Precisione di livello del tinySA basic: circa ±2 dB, più la tolleranza del tuo attenuatore.' },
    { en: 'The carrier is searched on the LOW input, 1-350 MHz.', it: 'La portante si cerca sull\'ingresso LOW, 1-350 MHz.' },
  ],
};
const txt = {
  att: { en: 'Attenuation (dB)', it: 'Attenuazione (dB)' },
  pW: { en: 'Power you will use (W)', it: 'Potenza che userai (W)' },
  freq: { en: 'Frequency', it: 'Frequenza' }, power: { en: 'Power', it: 'Potenza' },
  input: { en: 'At the tinySA input', it: 'All\'ingresso del tinySA' },
  none: { en: 'No carrier above -70 dBm at the tinySA input (1-350 MHz). Is the radio transmitting? Is the attenuation too high?',
          it: 'Nessuna portante sopra -70 dBm all\'ingresso del tinySA (1-350 MHz). La radio sta trasmettendo? L\'attenuazione è troppo alta?' },
  start: { en: 'Start', it: 'Avvia' }, stop: { en: 'Stop', it: 'Ferma' }, measure: { en: 'Measure', it: 'Misura' },
  empty: { en: 'No measurement yet.', it: 'Nessuna misura.' },
};
// The attenuator and power fields with the live safety line. Returns nothing:
// the values are in TXS.
function txFields(row) {
  row.insertAdjacentHTML('afterbegin',
    `<label><span>${L(txt.pW)}</span><input type="number" class="txs-p" value="${TXS.pW}" step="any" min="0"></label>
     <label><span>${L(txt.att)}</span><input type="number" class="txs-a" value="${TXS.att}" step="1"></label>`);
  const line = el('p', { class: 'txs-check' });
  row.after(line);
  const upd = () => {
    TXS.pW = +row.querySelector('.txs-p').value; TXS.att = +row.querySelector('.txs-a').value; saveTXS();
    line.innerHTML = attCheck(TXS.pW, TXS.att);
  };
  row.querySelector('.txs-p').oninput = upd; row.querySelector('.txs-a').oninput = upd; upd();
}
// Refuse to measure when the expected input is above +10 dBm.
function txBlocked(out) {
  if (TXS.pW > 0 && 10 * Math.log10(TXS.pW * 1000) - TXS.att > 10) {
    out.innerHTML = `<p class="bad">${L({ en: 'Not measuring: with this power and attenuation the tinySA would be damaged.', it: 'Misura bloccata: con questa potenza e attenuazione il tinySA si danneggerebbe.' })}</p>`;
    return true;
  }
  return false;
}
const pwrText = inDbm => { const P = inDbm + TXS.att; return `${P.toFixed(1)} dBm · ${fmtW(dbmToW(P))}`; };

// ================================================================ transmitter report
const TXR = { res: null, ref: null, label: '' };
tool({
  id: 'tx-report', cat: 'tx',
  title: { en: 'Transmitter report', it: 'Report trasmettitore' },
  summary: { en: 'Frequency and power of the carrier, harmonics up to 960 MHz and the strongest spur, in a report you can print or keep in the log. Keep a report as reference to compare before and after a change (a filter, a new setting).',
             it: 'Frequenza e potenza della portante, armoniche fino a 960 MHz e spuria più forte, in un report da stampare o tenere nel registro. Tieni un report come riferimento per confrontare prima e dopo una modifica (un filtro, un\'impostazione).' },
  needs: [...TXG.needs, { en: 'The radio set to an unmodulated carrier: CW key down, or FM without speaking.', it: 'La radio su portante senza modulazione: CW a tasto abbassato, o FM senza parlare.' }],
  diagram: TXG.diagram, safety: TXG.safety,
  steps: [
    { en: 'Write the power you will use and the attenuation: the line below must be green or yellow.', it: 'Scrivi la potenza che userai e l\'attenuazione: la riga sotto deve essere verde o gialla.' },
    { en: 'Connect radio, attenuator and tinySA LOW input as in the drawing.', it: 'Collega radio, attenuatore e ingresso LOW del tinySA come nel disegno.' },
    { en: 'Set the radio to an unmodulated carrier.', it: 'Porta la radio su una portante senza modulazione.' },
    { en: 'Start transmitting, then press Measure. Keep transmitting until the report appears (about 30 s).', it: 'Inizia a trasmettere, poi premi Misura. Continua finché compare il report (circa 30 s).' },
    { en: 'To compare: press "Keep as reference", make your change, measure again. The Δ column shows the difference.', it: 'Per confrontare: premi "Tieni come riferimento", fai la modifica, rimisura. La colonna Δ mostra la differenza.' },
  ],
  reading: [
    { en: 'dBc is the level of a harmonic below the carrier: -50 dBc means 100 000 times weaker in power.', it: 'dBc è il livello di un\'armonica sotto la portante: -50 dBc vuol dire 100 000 volte più debole in potenza.' },
    { en: 'Overload test: add 10 dB of attenuation and measure again. Real harmonics keep the same dBc; harmonics made by the tinySA drop.', it: 'Prova di sovraccarico: aggiungi 10 dB di attenuazione e rimisura. Le armoniche vere restano uguali in dBc; quelle create dal tinySA calano.' },
    { en: 'Red harmonics on HF often mean a missing or wrong low-pass filter for the band.', it: 'Armoniche rosse in HF spesso indicano un filtro passa-basso assente o sbagliato per la banda.' },
    { en: 'Δ negative: lower than the reference, better.', it: 'Δ negativo: più basso del riferimento, meglio.' },
  ],
  limits: [...TXG.limits,
    { en: 'Harmonics above 350 MHz are measured on the HIGH input: lower level accuracy.', it: 'Le armoniche sopra 350 MHz sono misurate sull\'ingresso HIGH: precisione di livello minore.' },
    { en: 'The frequency is as exact as the reference of the tinySA (a crystal, some ppm). Repeated readings agree within a few Hz.', it: 'La frequenza è precisa quanto il riferimento del tinySA (un quarzo, qualche ppm). Letture ripetute concordano entro pochi Hz.' }],
  t: {
    limit: { en: 'Reference limit (dBc)', it: 'Limite di riferimento (dBc)' },
    station: { en: 'Radio and setting (for the report)', it: 'Radio e impostazione (per il report)' },
    ph: { en: 'e.g. IC-7300, 14.200 MHz, 5 W', it: 'es. IC-7300, 14.200 MHz, 5 W' },
    keep: { en: 'Keep as reference', it: 'Tieni come riferimento' }, drop: { en: 'Clear reference', it: 'Togli riferimento' },
    report: { en: 'Transmitter report', it: 'Report trasmettitore' }, date: { en: 'Date', it: 'Data' },
    attS: { en: 'Attenuator', it: 'Attenuatore' }, harm: { en: 'Harmonic', it: 'Armonica' }, level: { en: 'Level', it: 'Livello' },
    spur: { en: 'Strongest spur', it: 'Spuria più forte' }, over: { en: 'above 960 MHz', it: 'oltre 960 MHz' },
    inHigh: { en: 'Input above -10 dBm: the tinySA may add harmonics of its own. Add 10 dB of attenuation and measure again.',
              it: 'Ingresso sopra -10 dBm: il tinySA può aggiungere armoniche sue. Aggiungi 10 dB di attenuazione e rimisura.' },
    inDanger: { en: 'Input above 0 dBm: stop transmitting and add attenuation now.', it: 'Ingresso sopra 0 dBm: smetti di trasmettere e aggiungi subito attenuazione.' },
    ref: { en: 'Green: at or below the reference limit you chose. A reference, not a regulation.', it: 'Verde: uguale o sotto il limite di riferimento che hai scelto. È un riferimento, non una norma.' },
    refOf: { en: 'Reference', it: 'Riferimento' },
  },
  render(body) {
    const x = this.t;
    body.innerHTML = `<div class="card noprint"><div class="row">
      <label><span>${L(x.limit)}</span><input type="number" id="tx-limit" value="${TXS.limit}" step="1"></label>
      <label class="grow"><span>${L(x.station)}</span><input type="text" id="tx-label" placeholder="${esc(L(x.ph))}" value="${esc(TXR.label)}"></label></div>
      <div class="row"><button class="b primary" id="tx-run">${L(txt.measure)}</button>
      <button class="b" id="tx-keep">${L(TXR.ref ? x.drop : x.keep)}</button><span class="grow"></span>
      <button class="b" id="tx-csv">${L(T.saveCsv)}</button><button class="b" id="tx-print">${L(T.print)}</button></div></div>
      <div class="card print-area" id="tx-result"><p class="hint">${L(txt.empty)}</p></div>`;
    txFields(body.querySelector('.row'));
    $('tx-limit').oninput = () => { TXS.limit = +$('tx-limit').value; saveTXS(); this.show(); };
    $('tx-label').oninput = () => TXR.label = $('tx-label').value;
    $('tx-run').onclick = () => this.measure();
    $('tx-keep').onclick = () => { TXR.ref = TXR.ref ? null : TXR.res; $('tx-keep').textContent = L(TXR.ref ? x.drop : x.keep); this.show(); };
    $('tx-csv').onclick = () => { if (TXR.res) download(`tinysa-tx-report-${stamp()}.csv`, new Blob([this.csv()], { type: 'text/csv' })); };
    $('tx-print').onclick = () => window.print();
    logBox(body, this.id, () => TXR.res && { title: `${L(x.report)} ${fmtMHz(TXR.res.f, 4)} MHz`, summary: this.logSummary(), csv: this.csv() });
    this.show();
  },
  async measure() {
    const x = this.t, btn = $('tx-run'), out = $('tx-result');
    if (txBlocked(out)) return;
    btn.disabled = true;
    const say = s => out.innerHTML = `<p class="hint">${s}</p>`;
    try {
      const c = await findCarrier(say);
      if (!c) { TXR.res = null; say(L(txt.none)); return; }
      const harm = [];
      for (let n = 2; n <= 10; n++) {
        const h = c.f * n;
        if (h > 960e6) { harm.push({ n, f: h, over: true }); break; }
        say(`${L(x.harm)} ${n}...`);
        const hz = await scan(h - 1e5, h + 1e5, 290);
        harm.push({ n, f: h, l: hz.l[peak(hz)], high: h > 350e6 });
      }
      say(`${L(x.spur)}...`);
      const highWide = await scan(350e6, 960e6, 290);
      let spur = { l: -200, f: 0 };
      for (const d of [c.wide, highWide]) d.f.forEach((v, i) => {
        if (v < 3e6) return;
        for (let h = c.f; h < 1e9; h += c.f) if (Math.abs(v - h) < 3e6) return;
        if (d.l[i] > spur.l) spur = { l: d.l[i], f: v };
      });
      TXR.res = { f: c.f, level: c.level, att: TXS.att, harm, spur, label: $('tx-label').value, date: new Date(), version: dev.version };
      this.show();
    } catch (e) { say(`<span class="bad">${esc(e.message)}</span>`); }
    finally { await restore(); btn.disabled = false; }
  },
  logSummary() {
    const r = TXR.res, x = this.t;
    const s = [[L(txt.freq), `${fmtMHz(r.f)} MHz`], [L(txt.power), pwrTextAt(r)], [L(txt.input), `${r.level.toFixed(1)} dBm`], [L(x.attS), `${r.att} dB`]];
    r.harm.filter(h => !h.over).forEach(h => s.push([`${L(x.harm)} ${h.n}`, `${(h.l - r.level).toFixed(1)} dBc`]));
    s.push([L(x.spur), `${(r.spur.l - r.level).toFixed(1)} dBc @ ${fmtMHz(r.spur.f, 3)} MHz`]);
    if (r.label) s.unshift(['', r.label]);
    return s;
  },
  show() {
    const r = TXR.res, x = this.t, ref = TXR.ref && TXR.ref !== r ? TXR.ref : null;
    if (!r || !$('tx-result')) return;
    const col = dbc => dbc <= TXS.limit ? 'good' : 'bad';
    const delta = (v, rv) => ref ? `<td class="num">${rv === undefined ? '' : (v - rv >= 0 ? '+' : '') + (v - rv).toFixed(1)}</td>` : '';
    let rows = r.harm.map(h => {
      if (h.over) return `<tr><td>${h.n}</td><td class="num">${fmtMHz(h.f, 3)}</td><td colspan="${ref ? 3 : 2}" class="hint">${L(x.over)}</td></tr>`;
      const rh = ref && ref.harm.find(q => q.n === h.n && !q.over);
      const dbc = h.l - r.level;
      return `<tr><td>${h.n}${h.high ? ' *' : ''}</td><td class="num">${fmtMHz(h.f, 3)}</td><td class="num">${(h.l + r.att).toFixed(1)} dBm</td>` +
             `<td class="num ${col(dbc)}">${dbc.toFixed(1)} dBc</td>${delta(dbc, rh ? rh.l - ref.level : undefined)}</tr>`;
    }).join('');
    const sd = r.spur.l - r.level;
    rows += `<tr><td>${L(x.spur)}</td><td class="num">${fmtMHz(r.spur.f, 3)}</td><td class="num">${(r.spur.l + r.att).toFixed(1)} dBm</td>` +
            `<td class="num ${col(sd)}">${sd.toFixed(1)} dBc</td>${delta(sd, ref ? ref.spur.l - ref.level : undefined)}</tr>`;
    const warn = r.level > 0 ? `<p class="bad">${L(x.inDanger)}</p>` : r.level > -10 ? `<p class="warn">${L(x.inHigh)}</p>` : '';
    const st = Station.get();
    const P = r.level + r.att;
    $('tx-result').innerHTML = `
      <h2 style="margin:0 0 4px">${L(x.report)}</h2>
      <p class="hint" style="margin:0 0 12px">${[st.call, st.name, r.label].filter(Boolean).map(esc).join(' · ')}${(st.call || st.name || r.label) ? ' · ' : ''}
        ${L(x.date)}: ${r.date.toLocaleString()} · ${L(x.attS)}: ${r.att} dB · ${esc(r.version)}</p>
      <div class="row" style="gap:32px">
        <div><div class="hint">${L(txt.freq)}</div><div class="big">${fmtMHz(r.f)} MHz</div></div>
        <div><div class="hint">${L(txt.power)}</div><div class="big">${pwrTextAt(r)}</div>${ref ? `<div class="hint">Δ ${(P - ref.level - ref.att >= 0 ? '+' : '')}${(P - ref.level - ref.att).toFixed(1)} dB</div>` : ''}</div>
        <div><div class="hint">${L(txt.input)}</div><div class="big">${r.level.toFixed(1)} dBm</div></div>
      </div>${warn}
      <table><tr><th>${L(x.harm)}</th><th>MHz</th><th>${L(x.level)}</th><th>dBc</th>${ref ? '<th>Δ dB</th>' : ''}</tr>${rows}</table>
      <p class="hint">${L(x.ref)} (${TXS.limit} dBc)${r.harm.some(h => h.high) ? '<br>* ' + L({ en: 'measured on the HIGH input: lower level accuracy.', it: 'misurata sull\'ingresso HIGH: precisione di livello minore.' }) : ''}
      ${ref ? `<br>Δ: ${L(x.refOf)} ${ref.date.toLocaleTimeString()}${ref.label ? ' (' + esc(ref.label) + ')' : ''}` : ''}</p>`;
  },
  csv() {
    const r = TXR.res;
    let s = `# transmitter report, ${r.date.toISOString()}, ${r.version}, attenuator ${r.att} dB, ${r.label}\n`;
    s += 'item,frequency_hz,level_dbm,dbc\n';
    s += `carrier,${Math.round(r.f)},${(r.level + r.att).toFixed(2)},0\n`;
    r.harm.filter(h => !h.over).forEach(h => s += `harmonic_${h.n},${Math.round(h.f)},${(h.l + r.att).toFixed(2)},${(h.l - r.level).toFixed(2)}\n`);
    s += `spur,${Math.round(r.spur.f)},${(r.spur.l + r.att).toFixed(2)},${(r.spur.l - r.level).toFixed(2)}\n`;
    return s;
  },
});
function pwrTextAt(r) { const P = r.level + r.att; return `${P.toFixed(1)} dBm · ${fmtW(dbmToW(P))}`; }

// ================================================================ frequency drift
const DR = { running: false, t: [], f: [], l: [], f0: 0, minutes: 5 };
tool({
  id: 'tx-drift', cat: 'tx',
  title: { en: 'Frequency drift', it: 'Deriva di frequenza' },
  summary: { en: 'How the frequency of a carrier moves while it warms up: a measurement every few seconds, a chart, total drift in Hz and ppm.',
             it: 'Come si sposta la frequenza di una portante mentre si scalda: una misura ogni pochi secondi, un grafico, la deriva totale in Hz e ppm.' },
  needs: [...TXG.needs, { en: 'A dummy load and an attenuator rated for a long transmission at that power (FM or CW key down).', it: 'Un carico fittizio e un attenuatore adatti a una trasmissione lunga a quella potenza (FM o CW a tasto abbassato).' }],
  diagram: TXG.diagram, safety: [...TXG.safety,
    { en: 'Long transmissions heat the radio, the load and the attenuator: use low power, and stop if anything gets hot.', it: 'Le trasmissioni lunghe scaldano radio, carico e attenuatore: usa poca potenza, e fermati se qualcosa scotta.' },
    { en: 'Many radios have a transmit timer (TOT): disable it or choose a shorter duration.', it: 'Molte radio hanno un timer di trasmissione (TOT): disattivalo o scegli una durata più breve.' }],
  steps: [
    { en: 'Switch the tinySA on at least 15 minutes before: its own reference drifts while it warms up.', it: 'Accendi il tinySA almeno 15 minuti prima: anche il suo riferimento deriva mentre si scalda.' },
    { en: 'Write power and attenuation, and choose the duration.', it: 'Scrivi potenza e attenuazione, e scegli la durata.' },
    { en: 'Start transmitting an unmodulated carrier, then press Start.', it: 'Inizia a trasmettere una portante senza modulazione, poi premi Avvia.' },
    { en: 'Keep transmitting until the end, or press Stop.', it: 'Continua a trasmettere fino alla fine, o premi Ferma.' },
  ],
  reading: [
    { en: 'The chart shows the frequency minus the first reading. A radio usually drifts most in the first minutes, then settles.', it: 'Il grafico mostra la frequenza meno la prima lettura. Una radio di solito deriva di più nei primi minuti, poi si stabilizza.' },
    { en: 'ppm (parts per million) lets you compare bands: 1 ppm is 14 Hz on 14 MHz and 145 Hz on 145 MHz.', it: 'I ppm (parti per milione) permettono di confrontare le bande: 1 ppm sono 14 Hz a 14 MHz e 145 Hz a 145 MHz.' },
    { en: 'For digital modes like FT8, a drift of a few Hz over one 15 s period is already noticeable.', it: 'Per i modi digitali come FT8, una deriva di pochi Hz in un periodo di 15 s si nota già.' },
  ],
  limits: [
    { en: 'This is a relative measurement: it shows how much the frequency moves, not how exact it is. The absolute frequency is as exact as the reference of the tinySA.',
      it: 'È una misura relativa: mostra quanto si sposta la frequenza, non quanto è esatta. La frequenza assoluta è precisa quanto il riferimento del tinySA.' },
    { en: 'Resolution a few Hz: the centre is taken between the two sides of the measuring filter. A carrier with modulation or noise is less steady.', it: 'Risoluzione di pochi Hz: il centro si prende fra i due fianchi del filtro di misura. Una portante modulata o rumorosa è meno stabile.' },
    { en: 'The tinySA itself drifts with temperature: what you see is radio plus tinySA.', it: 'Anche il tinySA deriva con la temperatura: quello che vedi è radio più tinySA.' },
  ],
  t: {
    dur: { en: 'Duration', it: 'Durata' }, min: { en: 'min', it: 'min' },
    first: { en: 'First reading', it: 'Prima lettura' }, now: { en: 'Now', it: 'Adesso' },
    total: { en: 'Drift', it: 'Deriva' }, span: { en: 'Max - min', it: 'Max - min' }, elapsed: { en: 'Elapsed', it: 'Trascorso' },
    lost: { en: 'Carrier lost: is the radio still transmitting?', it: 'Portante persa: la radio sta ancora trasmettendo?' },
    title: { en: 'Frequency drift', it: 'Deriva di frequenza' },
  },
  render(body) {
    const x = this.t;
    body.innerHTML = `<div class="card"><div class="row">
      <label><span>${L(x.dur)}</span><select id="dr-min">${[1, 2, 5, 10, 20, 30].map(m => `<option value="${m}">${m} ${L(x.min)}</option>`).join('')}</select></label>
      <button class="b primary" id="dr-run">${L(DR.running ? txt.stop : txt.start)}</button><span class="grow"></span>
      <button class="b" id="dr-csv">${L(T.saveCsv)}</button><button class="b" id="dr-png">${L(T.savePng)}</button></div>
      <div id="dr-out" class="row" style="gap:28px"></div><canvas class="chart" id="dr-chart"></canvas></div>`;
    txFields(body.querySelector('.row'));
    $('dr-min').value = DR.minutes; $('dr-min').onchange = () => DR.minutes = +$('dr-min').value;
    $('dr-run').onclick = () => DR.running ? (DR.running = false) : this.run();
    $('dr-csv').onclick = () => { if (DR.t.length) download(`tinysa-drift-${stamp()}.csv`, new Blob([this.csv()], { type: 'text/csv' })); };
    $('dr-png').onclick = () => $('dr-chart').toBlob(b => download(`tinysa-drift-${stamp()}.png`, b));
    logBox(body, this.id, () => DR.t.length > 1 && { title: `${L(x.title)} ${fmtMHz(DR.f0, 4)} MHz`, summary: this.stats(), csv: this.csv() });
    this.draw();
  },
  leave() { DR.running = false; },
  async run() {
    const x = this.t, out = $('dr-out');
    if (txBlocked(out)) return;
    DR.running = true; $('dr-run').textContent = L(txt.stop);
    DR.t = []; DR.f = []; DR.l = [];
    try {
      const c = await findCarrier(s => out.innerHTML = `<p class="hint">${s}</p>`);
      if (!c) { out.innerHTML = `<p class="bad">${L(txt.none)}</p>`; return; }
      let f = c.f; DR.f0 = f;
      await dev.cmd('rbw 3');
      const t0 = Date.now(), end = t0 + DR.minutes * 60e3;
      while (DR.running && Date.now() < end) {
        const z = await scan(f - 1e4, f + 1e4, 290);
        const p = centerOf(z);
        if (p.l < -80) { out.insertAdjacentHTML('beforeend', `<p class="bad">${L(x.lost)}</p>`); break; }
        f = p.f;
        DR.t.push((Date.now() - t0) / 1000); DR.f.push(p.f); DR.l.push(p.l);
        this.draw();
      }
    } catch (e) { out.innerHTML = `<p class="bad">${esc(e.message)}</p>`; }
    finally { DR.running = false; await restore(); if ($('dr-run')) $('dr-run').textContent = L(txt.start); }
  },
  stats() {
    const x = this.t, n = DR.f.length, d = DR.f.map(v => v - DR.f[0]);
    const ppm = v => (v / DR.f[0] * 1e6).toFixed(2);
    return [[L(x.first), `${fmtMHz(DR.f[0])} MHz`], [L(x.now), `${fmtMHz(DR.f[n - 1])} MHz`],
            [L(x.total), `${d[n - 1] >= 0 ? '+' : ''}${d[n - 1].toFixed(0)} Hz (${ppm(d[n - 1])} ppm)`],
            [L(x.span), `${(Math.max(...d) - Math.min(...d)).toFixed(0)} Hz`],
            [L(x.elapsed), `${(DR.t[n - 1] / 60).toFixed(1)} min`]];
  },
  draw() {
    if (!$('dr-chart')) return;
    if (DR.t.length) $('dr-out').innerHTML = this.stats().map(([k, v]) => `<div><div class="hint">${k}</div><div class="big" style="font-size:20px">${v}</div></div>`).join('');
    const d = DR.f.map(v => v - DR.f[0]);
    drawChart($('dr-chart'), { series: [{ x: DR.t.map(s => s / 60), y: d, color: '#f2c744', dots: DR.t.length < 60 }],
      xmin: 0, xmax: Math.max(DR.minutes, ...DR.t.map(s => s / 60)), xfmt: v => v.toFixed(1), xlabel: 'min', ylabel: 'Δ Hz',
      ymin: Math.min(-50, ...d) - 10, ymax: Math.max(50, ...d) + 10 });
  },
  csv() { return 'time_s,frequency_hz,offset_hz,level_dbm\n' + DR.t.map((t, i) => `${t.toFixed(1)},${DR.f[i].toFixed(0)},${(DR.f[i] - DR.f[0]).toFixed(0)},${(DR.l[i] + TXS.att).toFixed(2)}`).join('\n') + '\n'; },
});

// ================================================================ channel power and occupied bandwidth
const CH = { res: null, spacing: 12.5, sweeps: 5 };
tool({
  id: 'tx-channel', cat: 'tx',
  title: { en: 'Channel power and bandwidth', it: 'Potenza di canale e banda' },
  summary: { en: 'For FM and wide modes: power in the channel, occupied bandwidth (99 % of the power) and how much leaks into the next channels.',
             it: 'Per FM e modi larghi: potenza nel canale, banda occupata (99 % della potenza) e quanto finisce nei canali vicini.' },
  needs: [...TXG.needs, { en: 'The radio in FM (or the mode to check), with the modulation you want to examine: speech, a test tone or a data signal.', it: 'La radio in FM (o il modo da controllare), con la modulazione da esaminare: voce, un tono di prova o un segnale dati.' }],
  diagram: TXG.diagram, safety: TXG.safety,
  steps: [
    { en: 'Write power and attenuation; choose the channel spacing.', it: 'Scrivi potenza e attenuazione; scegli la canalizzazione.' },
    { en: 'Start transmitting with the modulation, then press Measure. Keep the modulation steady for about 20 s.', it: 'Inizia a trasmettere con la modulazione, poi premi Misura. Tieni la modulazione costante per circa 20 s.' },
    { en: 'Compare with an unmodulated carrier to see what the modulation adds.', it: 'Confronta con la portante senza modulazione per vedere cosa aggiunge la modulazione.' },
  ],
  reading: [
    { en: 'Occupied bandwidth: the width that holds 99 % of the power. For 12.5 kHz FM channels it should stay around 11 kHz or less, for 25 kHz around 16 kHz.',
      it: 'Banda occupata: la larghezza che contiene il 99 % della potenza. Per canali FM da 12,5 kHz dovrebbe restare intorno a 11 kHz o meno, per 25 kHz intorno a 16 kHz.' },
    { en: 'Adjacent channel: the power in the channel next door, in dB below your channel. More negative is better: overdeviation raises it.',
      it: 'Canale adiacente: la potenza nel canale accanto, in dB sotto il tuo. Più negativo è meglio: una deviazione eccessiva la alza.' },
    { en: 'The power is averaged over several sweeps, so speech gives a lower and more variable value than a steady tone.', it: 'La potenza è la media di più sweep: con la voce viene più bassa e variabile che con un tono fisso.' },
  ],
  limits: [...TXG.limits,
    { en: 'Not for SSB or CW: the narrowest filter of the tinySA basic is about 2.6 kHz, as wide as an SSB channel.', it: 'Non per SSB o CW: il filtro più stretto del tinySA basic è circa 2,6 kHz, largo quanto un canale SSB.' },
    { en: 'The adjacent channel measurement is limited by the noise floor and the filter shape of the tinySA: values below about -50 dB are not reliable.',
      it: 'La misura del canale adiacente è limitata dal rumore e dalla forma del filtro del tinySA: valori sotto circa -50 dB non sono affidabili.' }],
  t: {
    spacing: { en: 'Channel spacing (kHz)', it: 'Canalizzazione (kHz)' }, sweeps: { en: 'Sweeps to average', it: 'Sweep da mediare' },
    chp: { en: 'Channel power', it: 'Potenza nel canale' }, obw: { en: 'Occupied bandwidth (99 %)', it: 'Banda occupata (99 %)' },
    lo: { en: 'Lower adjacent channel', it: 'Canale adiacente sotto' }, hi: { en: 'Upper adjacent channel', it: 'Canale adiacente sopra' },
    rbw: { en: 'RBW used', it: 'RBW usata' }, title: { en: 'Channel power', it: 'Potenza di canale' },
    sweep: { en: 'Sweep', it: 'Sweep' },
  },
  render(body) {
    const x = this.t;
    body.innerHTML = `<div class="card"><div class="row">
      <label><span>${L(x.spacing)}</span><select id="ch-sp">${[6.25, 12.5, 20, 25, 50, 100].map(v => `<option>${v}</option>`).join('')}</select></label>
      <label><span>${L(x.sweeps)}</span><input type="number" id="ch-n" value="${CH.sweeps}" min="1" max="30"></label>
      <button class="b primary" id="ch-run">${L(txt.measure)}</button><span class="grow"></span>
      <button class="b" id="ch-csv">${L(T.saveCsv)}</button><button class="b" id="ch-png">${L(T.savePng)}</button></div>
      <div id="ch-out"></div><canvas class="chart" id="ch-chart"></canvas></div>`;
    txFields(body.querySelector('.row'));
    $('ch-sp').value = CH.spacing; $('ch-sp').onchange = () => CH.spacing = +$('ch-sp').value;
    $('ch-n').onchange = () => CH.sweeps = Math.max(1, Math.min(30, +$('ch-n').value | 0));
    $('ch-run').onclick = () => this.measure();
    $('ch-csv').onclick = () => { if (CH.res) download(`tinysa-channel-${stamp()}.csv`, new Blob([this.csv()], { type: 'text/csv' })); };
    $('ch-png').onclick = () => $('ch-chart').toBlob(b => download(`tinysa-channel-${stamp()}.png`, b));
    logBox(body, this.id, () => CH.res && { title: `${L(x.title)} ${fmtMHz(CH.res.f, 4)} MHz`, summary: this.stats(), csv: this.csv() });
    this.show();
  },
  async measure() {
    const x = this.t, out = $('ch-out'), btn = $('ch-run');
    if (txBlocked(out)) return;
    btn.disabled = true;
    const say = s => out.innerHTML = `<p class="hint">${s}</p>`;
    try {
      const c = await findCarrier(say);
      if (!c) { say(L(txt.none)); return; }
      const bw = CH.spacing * 1e3, span = 3 * bw + bw;       // the channel and one each side, with margin
      const rbwK = Math.max(3, Math.min(30, Math.round(bw / 4 / 1e3)));
      await dev.cmd(`rbw ${rbwK}`);
      const rbw = (await actualRbw()) || rbwK * 1e3;
      let lin = null, d;
      for (let k = 0; k < CH.sweeps; k++) {
        say(`${L(x.sweep)} ${k + 1}/${CH.sweeps}...`);
        d = await scan(c.f - span / 2, c.f + span / 2, 290);
        const v = d.l.map(l => 10 ** (l / 10));
        lin = lin ? lin.map((a, i) => a + v[i]) : v;
      }
      lin = lin.map(a => a / CH.sweeps);
      const df = d.f[1] - d.f[0], scale = df / rbw;      // points per RBW
      const sum = (lo, hi) => lin.reduce((s, v, i) => d.f[i] >= lo && d.f[i] < hi ? s + v : s, 0) * scale;
      const chP = sum(c.f - bw / 2, c.f + bw / 2);
      const loP = sum(c.f - 1.5 * bw, c.f - bw / 2), hiP = sum(c.f + bw / 2, c.f + 1.5 * bw);
      // 99 % occupied bandwidth: 0.5 % of the total power cut from each side
      const tot = lin.reduce((a, b) => a + b, 0);
      let acc = 0, i0 = 0, i1 = lin.length - 1;
      for (let i = 0; i < lin.length; i++) { acc += lin[i]; if (acc >= 0.005 * tot) { i0 = i; break; } }
      acc = 0;
      for (let i = lin.length - 1; i >= 0; i--) { acc += lin[i]; if (acc >= 0.005 * tot) { i1 = i; break; } }
      CH.res = { f: c.f, d, lin, bw, rbw, chP: 10 * Math.log10(chP), loP: 10 * Math.log10(loP), hiP: 10 * Math.log10(hiP),
                 obw: d.f[i1] - d.f[i0], o0: d.f[i0], o1: d.f[i1], att: TXS.att };
      this.show();
    } catch (e) { say(`<span class="bad">${esc(e.message)}</span>`); }
    finally { await restore(); btn.disabled = false; }
  },
  stats() {
    const r = CH.res, x = this.t;
    return [[L(txt.freq), `${fmtMHz(r.f)} MHz`], [L(x.chp), pwrText(r.chP)], [L(x.obw), `${(r.obw / 1e3).toFixed(1)} kHz`],
            [L(x.lo), `${(r.loP - r.chP).toFixed(1)} dB`], [L(x.hi), `${(r.hiP - r.chP).toFixed(1)} dB`],
            [L(x.spacing), `${r.bw / 1e3} kHz`], [L(x.rbw), `${(r.rbw / 1e3).toFixed(1)} kHz`]];
  },
  show() {
    const r = CH.res; if (!r || !$('ch-out')) return;
    $('ch-out').innerHTML = `<div class="row" style="gap:28px">${this.stats().map(([k, v]) => `<div><div class="hint">${k}</div><div class="big" style="font-size:20px">${v}</div></div>`).join('')}</div>`;
    const y = r.lin.map(v => 10 * Math.log10(v) + r.att), xk = r.d.f.map(f => (f - r.f) / 1e3);
    drawChart($('ch-chart'), { series: [{ x: xk, y, color: '#f2c744' }], band: [-r.bw / 2e3, r.bw / 2e3],
      xfmt: v => v.toFixed(1), xlabel: L({ en: 'kHz from the carrier', it: 'kHz dalla portante' }), ylabel: 'dBm',
      ymax: Math.ceil((Math.max(...y) + 5) / 10) * 10, ymin: Math.ceil((Math.max(...y) + 5) / 10) * 10 - 80,
      marks: [{ x: (r.o0 - r.f) / 1e3, y: y[r.d.f.indexOf(r.o0)], label: '0.5%', color: '#45c48a' }, { x: (r.o1 - r.f) / 1e3, y: y[r.d.f.indexOf(r.o1)], label: '99.5%', color: '#45c48a' }] });
  },
  csv() { const r = CH.res; return 'frequency_hz,offset_hz,level_dbm\n' + r.d.f.map((f, i) => `${f},${(f - r.f).toFixed(0)},${(10 * Math.log10(r.lin[i]) + r.att).toFixed(2)}`).join('\n') + '\n'; },
});

// ================================================================ spurious mask
const MK = { res: null, passes: 2, guard: 50 };
const MK_SEG = [[1e6, 30e6], [30e6, 350e6], [350e6, 960e6]];
tool({
  id: 'tx-mask', cat: 'tx',
  title: { en: 'Spurious emissions mask', it: 'Maschera delle emissioni spurie' },
  summary: { en: 'The whole range from 1 to 960 MHz against a limit line you set in dBc: every emission above the line is listed.',
             it: 'Tutta la gamma da 1 a 960 MHz confrontata con una linea di limite che scegli tu in dBc: ogni emissione sopra la linea viene elencata.' },
  needs: [...TXG.needs, { en: 'The radio on an unmodulated carrier.', it: 'La radio su una portante senza modulazione.' }],
  diagram: TXG.diagram, safety: TXG.safety,
  steps: [
    { en: 'Write power and attenuation, the limit in dBc and the guard band around the carrier.', it: 'Scrivi potenza e attenuazione, il limite in dBc e la fascia di rispetto attorno alla portante.' },
    { en: 'Start transmitting, press Measure and keep transmitting until the charts appear (about 30 s with 2 passes).', it: 'Inizia a trasmettere, premi Misura e continua finché compaiono i grafici (circa 30 s con 2 passate).' },
    { en: 'For every emission above the line, repeat with 10 dB more attenuation: if it drops in dBc it comes from the tinySA.', it: 'Per ogni emissione sopra la linea, ripeti con 10 dB di attenuazione in più: se cala in dBc viene dal tinySA.' },
  ],
  reading: [
    { en: 'The red line is your limit relative to the carrier. Typical references: -40 dBc on HF for low power, -60 dBc on VHF. Check the rules that apply to you.',
      it: 'La linea rossa è il tuo limite rispetto alla portante. Riferimenti tipici: -40 dBc in HF per basse potenze, -60 dBc in VHF. Controlla le norme che valgono per te.' },
    { en: 'Several passes with max hold catch emissions that come and go.', it: 'Più passate con max hold catturano emissioni che vanno e vengono.' },
    { en: 'Emissions at a multiple of the carrier are harmonics; others may come from the synthesizer, the PA or a nearby station.', it: 'Le emissioni a multipli della portante sono armoniche; le altre possono venire dal sintetizzatore, dal finale o da una stazione vicina.' },
  ],
  limits: [...TXG.limits,
    { en: 'Coarse resolution: 290 points per segment. Narrow emissions close to the carrier are hidden by the guard band.', it: 'Risoluzione grossolana: 290 punti per segmento. Emissioni strette vicine alla portante sono coperte dalla fascia di rispetto.' },
    { en: 'The noise floor depends on the attenuation: with -40 dBm at the input you cannot see -60 dBc. Use less attenuation (staying below -10 dBm) to see deeper.',
      it: 'Il rumore di fondo dipende dall\'attenuazione: con -40 dBm all\'ingresso non vedi -60 dBc. Usa meno attenuazione (restando sotto -10 dBm) per vedere più in basso.' },
    { en: 'A local broadcast or mobile station can show up as a "spur": check with the radio switched off.', it: 'Una stazione di radiodiffusione o di telefonia vicina può apparire come "spuria": controlla a radio spenta.' }],
  t: {
    limit: { en: 'Limit (dBc)', it: 'Limite (dBc)' }, guard: { en: 'Guard around carrier (kHz)', it: 'Fascia di rispetto (kHz)' },
    passes: { en: 'Passes (max hold)', it: 'Passate (max hold)' }, pass: { en: 'Pass', it: 'Passata' },
    floor: { en: 'Noise floor', it: 'Rumore di fondo' }, ok: { en: 'Nothing above the limit.', it: 'Niente sopra il limite.' },
    found: { en: 'Emissions above the limit', it: 'Emissioni sopra il limite' }, harm: { en: 'harmonic', it: 'armonica' },
    title: { en: 'Spurious mask', it: 'Maschera spurie' }, worst: { en: 'Worst emission', it: 'Emissione peggiore' },
  },
  render(body) {
    const x = this.t;
    body.innerHTML = `<div class="card"><div class="row">
      <label><span>${L(x.limit)}</span><input type="number" id="mk-limit" value="${TXS.limit}" step="1"></label>
      <label><span>${L(x.guard)}</span><input type="number" id="mk-guard" value="${MK.guard}" step="10" min="0"></label>
      <label><span>${L(x.passes)}</span><input type="number" id="mk-pass" value="${MK.passes}" min="1" max="10"></label>
      <button class="b primary" id="mk-run">${L(txt.measure)}</button><span class="grow"></span>
      <button class="b" id="mk-csv">${L(T.saveCsv)}</button></div>
      <div id="mk-out"></div>${MK_SEG.map((s, i) => `<canvas class="chart small" id="mk-c${i}"></canvas>`).join('')}</div>`;
    txFields(body.querySelector('.row'));
    $('mk-limit').oninput = () => { TXS.limit = +$('mk-limit').value; saveTXS(); this.show(); };
    $('mk-guard').oninput = () => { MK.guard = +$('mk-guard').value; this.show(); };
    $('mk-pass').onchange = () => MK.passes = Math.max(1, Math.min(10, +$('mk-pass').value | 0));
    $('mk-run').onclick = () => this.measure();
    $('mk-csv').onclick = () => { if (MK.res) download(`tinysa-spur-mask-${stamp()}.csv`, new Blob([this.csv()], { type: 'text/csv' })); };
    logBox(body, this.id, () => MK.res && { title: `${L(x.title)} ${fmtMHz(MK.res.f, 4)} MHz`, summary: this.stats(), csv: this.csv() });
    this.show();
  },
  async measure() {
    const x = this.t, out = $('mk-out'), btn = $('mk-run');
    if (txBlocked(out)) return;
    btn.disabled = true;
    const say = s => out.innerHTML = `<p class="hint">${s}</p>`;
    try {
      const c = await findCarrier(say);
      if (!c) { say(L(txt.none)); return; }
      const seg = MK_SEG.map(() => null);
      for (let p = 0; p < MK.passes; p++) for (let i = 0; i < MK_SEG.length; i++) {
        say(`${L(x.pass)} ${p + 1}/${MK.passes}: ${fmtMHz(MK_SEG[i][0], 0)}-${fmtMHz(MK_SEG[i][1], 0)} MHz...`);
        const d = await scan(MK_SEG[i][0], MK_SEG[i][1], 290);
        seg[i] = seg[i] ? { f: d.f, l: d.l.map((v, k) => Math.max(v, seg[i].l[k])) } : d;
      }
      MK.res = { f: c.f, level: c.level, seg, att: TXS.att };
      this.show();
    } catch (e) { say(`<span class="bad">${esc(e.message)}</span>`); }
    finally { await restore(); btn.disabled = false; }
  },
  // local maxima above the limit, outside the guard band
  hits() {
    const r = MK.res, lim = r.level + TXS.limit, g = Math.max(MK.guard * 1e3, 0), out = [];
    for (const d of r.seg) for (let i = 0; i < d.f.length; i++) {
      const v = d.l[i];
      if (v <= lim || Math.abs(d.f[i] - r.f) <= g + (d.f[1] - d.f[0])) continue;
      if ((i > 0 && d.l[i - 1] > v) || (i < d.f.length - 1 && d.l[i + 1] >= v)) continue;
      const n = d.f[i] / r.f, harm = Math.abs(n - Math.round(n)) * r.f < 1.5 * (d.f[1] - d.f[0]) && Math.round(n) >= 2 ? Math.round(n) : 0;
      out.push({ f: d.f[i], l: v, dbc: v - r.level, harm });
    }
    return out.sort((a, b) => b.dbc - a.dbc);
  },
  stats() {
    const r = MK.res, x = this.t, h = this.hits();
    const floor = Math.min(...r.seg.flatMap(d => d.l));
    const s = [[L(txt.freq), `${fmtMHz(r.f)} MHz`], [L(txt.power), pwrText(r.level)], [L(x.limit), `${TXS.limit} dBc`],
               [L(x.floor), `${(floor - r.level).toFixed(0)} dBc`]];
    s.push([L(x.found), `${h.length}`]);
    h.slice(0, 10).forEach(e => s.push([`${fmtMHz(e.f, 3)} MHz${e.harm ? ` (${L(x.harm)} ${e.harm})` : ''}`, `${e.dbc.toFixed(1)} dBc`]));
    return s;
  },
  show() {
    const r = MK.res, x = this.t; if (!r || !$('mk-out')) return;
    const h = this.hits(), floor = Math.min(...r.seg.flatMap(d => d.l));
    $('mk-out').innerHTML = `<div class="row" style="gap:28px">
        <div><div class="hint">${L(txt.freq)}</div><div class="big" style="font-size:20px">${fmtMHz(r.f)} MHz</div></div>
        <div><div class="hint">${L(txt.power)}</div><div class="big" style="font-size:20px">${pwrText(r.level)}</div></div>
        <div><div class="hint">${L(x.floor)}</div><div class="big" style="font-size:20px">${(floor - r.level).toFixed(0)} dBc</div></div></div>
      ${floor - r.level > TXS.limit - 6 ? `<p class="warn">${L({ en: 'The noise floor is close to your limit: you cannot see emissions just below it. Use less attenuation.', it: 'Il rumore di fondo è vicino al limite: non vedi le emissioni appena sotto. Usa meno attenuazione.' })}</p>` : ''}
      ${h.length ? `<h3 class="bad">${L(x.found)}: ${h.length}</h3><table><tr><th>MHz</th><th>dBc</th><th></th></tr>${h.slice(0, 20).map(e =>
        `<tr><td class="num">${fmtMHz(e.f, 3)}</td><td class="num bad">${e.dbc.toFixed(1)}</td><td>${e.harm ? `${L(x.harm)} ${e.harm}` : ''}</td></tr>`).join('')}</table>`
        : `<p class="good">${L(x.ok)}</p>`}`;
    r.seg.forEach((d, i) => drawChart($(`mk-c${i}`), {
      series: [{ x: d.f.map(f => f / 1e6), y: d.l.map(v => v - r.level), color: '#f2c744' }],
      hlines: [{ y: TXS.limit, color: '#ef5d5d', label: `${TXS.limit} dBc` }],
      ymax: 5, ymin: -90, xfmt: v => v.toFixed(i ? 0 : 1), xlabel: 'MHz', ylabel: 'dBc',
      band: r.f >= d.f[0] && r.f <= d.f[d.f.length - 1] ? [(r.f - MK.guard * 1e3) / 1e6, (r.f + MK.guard * 1e3) / 1e6] : null,
      marks: h.filter(e => e.f >= d.f[0] && e.f <= d.f[d.f.length - 1]).slice(0, 5).map(e => ({ x: e.f / 1e6, y: e.dbc, color: '#ef5d5d' })) }));
  },
  csv() {
    const r = MK.res;
    return `# carrier ${Math.round(r.f)} Hz ${(r.level + r.att).toFixed(2)} dBm, limit ${TXS.limit} dBc\nfrequency_hz,level_dbm,dbc\n` +
      r.seg.flatMap(d => d.f.map((f, i) => `${f},${(d.l[i] + r.att).toFixed(2)},${(d.l[i] - r.level).toFixed(2)}`)).join('\n') + '\n';
  },
});

// ================================================================ power ramp
const RP = { rows: [], f: 0, busy: false, set: '' };
tool({
  id: 'tx-ramp', cat: 'tx',
  title: { en: 'Power ramp', it: 'Rampa di potenza' },
  summary: { en: 'Measure output power and harmonics at several power settings: see where an amplifier stops growing (compression) and where harmonics get worse.',
             it: 'Misura potenza d\'uscita e armoniche a diverse impostazioni di potenza: vedi dove un amplificatore smette di crescere (compressione) e dove le armoniche peggiorano.' },
  needs: [...TXG.needs, { en: 'Attenuation chosen for the highest power you will reach, not the lowest.', it: 'Attenuazione scelta per la potenza più alta che raggiungerai, non per la più bassa.' }],
  diagram: TXG.diagram, safety: [...TXG.safety,
    { en: 'Write the highest power of the ramp in the power field: the safety check uses it.', it: 'Scrivi nel campo potenza la potenza più alta della rampa: il controllo di sicurezza usa quella.' }],
  steps: [
    { en: 'Write the highest power and the attenuation; the line must be green or yellow.', it: 'Scrivi la potenza più alta e l\'attenuazione; la riga deve essere verde o gialla.' },
    { en: 'Set the radio to the lowest power, write the setting (e.g. "10 %", "drive 2"), transmit an unmodulated carrier and press Add step.',
      it: 'Porta la radio alla potenza più bassa, scrivi l\'impostazione (es. "10 %", "drive 2"), trasmetti una portante senza modulazione e premi Aggiungi passo.' },
    { en: 'Stop, raise the power one step, transmit and add the next step. Repeat up to the highest power.', it: 'Smetti, alza la potenza di un passo, trasmetti e aggiungi il passo successivo. Ripeti fino alla potenza più alta.' },
  ],
  reading: [
    { en: 'In a linear stage every step adds the same dB as the drive. When the curve flattens, the stage is compressing: that is where splatter and harmonics grow.',
      it: 'In uno stadio lineare ogni passo aggiunge gli stessi dB del pilotaggio. Quando la curva si appiattisce lo stadio comprime: è lì che crescono splatter e armoniche.' },
    { en: 'Harmonics usually get worse near full power: the table shows from which step.', it: 'Le armoniche di solito peggiorano vicino alla piena potenza: la tabella mostra da quale passo.' },
  ],
  limits: [...TXG.limits, { en: 'Each step takes a few seconds per harmonic: keep transmitting until the row appears.', it: 'Ogni passo richiede qualche secondo per armonica: continua a trasmettere finché compare la riga.' }],
  t: {
    set: { en: 'Setting on the radio', it: 'Impostazione sulla radio' }, add: { en: 'Add step', it: 'Aggiungi passo' },
    clear: { en: 'Start over', it: 'Ricomincia' }, step: { en: 'Step', it: 'Passo' }, gain: { en: 'Δ from previous', it: 'Δ dal precedente' },
    h2: { en: '2nd harm.', it: '2ª arm.' }, h3: { en: '3rd harm.', it: '3ª arm.' }, title: { en: 'Power ramp', it: 'Rampa di potenza' },
    hint: { en: 'Steps measured so far:', it: 'Passi misurati finora:' },
  },
  render(body) {
    const x = this.t;
    body.innerHTML = `<div class="card"><div class="row">
      <label class="grow"><span>${L(x.set)}</span><input type="text" id="rp-set" value="${esc(RP.set)}"></label>
      <button class="b primary" id="rp-add">${L(x.add)}</button><button class="b" id="rp-clear">${L(x.clear)}</button><span class="grow"></span>
      <button class="b" id="rp-csv">${L(T.saveCsv)}</button></div>
      <div id="rp-msg"></div><div id="rp-out"></div><canvas class="chart small" id="rp-chart"></canvas></div>`;
    txFields(body.querySelector('.row'));
    $('rp-set').oninput = () => RP.set = $('rp-set').value;
    $('rp-add').onclick = () => this.step();
    $('rp-clear').onclick = () => { RP.rows = []; RP.f = 0; this.show(); };
    $('rp-csv').onclick = () => { if (RP.rows.length) download(`tinysa-power-ramp-${stamp()}.csv`, new Blob([this.csv()], { type: 'text/csv' })); };
    logBox(body, this.id, () => RP.rows.length && { title: `${L(x.title)} ${fmtMHz(RP.f, 4)} MHz`, summary: this.stats(), csv: this.csv() });
    this.show();
  },
  async step() {
    const msg = $('rp-msg'), btn = $('rp-add');
    if (txBlocked(msg)) return;
    btn.disabled = true;
    const say = s => msg.innerHTML = `<p class="hint">${s}</p>`;
    try {
      let c;
      if (RP.f) {            // same carrier as before: only refine around it
        await dev.cmd('rbw auto');
        say(L({ en: 'Measuring the carrier...', it: 'Misura della portante...' }));
        const z = await scan(RP.f - 2e6, RP.f + 2e6, 290);
        if (z.l[peak(z)] < -70) { say(L(txt.none)); return; }
        c = await refineCarrier(z.f[peak(z)]);
      } else {
        c = await findCarrier(say);
        if (!c) { say(L(txt.none)); return; }
      }
      RP.f = c.f;
      const h = [];
      for (const n of [2, 3]) {
        const f = c.f * n;
        if (f > 960e6) { h.push(null); continue; }
        say(`${n}...`);
        const z = await scan(f - 1e5, f + 1e5, 290);
        h.push(z.l[peak(z)] - c.level);
      }
      RP.rows.push({ set: $('rp-set').value || `${RP.rows.length + 1}`, level: c.level, att: TXS.att, h2: h[0], h3: h[1] });
      msg.innerHTML = '';
      this.show();
    } catch (e) { say(`<span class="bad">${esc(e.message)}</span>`); }
    finally { await restore(); btn.disabled = false; }
  },
  stats() {
    const x = this.t;
    return RP.rows.map(r => [`${L(x.step)} ${r.set}`, `${(r.level + r.att).toFixed(1)} dBm (${fmtW(dbmToW(r.level + r.att))}), H2 ${r.h2 == null ? '—' : r.h2.toFixed(1)} dBc, H3 ${r.h3 == null ? '—' : r.h3.toFixed(1)} dBc`]);
  },
  show() {
    if (!$('rp-out')) return;
    const x = this.t, col = v => v == null ? '' : v <= TXS.limit ? 'good' : 'bad';
    $('rp-out').innerHTML = RP.rows.length ? `<table><tr><th>${L(x.step)}</th><th>${L(txt.power)}</th><th>${L(x.gain)}</th><th>${L(x.h2)}</th><th>${L(x.h3)}</th></tr>${RP.rows.map((r, i) => {
      const P = r.level + r.att, prev = i ? RP.rows[i - 1].level + RP.rows[i - 1].att : null;
      return `<tr><td>${esc(r.set)}</td><td class="num">${P.toFixed(1)} dBm · ${fmtW(dbmToW(P))}</td><td class="num">${prev == null ? '' : (P - prev >= 0 ? '+' : '') + (P - prev).toFixed(1) + ' dB'}</td>` +
             `<td class="num ${col(r.h2)}">${r.h2 == null ? '—' : r.h2.toFixed(1) + ' dBc'}</td><td class="num ${col(r.h3)}">${r.h3 == null ? '—' : r.h3.toFixed(1) + ' dBc'}</td></tr>`;
    }).join('')}</table>` : `<p class="hint">${L(txt.empty)}</p>`;
    if (RP.rows.length) drawChart($('rp-chart'), {
      series: [{ x: RP.rows.map((r, i) => i + 1), y: RP.rows.map(r => r.level + r.att), color: '#f2c744', dots: true }],
      xmin: 0.5, xmax: RP.rows.length + 0.5, xticks: RP.rows.map((r, i) => i + 1), xfmt: v => RP.rows[Math.round(v) - 1]?.set ?? '',
      xlabel: L(x.step), ylabel: 'dBm' });
  },
  csv() { return 'setting,power_dbm,power_w,h2_dbc,h3_dbc\n' + RP.rows.map(r => `"${r.set.replace(/"/g, '""')}",${(r.level + r.att).toFixed(2)},${dbmToW(r.level + r.att).toPrecision(3)},${r.h2 ?? ''},${r.h3 ?? ''}`).join('\n') + '\n'; },
});
