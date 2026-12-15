// Measurements with a noise source: the tinySA basic has no tracking
// generator, so a broadband noise source takes its place. A reference sweep
// is taken first (without the device, or with the bridge open), then the
// measurement; the result is the difference.
'use strict';

const NZG = {
  needs: { en: 'A broadband noise source (the common avalanche-diode boards, 1 MHz to some GHz) with its power supply.', it: 'Un generatore di rumore a larga banda (le comuni schede a diodo a valanga, da 1 MHz a qualche GHz) con il suo alimentatore.' },
  att: { en: 'A 6 or 10 dB attenuator at each side of the device: they keep the impedances near 50 Ω and make the reading more exact.', it: 'Un attenuatore da 6 o 10 dB a ogni lato del dispositivo: tengono le impedenze vicine a 50 Ω e rendono la lettura più esatta.' },
  safety: [
    { en: 'Check the total power of the noise source: up to +10 dBm at the tinySA input. Most boards give about -10 to 0 dBm in all; with an amplified board start with a 20 dB attenuator.',
      it: 'Controlla la potenza totale del generatore di rumore: al massimo +10 dBm all\'ingresso del tinySA. La maggior parte delle schede dà in tutto circa -10 / 0 dBm; con una scheda amplificata parti con un attenuatore da 20 dB.' },
    { en: 'Feed the noise board from a battery or a linear supply: a switching supply adds its own spikes.', it: 'Alimenta la scheda di rumore da una batteria o da un alimentatore lineare: uno switching aggiunge i suoi disturbi.' },
  ],
  floor: { en: 'Range where the reference is less than 20 dB above the noise of the tinySA: deep rejections there read too shallow (greyed).', it: 'Zona in cui il riferimento sta meno di 20 dB sopra il rumore del tinySA: lì reiezioni profonde risultano meno profonde (in grigio).' },
  split: { en: 'A sweep cannot cross 350 MHz: the LOW input stops there and the HIGH input starts at 240 MHz. Measure in two parts.', it: 'Uno sweep non può attraversare 350 MHz: lì finisce l\'ingresso LOW e l\'ingresso HIGH parte da 240 MHz. Misura in due parti.' },
  limits: [
    { en: 'Noise is random: more sweeps averaged give a smoother, more exact curve, but take longer.', it: 'Il rumore è casuale: più sweep mediati danno una curva più liscia ed esatta, ma richiedono più tempo.' },
    { en: 'The dynamic range is the reference level above the noise of the tinySA, often 30-50 dB: deeper notches cannot be measured.', it: 'La dinamica è il livello del riferimento sopra il rumore del tinySA, spesso 30-50 dB: notch più profondi non si misurano.' },
    { en: 'The resolution is the sweep step and the RBW: a narrow crystal filter needs a narrow span and a 3 kHz RBW.', it: 'La risoluzione è il passo dello sweep e la RBW: un filtro a quarzo stretto vuole un intervallo stretto e RBW 3 kHz.' },
  ],
};
// The engine: cfg = { id, kind: 'thru' | 'refl', start, stop, refLabel, measLabel, analyse(st) -> html, chartY(st) -> {y, label} }
function noiseTool(cfg) {
  const st = { start: cfg.start, stop: cfg.stop, rbw: 'auto', avg: 4, floor: null, ref: null, meas: null, busy: false, mark: '' };
  const x = {
    start: { en: 'Start (MHz)', it: 'Inizio (MHz)' }, stop: { en: 'Stop (MHz)', it: 'Fine (MHz)' }, rbw: { en: 'RBW (kHz)', it: 'RBW (kHz)' },
    avg: { en: 'Sweeps to average', it: 'Sweep da mediare' }, floor: { en: '0. Source off (optional)', it: '0. Sorgente spenta (facoltativo)' },
    mark: { en: 'Read at (MHz, optional)', it: 'Leggi a (MHz, facoltativo)' }, sweep: { en: 'Sweep', it: 'Sweep' },
    ok: { en: 'done', it: 'fatto' }, needRef: { en: 'Take the reference first.', it: 'Prima prendi il riferimento.' },
    changed: { en: 'Range or RBW changed since the reference: take it again.', it: 'Intervallo o RBW cambiati dopo il riferimento: riprendilo.' },
  };
  return {
    render(body) {
      body.innerHTML = `<div class="card"><div class="row">
        <label><span>${L(x.start)}</span><input type="number" id="nz-a" value="${st.start}" step="any"></label>
        <label><span>${L(x.stop)}</span><input type="number" id="nz-b" value="${st.stop}" step="any"></label>
        <label><span>${L(x.rbw)}</span><select id="nz-rbw">${['auto', 3, 10, 30, 100, 300].map(v => `<option>${v}</option>`).join('')}</select></label>
        <label><span>${L(x.avg)}</span><input type="number" id="nz-avg" value="${st.avg}" min="1" max="32"></label>
        <label><span>${L(x.mark)}</span><input type="number" id="nz-m" value="${st.mark}" step="any"></label></div>
        <div class="row"><button class="b" data-k="floor">${L(x.floor)}</button>
        <button class="b primary" data-k="ref">${L(cfg.refLabel)}</button><button class="b primary" data-k="meas">${L(cfg.measLabel)}</button>
        <span class="grow"></span><button class="b" id="nz-csv">${L(T.saveCsv)}</button><button class="b" id="nz-png">${L(T.savePng)}</button></div>
        <div id="nz-msg" class="hint"></div><div id="nz-res"></div>
        <canvas class="chart" id="nz-chart"></canvas><canvas class="chart small" id="nz-raw"></canvas></div>`;
      $('nz-rbw').value = st.rbw;
      const keep = () => { st.start = +$('nz-a').value; st.stop = +$('nz-b').value; st.rbw = $('nz-rbw').value; st.avg = Math.max(1, Math.min(32, +$('nz-avg').value | 0)); st.mark = $('nz-m').value; this.show(); };
      ['nz-a', 'nz-b', 'nz-rbw', 'nz-avg', 'nz-m'].forEach(id => $(id).onchange = keep);
      body.querySelectorAll('button[data-k]').forEach(b => b.onclick = () => this.take(b.dataset.k));
      $('nz-csv').onclick = () => { if (st.ref) download(`tinysa-${cfg.id}-${stamp()}.csv`, new Blob([this.csv()], { type: 'text/csv' })); };
      $('nz-png').onclick = () => $('nz-chart').toBlob(b => download(`tinysa-${cfg.id}-${stamp()}.png`, b));
      logBox(body, cfg.id, () => st.ref && st.meas && { title: `${L(this.title)} ${st.start}-${st.stop} MHz`, summary: cfg.summary(st), csv: this.csv() });
      this.show();
    },
    leave() { st.stop_ = true; },
    key() { return `${st.start}|${st.stop}|${st.rbw}`; },
    async take(k) {
      if (st.busy) return;
      const msg = $('nz-msg');
      if (!(st.stop > st.start)) { msg.innerHTML = '<span class="bad">Start < Stop</span>'; return; }
      if (st.start < 350 && st.stop > 350) { msg.innerHTML = `<span class="bad">${L(NZG.split)}</span>`; return; }
      if (k === 'meas' && !st.ref) { msg.textContent = L(x.needRef); return; }
      if (k === 'meas' && st.ref.key !== this.key()) { msg.innerHTML = `<span class="warn">${L(x.changed)}</span>`; return; }
      st.busy = true; st.stop_ = false;
      const btns = document.querySelectorAll('button[data-k]'); btns.forEach(b => b.disabled = true);
      try {
        await dev.cmd(`rbw ${st.rbw}`);
        let sum = null, d = null;
        await scan(st.start * 1e6, st.stop * 1e6, 290);          // the first sweep after a change can be off
        for (let n = 0; n < st.avg && !st.stop_; n++) {
          msg.textContent = `${L(x.sweep)} ${n + 1}/${st.avg}...`;
          d = await scan(st.start * 1e6, st.stop * 1e6, 290);
          const lin = d.l.map(v => 10 ** (v / 10));
          sum = sum ? sum.map((s, i) => s + lin[i]) : lin;
        }
        if (st.stop_) return;
        // averaged in power: noise readings are spread, the mean in dB would be biased
        st[k] = { f: d.f, l: sum.map(s => 10 * Math.log10(s / st.avg)), key: this.key() };
        if (k === 'ref') st.meas = null;
        msg.textContent = `${L(k === 'floor' ? x.floor : k === 'ref' ? cfg.refLabel : cfg.measLabel)}: ${L(x.ok)}.`;
        this.show();
      } catch (e) { msg.innerHTML = `<span class="bad">${esc(e.message)}</span>`; }
      finally { st.busy = false; btns.forEach(b => b.disabled = false); await restore(); }
    },
    show() {
      if (!$('nz-res')) return;
      const fx = a => a.f.map(f => f / 1e6), raw = [];
      if (st.floor) raw.push({ x: fx(st.floor), y: st.floor.l, color: '#555f6b' });
      if (st.ref) raw.push({ x: fx(st.ref), y: st.ref.l, color: '#3b8ed0' });
      if (st.meas) raw.push({ x: fx(st.meas), y: st.meas.l, color: '#f2c744' });
      if (raw.length) drawChart($('nz-raw'), { series: raw, xlabel: 'MHz', ylabel: 'dBm' });
      if (!(st.ref && st.meas)) { $('nz-res').innerHTML = ''; return; }
      // reliable where the reference is 20 dB above the floor (or unknown floor)
      st.ok = st.ref.l.map((v, i) => !st.floor || st.floor.key !== st.ref.key || v - st.floor.l[i] >= 20);
      const r = cfg.chartY(st);
      st.y = r.y;
      $('nz-res').innerHTML = cfg.analyse(st) + (st.ok.some(v => !v) ? `<p class="hint">${L(NZG.floor)}</p>` : '');
      const xs = fx(st.ref), good = r.y.map((v, i) => st.ok[i] ? v : NaN), bad = r.y.map((v, i) => st.ok[i] ? NaN : v);
      drawChart($('nz-chart'), { series: [{ x: xs, y: bad, color: '#555f6b' }, { x: xs, y: good, color: '#f2c744' }], xlabel: 'MHz', ylabel: r.label,
        ymin: r.ymin, ymax: r.ymax, hlines: r.hlines, marks: r.marks });
    },
    csv() {
      const y = st.y || [];
      return `frequency_hz,reference_dbm,measure_dbm,${cfg.kind === 'thru' ? 'transmission_db' : 'return_loss_db'}\n` +
        st.ref.f.map((f, i) => `${f},${st.ref.l[i].toFixed(2)},${st.meas ? st.meas.l[i].toFixed(2) : ''},${y[i] != null && st.meas ? y[i].toFixed(2) : ''}`).join('\n') + '\n';
    },
    st,
  };
}
// value at a frequency, interpolated
function valueAt(f, xs, ys) {
  for (let i = 1; i < xs.length; i++) if (xs[i] >= f) { const t = (f - xs[i - 1]) / (xs[i] - xs[i - 1]); return ys[i - 1] + t * (ys[i] - ys[i - 1]); }
  return NaN;
}
// width of the region around index p where y stays above y[p] - dB
function widthAround(xs, ys, p, dB) {
  const t = ys[p] - dB; let a = p, b = p;
  while (a > 0 && ys[a] > t) a--;
  while (b < ys.length - 1 && ys[b] > t) b++;
  if (ys[a] > t || ys[b] > t) return null;
  return { lo: xs[a], hi: xs[b], w: xs[b] - xs[a] };
}
const cell = (k, v) => `<div><div class="hint">${k}</div><div class="big" style="font-size:20px">${v}</div></div>`;

// ================================================================ filters and duplexers
(() => {
  const eng = noiseTool({
    id: 'acc-filter', kind: 'thru', start: 140, stop: 150,
    refLabel: { en: '1. Reference (through)', it: '1. Riferimento (passante)' }, measLabel: { en: '2. With the filter', it: '2. Con il filtro' },
    chartY: st => {
      const y = st.meas.l.map((v, i) => v - st.ref.l[i]);
      const mk = st.mark !== '' && isFinite(+st.mark) ? [{ x: +st.mark, y: valueAt(+st.mark * 1e6, st.ref.f, y), label: `${valueAt(+st.mark * 1e6, st.ref.f, y).toFixed(1)} dB`, color: '#45c48a' }] : [];
      return { y, label: 'dB', ymax: 5, ymin: Math.min(-60, Math.floor(Math.min(...y) / 10) * 10), hlines: [{ y: -3, color: '#45c48a', label: '-3 dB' }], marks: mk };
    },
    analyse: st => {
      const y = st.y, xs = st.ref.f, p = y.indexOf(Math.max(...y));
      const w3 = widthAround(xs, y, p, 3), w20 = widthAround(xs, y, p, 20);
      const mk = st.mark !== '' && isFinite(+st.mark) ? valueAt(+st.mark * 1e6, xs, y) : null;
      return `<div class="row" style="gap:28px">${cell(L({ en: 'Insertion loss (best)', it: 'Perdita d\'inserzione (migliore)' }), `${(-y[p]).toFixed(1)} dB @ ${fmtMHz(xs[p], 3)} MHz`)}
        ${cell(L({ en: 'Bandwidth -3 dB', it: 'Banda a -3 dB' }), w3 ? `${(w3.w / 1e3).toFixed(w3.w < 1e5 ? 1 : 0)} kHz (${fmtMHz(w3.lo, 3)}-${fmtMHz(w3.hi, 3)})` : '—')}
        ${cell(L({ en: 'Bandwidth -20 dB', it: 'Banda a -20 dB' }), w20 ? `${(w20.w / 1e3).toFixed(0)} kHz` : '—')}
        ${mk != null ? cell(`@ ${st.mark} MHz`, `${mk.toFixed(1)} dB`) : ''}</div>`;
    },
    summary: st => {
      const y = st.y, xs = st.ref.f, p = y.indexOf(Math.max(...y)), w3 = widthAround(xs, y, p, 3);
      const s = [[L({ en: 'Insertion loss', it: 'Perdita d\'inserzione' }), `${(-y[p]).toFixed(1)} dB @ ${fmtMHz(xs[p], 3)} MHz`],
                 [L({ en: 'Bandwidth -3 dB', it: 'Banda a -3 dB' }), w3 ? `${(w3.w / 1e3).toFixed(1)} kHz` : '—']];
      if (st.mark !== '' && isFinite(+st.mark)) s.push([`@ ${st.mark} MHz`, `${valueAt(+st.mark * 1e6, xs, y).toFixed(1)} dB`]);
      return s;
    },
  });
  tool({
    id: 'acc-filter', experimental: true, cat: 'acc',
    title: { en: 'Filters and duplexers', it: 'Filtri e duplexer' },
    summary: { en: 'The response of a filter, a duplexer or a trap with a noise source: insertion loss, -3 dB and -20 dB bandwidth, rejection at a frequency you choose.',
               it: 'La risposta di un filtro, un duplexer o una trappola con il generatore di rumore: perdita d\'inserzione, banda a -3 e -20 dB, reiezione a una frequenza che scegli.' },
    needs: [NZG.needs, NZG.att, { en: 'Two short cables and a barrel adapter for the reference.', it: 'Due cavi corti e un adattatore passante per il riferimento.' }],
    diagram: [{ t: { en: 'Noise source', it: 'Generatore di rumore' }, k: 'src' }, { t: { en: 'Filter under test', it: 'Filtro in prova' }, k: 'dut', n: { en: 'barrel for the reference', it: 'passante per il riferimento' } },
              { t: { en: 'tinySA LOW input', it: 'tinySA ingresso LOW' }, k: 'sa', n: { en: 'HIGH above 350 MHz', it: 'HIGH sopra 350 MHz' } }],
    safety: NZG.safety,
    steps: [
      { en: 'Write the range: some times the bandwidth of the filter, up to 350 MHz on LOW or from 240 MHz on HIGH.', it: 'Scrivi l\'intervallo: alcune volte la banda del filtro, fino a 350 MHz su LOW o da 240 MHz su HIGH.' },
      { en: 'Optional: switch the noise source off and press step 0, to know where the tinySA noise limits the reading.', it: 'Facoltativo: spegni il generatore di rumore e premi il passo 0, per sapere dove il rumore del tinySA limita la lettura.' },
      { en: 'Switch the source on, join the two cables with the barrel (no filter) and press step 1.', it: 'Accendi il generatore, unisci i due cavi con il passante (senza filtro) e premi il passo 1.' },
      { en: 'Put the filter between the cables and press step 2. Do not change range or RBW between the two steps.', it: 'Metti il filtro fra i cavi e premi il passo 2. Non cambiare intervallo né RBW fra i due passi.' },
    ],
    reading: [
      { en: '0 dB is the reference: the curve shows what the filter takes away at each frequency.', it: '0 dB è il riferimento: la curva mostra quanto toglie il filtro a ogni frequenza.' },
      { en: 'For a duplexer measure each port in turn: the pass band of one is the notch of the other.', it: 'Per un duplexer misura una porta alla volta: la banda passante di una è il notch dell\'altra.' },
      { en: 'Write a frequency in "Read at" to get the rejection there, e.g. the other band of a duplexer.', it: 'Scrivi una frequenza in "Leggi a" per avere lì la reiezione, ad esempio l\'altra banda di un duplexer.' },
    ],
    limits: NZG.limits,
    ...eng,
  });
})();

// ================================================================ cable loss
(() => {
  const eng = noiseTool({
    id: 'acc-cable', kind: 'thru', start: 1, stop: 350,
    refLabel: { en: '1. Reference (short jumper)', it: '1. Riferimento (cavetto corto)' }, measLabel: { en: '2. Through the cable', it: '2. Attraverso il cavo' },
    chartY: st => {
      const y = st.ref.l.map((v, i) => v - st.meas.l[i]);
      return { y, label: L({ en: 'loss dB', it: 'perdita dB' }), ymin: Math.min(0, Math.floor(Math.min(...y))), ymax: Math.max(3, Math.ceil(Math.max(...y) + 1)) };
    },
    analyse: st => {
      const xs = st.ref.f, rows = BANDS.slice(2).filter(b => (b[1] + b[2]) / 2 * 1e6 >= xs[0] && (b[1] + b[2]) / 2 * 1e6 <= xs[xs.length - 1]);
      return rows.length ? `<table><tr><th>${L({ en: 'Band', it: 'Banda' })}</th><th>${L({ en: 'Loss', it: 'Perdita' })}</th><th>${L({ en: 'Power reaching the antenna', it: 'Potenza che arriva all\'antenna' })}</th></tr>${rows.map(b => {
        const v = valueAt((b[1] + b[2]) / 2 * 1e6, xs, st.y);
        return `<tr><td>${b[0]}</td><td class="num">${v.toFixed(2)} dB</td><td class="num">${(100 * 10 ** (-v / 10)).toFixed(0)} %</td></tr>`;
      }).join('')}</table>` : '';
    },
    summary: st => BANDS.slice(2).filter(b => (b[1] + b[2]) / 2 * 1e6 >= st.ref.f[0] && (b[1] + b[2]) / 2 * 1e6 <= st.ref.f[st.ref.f.length - 1])
      .map(b => [b[0], `${valueAt((b[1] + b[2]) / 2 * 1e6, st.ref.f, st.y).toFixed(2)} dB`]),
  });
  tool({
    id: 'acc-cable', experimental: true, cat: 'acc',
    title: { en: 'Cable loss', it: 'Perdita di un cavo' },
    summary: { en: 'The loss of a coaxial cable with a noise source, from 1 to 350 MHz (or on the HIGH input up to 960 MHz), with the value for each amateur band.',
               it: 'La perdita di un cavo coassiale con il generatore di rumore, da 1 a 350 MHz (o sull\'ingresso HIGH fino a 960 MHz), con il valore per ogni banda radioamatoriale.' },
    needs: [NZG.needs, { en: 'Both ends of the cable near the tinySA (a cable already in place: see the limits), a short jumper for the reference.', it: 'I due capi del cavo vicini al tinySA (per un cavo già posato: vedi i limiti), un cavetto corto per il riferimento.' }],
    diagram: [{ t: { en: 'Noise source', it: 'Generatore di rumore' }, k: 'src' }, { t: { en: 'Cable under test', it: 'Cavo in prova' }, k: 'dut', n: { en: 'short jumper for the reference', it: 'cavetto corto per il riferimento' } },
              { t: { en: 'tinySA LOW input', it: 'tinySA ingresso LOW' }, k: 'sa' }],
    safety: NZG.safety,
    steps: [
      { en: 'Connect the noise source to the tinySA with the short jumper and press step 1.', it: 'Collega il generatore di rumore al tinySA con il cavetto corto e premi il passo 1.' },
      { en: 'Replace the jumper with the cable under test and press step 2.', it: 'Sostituisci il cavetto con il cavo in prova e premi il passo 2.' },
    ],
    reading: [
      { en: 'Compare with the datasheet using the "Coaxial cable loss" calculator: a much higher loss means water in the cable, a bad connector or a damaged section.',
        it: 'Confronta con il datasheet usando il calcolatore "Perdita di un cavo coassiale": una perdita molto più alta indica acqua nel cavo, un connettore difettoso o un tratto danneggiato.' },
      { en: 'Ripples in the curve come from mismatches at the connectors; the average is the loss.', it: 'Le ondulazioni della curva vengono dai disadattamenti ai connettori; la media è la perdita.' },
    ],
    limits: [...NZG.limits,
      { en: 'Losses below about 0.5 dB are within the uncertainty: use a longer cable or a higher frequency.', it: 'Perdite sotto circa 0,5 dB sono nell\'incertezza: usa un cavo più lungo o una frequenza più alta.' },
      { en: 'For a cable already on the tower, with a reflection bridge: leave the far end open and use the antenna page; the loss is half the return loss.',
        it: 'Per un cavo già sul traliccio, con un ponte riflettometrico: lascia il capo lontano aperto e usa la pagina dell\'antenna; la perdita è metà del return loss.' }],
    ...eng,
  });
})();

// ================================================================ antenna SWR with a reflection bridge
(() => {
  const swr = rl => { const g = 10 ** (-rl / 20); return g >= 1 ? Infinity : (1 + g) / (1 - g); };
  const eng = noiseTool({
    id: 'acc-swr', kind: 'refl', start: 14, stop: 14.35,
    refLabel: { en: '1. Reference (bridge open)', it: '1. Riferimento (ponte aperto)' }, measLabel: { en: '2. With the antenna', it: '2. Con l\'antenna' },
    chartY: st => {
      const y = st.ref.l.map((v, i) => Math.max(1, Math.min(10, swr(v - st.meas.l[i]))));
      const p = y.indexOf(Math.min(...y));
      return { y, label: L({ en: 'SWR', it: 'ROS' }), ymin: 1, ymax: Math.min(10, Math.max(3, Math.ceil(Math.max(...y)))), hlines: [{ y: 2, color: '#45c48a', label: '2:1' }],
               marks: [{ x: st.ref.f[p] / 1e6, y: y[p], label: `${y[p].toFixed(2)}` }] };
    },
    analyse: st => {
      const xs = st.ref.f, y = st.y, p = y.indexOf(Math.min(...y)), rl = st.ref.l[p] - st.meas.l[p];
      let a = p, b = p;
      while (a > 0 && y[a - 1] <= 2) a--;
      while (b < y.length - 1 && y[b + 1] <= 2) b++;
      return `<div class="row" style="gap:28px">${cell(L({ en: 'Lowest SWR', it: 'ROS minimo' }), `${y[p].toFixed(2)} @ ${fmtMHz(xs[p], 3)} MHz`)}
        ${cell('Return loss', `${rl.toFixed(1)} dB`)}
        ${cell(L({ en: 'SWR below 2:1', it: 'ROS sotto 2:1' }), y[p] <= 2 ? `${fmtMHz(xs[a], 3)}-${fmtMHz(xs[b], 3)} MHz` : '—')}</div>`;
    },
    summary: st => { const y = st.y, p = y.indexOf(Math.min(...y)); return [[L({ en: 'Lowest SWR', it: 'ROS minimo' }), `${y[p].toFixed(2)} @ ${fmtMHz(st.ref.f[p], 3)} MHz`]]; },
  });
  tool({
    id: 'acc-swr', experimental: true, cat: 'acc',
    title: { en: 'Antenna SWR (with a bridge)', it: 'ROS d\'antenna (con un ponte)' },
    summary: { en: 'For those who have a reflection bridge or a directional coupler: SWR and return loss of an antenna across a band, with a noise source.',
               it: 'Per chi ha un ponte riflettometrico o un accoppiatore direzionale: ROS e return loss di un\'antenna su tutta una banda, con il generatore di rumore.' },
    needs: [NZG.needs, { en: 'A return loss bridge (RF bridge, "SWR bridge" board) or a directional coupler, with ports IN, DUT and OUT.', it: 'Un ponte di return loss (ponte RF, scheda "SWR bridge") o un accoppiatore direzionale, con porte IN, DUT e OUT.' },
            { en: 'A short circuit and a 50 Ω load to check the bridge.', it: 'Un corto circuito e un carico da 50 Ω per controllare il ponte.' }],
    diagram: [{ t: { en: 'Noise source', it: 'Generatore di rumore' }, k: 'src' }, { t: { en: 'Bridge IN → DUT: antenna', it: 'Ponte IN → DUT: antenna' }, k: 'att' },
              { t: { en: 'Bridge OUT → tinySA LOW', it: 'Ponte OUT → tinySA LOW' }, k: 'sa' }],
    safety: [...NZG.safety, { en: 'Disconnect the antenna from the radio first, and never transmit on it while it is connected to the bridge.', it: 'Prima stacca l\'antenna dalla radio, e non trasmettere mai su di essa mentre è collegata al ponte.' }],
    steps: [
      { en: 'Connect the noise source to IN and the tinySA to OUT of the bridge. Leave DUT open and press step 1 (total reflection).', it: 'Collega il generatore di rumore a IN e il tinySA a OUT del ponte. Lascia DUT aperto e premi il passo 1 (riflessione totale).' },
      { en: 'Check the bridge: a 50 Ω load on DUT should give SWR close to 1 (return loss 30 dB or more). A short should give about the same reading as open.',
        it: 'Controlla il ponte: un carico da 50 Ω su DUT deve dare ROS vicino a 1 (return loss 30 dB o più). Un corto deve dare circa la stessa lettura dell\'aperto.' },
      { en: 'Connect the antenna to DUT and press step 2.', it: 'Collega l\'antenna a DUT e premi il passo 2.' },
    ],
    reading: [
      { en: 'Return loss = reference minus measure. SWR 2:1 is 9.5 dB of return loss, 1.5:1 is 14 dB.', it: 'Return loss = riferimento meno misura. ROS 2:1 sono 9,5 dB di return loss, 1,5:1 sono 14 dB.' },
      { en: 'The SWR is at the bridge: a lossy cable makes the antenna look better than it is.', it: 'Il ROS è al ponte: un cavo con perdite fa sembrare l\'antenna migliore di quello che è.' },
    ],
    limits: [...NZG.limits,
      { en: 'The directivity of the bridge sets the best readable SWR: a cheap board reads down to about 1.2:1, not lower.', it: 'La direttività del ponte fissa il ROS minimo leggibile: una scheda economica legge fino a circa 1,2:1, non meno.' },
      { en: 'Only the magnitude: no R and X, no sign of the reactance. For that a VNA is needed.', it: 'Solo il modulo: niente R e X, niente segno della reattanza. Per quello serve un VNA.' }],
    ...eng,
  });
})();
