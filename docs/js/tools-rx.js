// Receiving and the environment: band monitor with waterfall, local noise
// survey, field strength and fox hunting.
'use strict';

const RXG = {
  safety: [
    { en: 'Up to +10 dBm at the input. Never transmit with a radio connected to the same antenna or close to the tinySA antenna.',
      it: 'Al massimo +10 dBm all\'ingresso. Non trasmettere mai con una radio collegata alla stessa antenna o vicino all\'antenna del tinySA.' },
    { en: 'Near broadcast or mobile phone sites, strong signals can overload the tinySA: add a 10-20 dB attenuator if levels look strange.',
      it: 'Vicino a siti di radiodiffusione o telefonia, segnali forti possono sovraccaricare il tinySA: aggiungi un attenuatore da 10-20 dB se i livelli sembrano strani.' },
  ],
  sens: { en: 'The tinySA basic has no preamplifier: its own noise is about -110 dBm with a 3 kHz filter. Signals and noise weaker than that are not seen; a low-noise preamplifier helps, especially on VHF and UHF.',
          it: 'Il tinySA basic non ha preamplificatore: il suo rumore è circa -110 dBm con filtro da 3 kHz. Segnali e rumori più deboli non si vedono; un preamplificatore a basso rumore aiuta, soprattutto in VHF e UHF.' },
};
const median = a => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
const bandSelect = (id, sel, from = 0) => `<select id="${id}">${BANDS.map((b, i) => i < from ? '' : `<option value="${i}" ${i === sel ? 'selected' : ''}>${b[0]}</option>`).join('')}</select>`;

// ================================================================ band monitor with waterfall
const WF = { running: false, band: 7, thr: 10, rbw: 'auto', rows: 150, sweeps: 0, sig: new Map(), last: null, img: null, t0: 0 };
tool({
  id: 'rx-waterfall', cat: 'rx',
  title: { en: 'Band monitor (waterfall)', it: 'Monitor di banda (waterfall)' },
  summary: { en: 'A band watched over time: spectrum, a colour waterfall, and a table of every signal that appeared, how strong and how often.',
             it: 'Una banda osservata nel tempo: spettro, una cascata colorata e una tabella di tutti i segnali comparsi, quanto forti e quanto spesso.' },
  needs: [{ en: 'An antenna for the band, connected to the LOW input (HIGH above 350 MHz).', it: 'Un\'antenna per la banda, collegata all\'ingresso LOW (HIGH sopra 350 MHz).' }],
  diagram: [{ t: { en: 'Antenna', it: 'Antenna' }, k: 'src' }, { t: { en: 'tinySA LOW input', it: 'tinySA ingresso LOW' }, k: 'sa', n: { en: 'HIGH above 350 MHz', it: 'HIGH sopra 350 MHz' } }],
  safety: RXG.safety,
  steps: [
    { en: 'Choose the band. For a narrow band set the RBW to 3 kHz to separate close signals.', it: 'Scegli la banda. Su una banda stretta imposta la RBW a 3 kHz per separare i segnali vicini.' },
    { en: 'Press Start and leave it running: the waterfall scrolls down, newest sweep on top.', it: 'Premi Avvia e lascialo andare: la cascata scorre verso il basso, lo sweep più recente in alto.' },
    { en: 'Raise the threshold if the table fills with noise, lower it to catch weak signals.', it: 'Alza la soglia se la tabella si riempie di rumore, abbassala per catturare segnali deboli.' },
  ],
  reading: [
    { en: 'Colours go from the noise floor (dark blue) to 50 dB above it (white).', it: 'I colori vanno dal rumore di fondo (blu scuro) a 50 dB sopra (bianco).' },
    { en: 'Presence is the share of sweeps in which the signal was above the threshold: 100 % is a carrier always on, a few % is a short transmission.',
      it: 'La presenza è la quota di sweep in cui il segnale era sopra la soglia: 100 % è una portante sempre accesa, pochi % una trasmissione breve.' },
    { en: 'A signal always on at the same frequency at every hour is often a local interference (a power supply, a screen), not a station.',
      it: 'Un segnale sempre acceso alla stessa frequenza a ogni ora è spesso un disturbo locale (un alimentatore, uno schermo), non una stazione.' },
  ],
  limits: [RXG.sens,
    { en: 'One sweep takes a few seconds: short transmissions (FT8 is 15 s, a CW call a few seconds) can be missed or seen in one row only.', it: 'Uno sweep richiede qualche secondo: trasmissioni brevi (FT8 dura 15 s, una chiamata CW pochi secondi) possono sfuggire o comparire in una sola riga.' },
    { en: 'Below 1 MHz nothing is listed: the local oscillator of the tinySA shows there as a strong false signal.', it: 'Sotto 1 MHz non si elenca niente: lì l\'oscillatore locale del tinySA appare come un falso segnale forte.' },
    { en: 'The frequency of a signal is the frequency of the sweep point: on a 350 kHz band about 1.2 kHz apart.', it: 'La frequenza di un segnale è quella del punto dello sweep: su una banda di 350 kHz circa 1,2 kHz di distanza.' }],
  t: {
    band: { en: 'Band', it: 'Banda' }, thr: { en: 'Threshold above noise (dB)', it: 'Soglia sopra il rumore (dB)' }, rbw: { en: 'RBW (kHz)', it: 'RBW (kHz)' },
    clear: { en: 'Clear', it: 'Azzera' }, floor: { en: 'Noise floor', it: 'Rumore di fondo' }, sweeps: { en: 'Sweeps', it: 'Sweep' },
    sigs: { en: 'Signals', it: 'Segnali' }, max: { en: 'Max level', it: 'Livello max' }, pres: { en: 'Presence', it: 'Presenza' },
    last: { en: 'Last seen', it: 'Ultimo' }, none: { en: 'No signal above the threshold yet.', it: 'Ancora nessun segnale sopra la soglia.' },
    title: { en: 'Band monitor', it: 'Monitor di banda' },
  },
  render(body) {
    const x = this.t;
    body.innerHTML = `<div class="card"><div class="row">
      <label><span>${L(x.band)}</span>${bandSelect('wf-band', WF.band)}</label>
      <label><span>${L(x.rbw)}</span><select id="wf-rbw">${['auto', 3, 10, 30, 100].map(v => `<option>${v}</option>`).join('')}</select></label>
      <label><span>${L(x.thr)}</span><input type="number" id="wf-thr" value="${WF.thr}" min="3" max="40"></label>
      <button class="b primary" id="wf-run">${L(WF.running ? { en: 'Stop', it: 'Ferma' } : { en: 'Start', it: 'Avvia' })}</button>
      <button class="b" id="wf-clear">${L(x.clear)}</button><span class="grow"></span>
      <button class="b" id="wf-csv">${L(T.saveCsv)}</button><button class="b" id="wf-png">${L(T.savePng)}</button></div>
      <div class="hint" id="wf-stat"></div>
      <canvas class="chart small" id="wf-spec"></canvas><canvas id="wf-fall" class="waterfall"></canvas>
      <div id="wf-table"></div></div>`;
    $('wf-rbw').value = WF.rbw;
    $('wf-band').onchange = () => { WF.band = +$('wf-band').value; this.clear(); };
    $('wf-rbw').onchange = () => { WF.rbw = $('wf-rbw').value; this.clear(); };
    $('wf-thr').oninput = () => { WF.thr = +$('wf-thr').value; };
    $('wf-run').onclick = () => WF.running ? (WF.running = false) : this.run();
    $('wf-clear').onclick = () => this.clear();
    $('wf-csv').onclick = () => { if (WF.sig.size) download(`tinysa-band-monitor-${stamp()}.csv`, new Blob([this.csv()], { type: 'text/csv' })); };
    $('wf-png').onclick = () => $('wf-fall').toBlob(b => download(`tinysa-waterfall-${stamp()}.png`, b));
    logBox(body, this.id, () => WF.sig.size && { title: `${L(x.title)} ${BANDS[WF.band][0]}`, summary: this.logSummary(), csv: this.csv() });
    this.draw(true);
  },
  leave() { WF.running = false; },
  clear() { WF.sig = new Map(); WF.sweeps = 0; WF.last = null; WF.img = null; WF.t0 = Date.now(); this.draw(true); },
  async run() {
    WF.running = true; $('wf-run').textContent = L({ en: 'Stop', it: 'Ferma' });
    if (!WF.sweeps) WF.t0 = Date.now();
    try {
      await dev.cmd(`rbw ${WF.rbw}`);
      const b = BANDS[WF.band];
      while (WF.running) {
        const d = await scan(b[1] * 1e6, b[2] * 1e6, 290);
        this.add(d);
        this.draw();
      }
    } catch (e) { App.status(e.message); }
    finally { WF.running = false; await restore(); if ($('wf-run')) $('wf-run').textContent = L({ en: 'Start', it: 'Avvia' }); }
  },
  add(d) {
    const fl = median(d.l), thr = fl + WF.thr, now = Date.now();
    WF.sweeps++; WF.last = { ...d, floor: fl };
    // local maxima above the threshold; a signal is keyed by its sweep point
    for (let i = 0; i < d.l.length; i++) {
      const v = d.l[i];
      if (d.f[i] < 1e6) continue;               // the local oscillator of the tinySA shows at 0 Hz
      if (v < thr || (i > 0 && d.l[i - 1] > v) || (i < d.l.length - 1 && d.l[i + 1] >= v)) continue;
      // join with a signal one point away (the peak moves a little)
      const k = [i, i - 1, i + 1].find(j => WF.sig.has(j)) ?? i;
      const s = WF.sig.get(k) || { f: d.f[i], max: -200, n: 0, last: 0 };
      if (v > s.max) { s.max = v; s.f = d.f[i]; }
      s.n++; s.last = now; WF.sig.set(k, s);
    }
    // one waterfall row, newest on top
    const W = d.l.length, H = WF.rows;
    if (!WF.img || WF.img.width !== W) WF.img = new ImageData(W, H);
    const px = WF.img.data;
    px.copyWithin(W * 4, 0, W * 4 * (H - 1));
    for (let i = 0; i < W; i++) {
      const [r, g, bl] = heat((d.l[i] - fl) / 50);
      px.set([r, g, bl, 255], i * 4);
    }
  },
  draw(clearAll) {
    const x = this.t, fall = $('wf-fall'); if (!fall) return;
    if (clearAll) { const g = fall.getContext('2d'); g.fillStyle = '#0b0e11'; g.fillRect(0, 0, fall.width, fall.height); }
    const d = WF.last, b = BANDS[WF.band];
    if (WF.img) {
      fall.width = WF.img.width; fall.height = WF.img.height;
      fall.getContext('2d').putImageData(WF.img, 0, 0);
    }
    if (d) drawChart($('wf-spec'), { series: [{ x: d.f.map(f => f / 1e6), y: d.l, color: '#f2c744' }],
      hlines: [{ y: d.floor + WF.thr, color: '#45c48a', label: L({ en: 'threshold', it: 'soglia' }) }],
      ymin: d.floor - 10, ymax: Math.max(d.floor + 60, Math.max(...d.l) + 5), xlabel: 'MHz', ylabel: 'dBm' });
    $('wf-stat').textContent = d ? `${L(x.floor)}: ${d.floor.toFixed(1)} dBm · ${L(x.sweeps)}: ${WF.sweeps} · ${((Date.now() - WF.t0) / 60000).toFixed(1)} min · ${b[1]}-${b[2]} MHz` : '';
    const list = this.list();
    $('wf-table').innerHTML = !WF.sweeps ? '' : list.length ? `<h3>${L(x.sigs)}: ${list.length}</h3><table><tr><th>MHz</th><th>${L(x.max)}</th><th>${L(x.pres)}</th><th>${L(x.last)}</th></tr>${list.slice(0, 40).map(s =>
      `<tr><td class="num">${fmtMHz(s.f, 4)}</td><td class="num">${s.max.toFixed(1)} dBm</td><td class="num">${(s.n / WF.sweeps * 100).toFixed(0)} %</td><td>${new Date(s.last).toLocaleTimeString()}</td></tr>`).join('')}</table>`
      : `<p class="hint">${L(x.none)}</p>`;
  },
  list() { return [...WF.sig.values()].sort((a, b) => a.f - b.f); },
  logSummary() {
    const x = this.t, l = this.list();
    return [[L(x.band), BANDS[WF.band][0]], [L(x.sweeps), `${WF.sweeps}`], [L(x.floor), WF.last ? `${WF.last.floor.toFixed(1)} dBm` : ''],
            [L(x.sigs), `${l.length}`], ...l.slice(0, 15).map(s => [`${fmtMHz(s.f, 4)} MHz`, `${s.max.toFixed(1)} dBm, ${(s.n / WF.sweeps * 100).toFixed(0)} %`])];
  },
  csv() { return 'frequency_hz,max_level_dbm,presence_pct,last_seen\n' + this.list().map(s => `${s.f},${s.max.toFixed(2)},${(s.n / WF.sweeps * 100).toFixed(1)},${new Date(s.last).toISOString()}`).join('\n') + '\n'; },
});
// colour for 0..1: dark blue, blue, cyan, yellow, red, white
function heat(v) {
  const stops = [[11, 14, 40], [20, 60, 180], [30, 190, 210], [240, 210, 60], [230, 60, 40], [255, 255, 255]];
  v = Math.max(0, Math.min(1, v)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(v)), t = v - i;
  return stops[i].map((c, k) => Math.round(c + (stops[i + 1][k] - c) * t));
}

// ================================================================ local noise survey
const NS = { sel: [3, 5, 7, 9, 11, 12, 14], res: { load: {}, ref: {}, now: {} }, busy: false };
const NS_STEPS = [
  ['load', { en: '1. 50 Ω load', it: '1. Carico 50 Ω' }],
  ['ref', { en: '2. Antenna, everything off', it: '2. Antenna, tutto spento' }],
  ['now', { en: '3. Antenna, suspect on', it: '3. Antenna, sospetto acceso' }],
];
tool({
  id: 'rx-noise', cat: 'rx',
  title: { en: 'Local noise (QRM) survey', it: 'Rumore locale (QRM)' },
  summary: { en: 'The noise floor band by band, compared in three steps: the tinySA alone, your antenna with everything off, your antenna with a suspect device on. It shows which device raises the noise and on which bands.',
             it: 'Il rumore di fondo banda per banda, confrontato in tre passi: il tinySA da solo, la tua antenna con tutto spento, la tua antenna con un dispositivo sospetto acceso. Mostra quale apparecchio alza il rumore e su quali bande.' },
  needs: [
    { en: 'A 50 Ω load (the LOAD of a calibration kit or a dummy load).', it: 'Un carico da 50 Ω (il LOAD di un kit di calibrazione o un carico fittizio).' },
    { en: 'Your receiving antenna, on the LOW input.', it: 'La tua antenna di ricezione, sull\'ingresso LOW.' },
    { en: 'A way to switch the suspect off and on: a power supply, a charger, an LED lamp, a router, a solar inverter...', it: 'Un modo per spegnere e accendere il sospetto: un alimentatore, un caricatore, una lampada LED, un router, un inverter fotovoltaico...' },
  ],
  diagram: [{ t: { en: 'Antenna (or 50 Ω load)', it: 'Antenna (o carico 50 Ω)' }, k: 'src' }, { t: { en: 'tinySA LOW input', it: 'tinySA ingresso LOW' }, k: 'sa' }],
  safety: RXG.safety,
  steps: [
    { en: 'Choose the bands. Put the 50 Ω load on the input and press step 1: this is the noise of the tinySA itself.', it: 'Scegli le bande. Metti il carico da 50 Ω sull\'ingresso e premi il passo 1: è il rumore del tinySA stesso.' },
    { en: 'Connect the antenna, switch off everything you can (run the computer on battery), press step 2.', it: 'Collega l\'antenna, spegni tutto quello che puoi (computer a batteria), premi il passo 2.' },
    { en: 'Switch the suspect on and press step 3. Repeat step 3 for each suspect, one at a time.', it: 'Accendi il sospetto e premi il passo 3. Ripeti il passo 3 per ogni sospetto, uno alla volta.' },
  ],
  reading: [
    { en: 'Antenna minus load: how far the antenna noise is above the tinySA noise. Below about 3 dB the tinySA is too deaf to tell: a preamplifier is needed.',
      it: 'Antenna meno carico: quanto il rumore dell\'antenna è sopra quello del tinySA. Sotto circa 3 dB il tinySA è troppo sordo per dirlo: serve un preamplificatore.' },
    { en: 'Suspect minus antenna off: what the suspect adds. A few dB is already one or two S units lost for weak stations.',
      it: 'Sospetto meno antenna spenta: quello che aggiunge il sospetto. Pochi dB sono già una o due unità S perse per le stazioni deboli.' },
    { en: 'Noise is the median of the band, so single stations do not count. Max shows the strongest single signal.', it: 'Il rumore è la mediana della banda, quindi le singole stazioni non contano. Il max mostra il segnale singolo più forte.' },
  ],
  limits: [RXG.sens,
    { en: 'Noise changes with time of day and season, and many devices are noisy only at some moments: repeat the measurement.', it: 'Il rumore cambia con l\'ora e la stagione, e molti apparecchi disturbano solo in certi momenti: ripeti la misura.' }],
  t: {
    bands: { en: 'Bands', it: 'Bande' }, band: { en: 'Band', it: 'Banda' }, noise: { en: 'noise', it: 'rumore' },
    margin: { en: 'Antenna − load', it: 'Antenna − carico' }, added: { en: 'Added by suspect', it: 'Aggiunto dal sospetto' },
    title: { en: 'Local noise', it: 'Rumore locale' }, measuring: { en: 'Measuring', it: 'Misura' },
    deaf: { en: 'tinySA too deaf here', it: 'tinySA troppo sordo qui' },
  },
  render(body) {
    const x = this.t;
    body.innerHTML = `<div class="card"><div class="row"><span class="hint">${L(x.bands)}:</span>
      ${BANDS.map((b, i) => i < 2 ? '' : `<label class="inline"><input type="checkbox" class="ns-b" value="${i}" ${NS.sel.includes(i) ? 'checked' : ''}><span>${b[0]}</span></label>`).join('')}</div>
      <div class="row">${NS_STEPS.map(([k, l]) => `<button class="b ${k === 'load' ? '' : 'primary'}" data-k="${k}">${L(l)}</button>`).join('')}<span class="grow"></span>
      <button class="b" id="ns-csv">${L(T.saveCsv)}</button></div><div id="ns-msg" class="hint"></div><div id="ns-out"></div></div>`;
    body.querySelectorAll('.ns-b').forEach(c => c.onchange = () => NS.sel = [...body.querySelectorAll('.ns-b:checked')].map(e => +e.value));
    body.querySelectorAll('button[data-k]').forEach(b => b.onclick = () => this.measure(b.dataset.k));
    $('ns-csv').onclick = () => download(`tinysa-noise-${stamp()}.csv`, new Blob([this.csv()], { type: 'text/csv' }));
    logBox(body, this.id, () => Object.keys(NS.res.ref).length && { title: L(x.title), summary: this.logSummary(), csv: this.csv() });
    this.show();
  },
  async measure(k) {
    if (NS.busy) return;
    NS.busy = true;
    const x = this.t, btns = document.querySelectorAll('button[data-k]');
    btns.forEach(b => b.disabled = true);
    try {
      await dev.cmd('rbw 3');
      NS.res[k] = {};
      for (const i of NS.sel) {
        const b = BANDS[i];
        $('ns-msg').textContent = `${L(x.measuring)} ${b[0]}...`;
        // wide bands: the first 300 kHz are enough for the noise
        const hi = Math.min(b[2], b[1] + 0.3);
        // two sweeps, the quieter kept: a glitch (often the first sweep after
        // a change) can only raise the noise
        let best = null;
        for (let n = 0; n < 2; n++) {
          const d = await scan(b[1] * 1e6, hi * 1e6, 101), r = { med: median(d.l), max: Math.max(...d.l) };
          if (!best || r.med < best.med) best = r;
        }
        NS.res[k][i] = best;
        this.show();
      }
      $('ns-msg').textContent = '';
    } catch (e) { $('ns-msg').innerHTML = `<span class="bad">${esc(e.message)}</span>`; }
    finally { NS.busy = false; btns.forEach(b => b.disabled = false); await restore(); }
  },
  show() {
    const x = this.t, out = $('ns-out'); if (!out) return;
    const R = NS.res, bands = NS.sel.filter(i => R.load[i] || R.ref[i] || R.now[i]);
    if (!bands.length) { out.innerHTML = ''; return; }
    const v = (r, k = 'med') => r ? r[k].toFixed(1) : '—';
    out.innerHTML = `<table><tr><th>${L(x.band)}</th>${NS_STEPS.map(([, l]) => `<th>${L(l)}<br><span class="hint">${L(x.noise)} / max dBm</span></th>`).join('')}
      <th>${L(x.margin)}</th><th>${L(x.added)}</th></tr>${bands.map(i => {
      const lo = R.load[i], re = R.ref[i], no = R.now[i];
      const m = lo && re ? re.med - lo.med : null, a = re && no ? no.med - re.med : null;
      return `<tr><td>${BANDS[i][0]}</td>${[lo, re, no].map(r => `<td class="num">${v(r)} / ${v(r, 'max')}</td>`).join('')}
        <td class="num ${m == null ? '' : m < 3 ? 'warn' : 'good'}">${m == null ? '' : m.toFixed(1) + ' dB' + (m < 3 ? ' · ' + L(x.deaf) : '')}</td>
        <td class="num ${a == null ? '' : a > 3 ? 'bad' : 'good'}">${a == null ? '' : (a >= 0 ? '+' : '') + a.toFixed(1) + ' dB'}</td></tr>`;
    }).join('')}</table>`;
  },
  logSummary() {
    const R = NS.res;
    return NS.sel.filter(i => R.ref[i]).map(i => [BANDS[i][0], [R.load[i] && `load ${R.load[i].med.toFixed(1)}`, `off ${R.ref[i].med.toFixed(1)}`,
      R.now[i] && `on ${R.now[i].med.toFixed(1)} (${(R.now[i].med - R.ref[i].med >= 0 ? '+' : '')}${(R.now[i].med - R.ref[i].med).toFixed(1)} dB)`].filter(Boolean).join(', ') + ' dBm']);
  },
  csv() {
    const R = NS.res;
    return 'band,load_median_dbm,antenna_off_median_dbm,suspect_on_median_dbm,load_max_dbm,antenna_off_max_dbm,suspect_on_max_dbm\n' +
      NS.sel.map(i => [BANDS[i][0], ...['med', 'max'].flatMap(k => [R.load[i], R.ref[i], R.now[i]].map(r => r ? r[k].toFixed(2) : ''))].join(',')).join('\n') + '\n';
  },
});

// ================================================================ field strength and fox hunting
const FS = { running: false, f: 145.5, span: 50, att: 0, af: '', peak: -200, hist: [], audio: false, ctx: null, osc: null, gain: null };
tool({
  id: 'rx-field', cat: 'rx',
  title: { en: 'Field strength and fox hunting', it: 'Misuratore di campo e caccia alla volpe' },
  summary: { en: 'One frequency read continuously: level in large figures, a bar, the peak and a tone that rises with the signal. For a fox hunt with a directional antenna, or to compare antennas and positions.',
             it: 'Una frequenza letta in continuo: livello in grande, una barra, il picco e un tono che sale con il segnale. Per la caccia alla volpe con un\'antenna direttiva, o per confrontare antenne e posizioni.' },
  needs: [
    { en: 'An antenna for the frequency; for a fox hunt a directional one (a small Yagi or a loop).', it: 'Un\'antenna per la frequenza; per la caccia alla volpe una direttiva (una piccola Yagi o un loop).' },
    { en: 'Step attenuators (10, 20, 30 dB) for when you get close to the transmitter.', it: 'Attenuatori a scatti (10, 20, 30 dB) per quando ti avvicini al trasmettitore.' },
    { en: 'A laptop: the page and the tinySA move with you.', it: 'Un portatile: la pagina e il tinySA si muovono con te.' },
  ],
  diagram: [{ t: { en: 'Directional antenna', it: 'Antenna direttiva' }, k: 'src' }, { t: { en: 'Attenuator (when close)', it: 'Attenuatore (da vicino)' }, k: 'att' },
            { t: { en: 'tinySA LOW input', it: 'tinySA ingresso LOW' }, k: 'sa', n: { en: 'HIGH above 350 MHz', it: 'HIGH sopra 350 MHz' } }],
  safety: [...RXG.safety, { en: 'Close to a transmitter the level grows fast: add attenuation before it passes 0 dBm at the input.', it: 'Vicino a un trasmettitore il livello cresce in fretta: aggiungi attenuazione prima che superi 0 dBm all\'ingresso.' }],
  steps: [
    { en: 'Write the frequency and the attenuation you use; press Start.', it: 'Scrivi la frequenza e l\'attenuazione che usi; premi Avvia.' },
    { en: 'Turn on the tone if you want to listen while you look around.', it: 'Accendi il tono se vuoi ascoltare mentre ti guardi intorno.' },
    { en: 'Rotate the antenna slowly: the strongest direction points to the transmitter. With a loop, the sharpest minimum is more precise than the maximum.',
      it: 'Ruota l\'antenna lentamente: la direzione più forte punta al trasmettitore. Con un loop, il minimo netto è più preciso del massimo.' },
    { en: 'When the bar turns yellow, add attenuation and write the new value.', it: 'Quando la barra diventa gialla, aggiungi attenuazione e scrivi il nuovo valore.' },
  ],
  reading: [
    { en: 'The level includes the attenuator you wrote, so it keeps meaning the same signal when you add attenuation.', it: 'Il livello include l\'attenuatore che hai scritto, quindi indica lo stesso segnale anche quando aggiungi attenuazione.' },
    { en: 'With the antenna factor of your antenna (dB/m, from its datasheet) the page also shows the field strength in dBµV/m.', it: 'Con il fattore d\'antenna della tua antenna (dB/m, dal datasheet) la pagina mostra anche il campo in dBµV/m.' },
    { en: 'The level is the strongest point within the span around the frequency: a transmitter slightly off frequency is still caught.', it: 'Il livello è il punto più forte nell\'intervallo attorno alla frequenza: un trasmettitore un po\' fuori frequenza viene comunque preso.' },
  ],
  limits: [RXG.sens,
    { en: 'Reflections from buildings and hills can point the antenna in the wrong direction: take bearings from several places.', it: 'Le riflessioni su edifici e colline possono far puntare l\'antenna nella direzione sbagliata: prendi rilevamenti da più punti.' },
    { en: 'Without the antenna factor the reading is relative: good for comparing, not for a field strength value.', it: 'Senza fattore d\'antenna la lettura è relativa: buona per confrontare, non come valore di campo.' }],
  t: {
    freq: { en: 'Frequency (MHz)', it: 'Frequenza (MHz)' }, span: { en: 'Span (kHz)', it: 'Intervallo (kHz)' }, att: { en: 'Attenuation (dB)', it: 'Attenuazione (dB)' },
    af: { en: 'Antenna factor (dB/m, optional)', it: 'Fattore d\'antenna (dB/m, facoltativo)' }, tone: { en: 'Tone', it: 'Tono' },
    peak: { en: 'Peak', it: 'Picco' }, reset: { en: 'Reset peak', it: 'Azzera picco' }, field: { en: 'Field', it: 'Campo' },
    input: { en: 'At the input', it: 'All\'ingresso' }, title: { en: 'Field strength', it: 'Misura di campo' },
  },
  render(body) {
    const x = this.t;
    body.innerHTML = `<div class="card"><div class="row">
      <label><span>${L(x.freq)}</span><input type="number" id="fs-f" value="${FS.f}" step="any"></label>
      <label><span>${L(x.span)}</span><select id="fs-span">${[10, 25, 50, 100, 250].map(v => `<option>${v}</option>`).join('')}</select></label>
      <label><span>${L(x.att)}</span><input type="number" id="fs-att" value="${FS.att}" step="1"></label>
      <label><span>${L(x.af)}</span><input type="number" id="fs-af" value="${FS.af}" step="any"></label>
      <button class="b primary" id="fs-run">${L(FS.running ? { en: 'Stop', it: 'Ferma' } : { en: 'Start', it: 'Avvia' })}</button>
      <label class="inline"><input type="checkbox" id="fs-tone" ${FS.audio ? 'checked' : ''}><span>${L(x.tone)}</span></label>
      <button class="b" id="fs-reset">${L(x.reset)}</button></div>
      <div class="row" style="gap:36px;align-items:flex-start"><div><div class="hint">dBm</div><div class="huge" id="fs-lvl">—</div></div>
        <div><div class="hint">${L(x.peak)}</div><div class="big" id="fs-pk">—</div></div>
        <div><div class="hint">${L(x.input)}</div><div class="big" id="fs-in">—</div></div>
        <div><div class="hint">${L(x.field)}</div><div class="big" id="fs-e">—</div></div></div>
      <div class="meter"><div id="fs-bar"></div><div id="fs-pkbar"></div></div>
      <canvas class="chart small" id="fs-hist"></canvas></div>`;
    $('fs-span').value = FS.span;
    const keep = () => { FS.f = +$('fs-f').value; FS.span = +$('fs-span').value; FS.att = +$('fs-att').value; FS.af = $('fs-af').value; };
    ['fs-f', 'fs-span', 'fs-att', 'fs-af'].forEach(id => $(id).onchange = keep);
    $('fs-run').onclick = () => FS.running ? (FS.running = false) : this.run();
    $('fs-reset').onclick = () => { FS.peak = -200; FS.hist = []; };
    $('fs-tone').onchange = () => this.tone($('fs-tone').checked);
    logBox(body, this.id, () => FS.hist.length && { title: `${L(x.title)} ${FS.f} MHz`, summary: [[L(x.freq), `${FS.f}`], [L(x.att), `${FS.att} dB`],
      ['dBm', FS.hist[FS.hist.length - 1].l.toFixed(1)], [L(x.peak), `${FS.peak.toFixed(1)} dBm`]] });
  },
  leave() { FS.running = false; this.tone(false); },
  tone(on) {
    FS.audio = on;
    if (on && !FS.ctx) {
      FS.ctx = new (window.AudioContext || window.webkitAudioContext)();
      FS.osc = FS.ctx.createOscillator(); FS.gain = FS.ctx.createGain();
      FS.osc.type = 'sine'; FS.gain.gain.value = 0;
      FS.osc.connect(FS.gain).connect(FS.ctx.destination); FS.osc.start();
    }
    if (FS.gain) FS.gain.gain.setTargetAtTime(on && FS.running ? 0.15 : 0, FS.ctx.currentTime, 0.05);
  },
  async run() {
    FS.running = true; $('fs-run').textContent = L({ en: 'Stop', it: 'Ferma' });
    this.tone(FS.audio);
    try {
      await dev.cmd('rbw auto');
      while (FS.running) {
        const f = FS.f * 1e6, s = FS.span * 1e3 / 2;
        const d = await scan(f - s, f + s, 51);
        const inp = Math.max(...d.l), l = inp + FS.att;
        FS.peak = Math.max(FS.peak, l);
        FS.hist.push({ t: Date.now(), l }); if (FS.hist.length > 300) FS.hist.shift();
        this.show(l, inp);
      }
    } catch (e) { App.status(e.message); }
    finally { FS.running = false; this.tone(FS.audio); await restore(); if ($('fs-run')) $('fs-run').textContent = L({ en: 'Start', it: 'Avvia' }); }
  },
  show(l, inp) {
    if (!$('fs-lvl')) return;
    $('fs-lvl').textContent = l.toFixed(1);
    $('fs-pk').textContent = `${FS.peak.toFixed(1)} dBm`;
    $('fs-in').innerHTML = `<span class="${inp > 0 ? 'bad' : inp > -10 ? 'warn' : ''}">${inp.toFixed(1)} dBm</span>`;
    // E (dBµV/m) = V (dBµV) + AF; V on 50 Ω = dBm + 107
    $('fs-e').textContent = FS.af !== '' && isFinite(+FS.af) ? `${(l + 107 + +FS.af).toFixed(1)} dBµV/m` : '—';
    const pos = v => Math.max(0, Math.min(100, (v + 120) / 120 * 100));     // -120..0 dBm at the input
    const bar = $('fs-bar');
    bar.style.width = pos(inp) + '%';
    bar.className = inp > 0 ? 'bad' : inp > -10 ? 'warn' : '';
    $('fs-pkbar').style.left = pos(FS.peak - FS.att) + '%';
    if (FS.osc) FS.osc.frequency.setTargetAtTime(200 + pos(inp) * 12, FS.ctx.currentTime, 0.05);
    const t0 = FS.hist[0].t;
    drawChart($('fs-hist'), { series: [{ x: FS.hist.map(h => (h.t - t0) / 1000), y: FS.hist.map(h => h.l), color: '#f2c744' }], xlabel: 's', ylabel: 'dBm' });
  },
});
