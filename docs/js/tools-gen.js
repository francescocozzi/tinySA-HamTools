// Generator tools: generator with memories, slow sweep and level steps;
// receiver sensitivity.
'use strict';

const GEN_MIN = -76, GEN_MAX = -6, GEN_FMIN = 0.1, GEN_FMAX = 350;
const clampLevel = l => Math.max(GEN_MIN, Math.min(GEN_MAX, Math.round(l)));
const clampF = f => Math.max(GEN_FMIN, Math.min(GEN_FMAX, f));
const GM = { mem: (() => { try { return JSON.parse(localStorage.getItem('hamtools-genmem')) || []; } catch (e) { return []; } })(),
             run: false, sw: { a: 7.0, b: 7.2, step: 10, dwell: 500 }, lv: { a: -76, b: -40, step: 3, dwell: 2000 } };
const saveMem = () => localStorage.setItem('hamtools-genmem', JSON.stringify(GM.mem));
const GTX = {
  on: { en: 'Output on', it: 'Uscita accesa' }, off: { en: 'Output off', it: 'Uscita spenta' },
  freq: { en: 'Frequency (MHz)', it: 'Frequenza (MHz)' }, level: { en: 'Level (dBm)', it: 'Livello (dBm)' },
  stop: { en: 'Stop', it: 'Ferma' },
};

// ================================================================ generator
tool({
  id: 'generator', experimental: true, cat: 'gen',
  title: { en: 'Signal generator', it: 'Generatore di segnale' },
  summary: { en: 'A CW signal on the LOW output, with memories, a slow frequency sweep and level steps: to check a receiver, align a filter or an IF, or feed a test signal.',
             it: 'Un segnale CW sull\'uscita LOW, con memorie, sweep lento in frequenza e gradini di livello: per provare un ricevitore, tarare un filtro o una media frequenza, o iniettare un segnale di prova.' },
  needs: [
    { en: 'A coaxial cable from the LOW output to the device under test.', it: 'Un cavo coassiale dall\'uscita LOW al dispositivo in prova.' },
    { en: 'For receivers, fixed attenuators to go below -76 dBm (the "Receiver sensitivity" page does the sums).', it: 'Per i ricevitori, attenuatori fissi per scendere sotto -76 dBm (la pagina "Sensibilità di un ricevitore" fa i conti).' },
  ],
  diagram: [
    { t: { en: 'tinySA LOW output', it: 'tinySA uscita LOW' }, k: 'sa', n: { en: '-76 to -6 dBm', it: 'da -76 a -6 dBm' } },
    { t: { en: 'Attenuator (if needed)', it: 'Attenuatore (se serve)' }, k: 'att' },
    { t: { en: 'Receiver or device under test', it: 'Ricevitore o dispositivo in prova' }, k: 'dut' },
  ],
  safety: [
    { en: 'Never transmit into the tinySA output: keep the radio in receive, or use a T/R protection. Disable VOX and the PTT of the microphone.',
      it: 'Non trasmettere mai nell\'uscita del tinySA: tieni la radio in ricezione, o usa una protezione T/R. Disattiva il VOX e il PTT del microfono.' },
  ],
  steps: [
    { en: 'Connect the LOW output to the device as in the drawing.', it: 'Collega l\'uscita LOW al dispositivo come nel disegno.' },
    { en: 'Write frequency and level, then press Output on. Change them and press again to update. Save the settings you use often as memories.',
      it: 'Scrivi frequenza e livello, poi premi Uscita accesa. Cambiali e ripremi per aggiornare. Salva come memorie le impostazioni che usi spesso.' },
    { en: 'For a filter or an IF: use the slow sweep and watch the S meter or the output of the device as the frequency moves.', it: 'Per un filtro o una media frequenza: usa lo sweep lento e guarda l\'S-meter o l\'uscita del dispositivo mentre la frequenza si sposta.' },
    { en: 'Press Output off when done: the output stays on while you use other pages (see the badge at the top).', it: 'Premi Uscita spenta alla fine: l\'uscita resta accesa anche nelle altre pagine (vedi il segnale in alto).' },
  ],
  reading: [
    { en: 'The level is at the LOW output into 50 Ω. Subtract your attenuators to know what reaches the device.', it: 'Il livello è all\'uscita LOW su 50 Ω. Togli gli attenuatori per sapere cosa arriva al dispositivo.' },
    { en: 'Level steps are useful to read an S meter: write down the S units at each level and you have its calibration curve.', it: 'I gradini di livello servono a leggere un S-meter: annota le unità S a ogni livello e hai la sua curva di taratura.' },
  ],
  limits: [
    { en: 'The signal is not filtered: harmonics are present. Use a low-pass filter if they matter.', it: 'Il segnale non è filtrato: ci sono armoniche. Usa un filtro passa-basso se contano.' },
    { en: 'Level accuracy about ±2 dB, in steps of 1 dB; frequency as exact as the reference of the tinySA.', it: 'Precisione di livello circa ±2 dB, a passi di 1 dB; frequenza precisa quanto il riferimento del tinySA.' },
    { en: 'Each change of frequency takes a moment over USB: the sweep is slow, not a sweep generator.', it: 'Ogni cambio di frequenza richiede un attimo via USB: lo sweep è lento, non è un generatore sweep.' },
  ],
  t: {
    mem: { en: 'Memories', it: 'Memorie' }, name: { en: 'Name', it: 'Nome' }, save: { en: 'Save as memory', it: 'Salva come memoria' },
    use: { en: 'Use', it: 'Usa' }, del: { en: 'Delete', it: 'Elimina' }, noMem: { en: 'No memories yet.', it: 'Ancora nessuna memoria.' },
    sweep: { en: 'Slow frequency sweep', it: 'Sweep lento in frequenza' }, from: { en: 'From (MHz)', it: 'Da (MHz)' }, to: { en: 'To (MHz)', it: 'A (MHz)' },
    stepK: { en: 'Step (kHz)', it: 'Passo (kHz)' }, dwell: { en: 'Each step (ms)', it: 'Ogni passo (ms)' }, start: { en: 'Start', it: 'Avvia' },
    lsteps: { en: 'Level steps', it: 'Gradini di livello' }, fromL: { en: 'From (dBm)', it: 'Da (dBm)' }, toL: { en: 'To (dBm)', it: 'A (dBm)' }, stepL: { en: 'Step (dB)', it: 'Passo (dB)' },
    loop: { en: 'Repeat', it: 'Ripeti' },
  },
  render(body) {
    const x = this.t;
    body.innerHTML = `<div class="card"><div class="row">
      <label><span>${L(GTX.freq)}</span><input type="number" id="gen-freq" value="${Gen.f / 1e6}" step="any" min="${GEN_FMIN}" max="${GEN_FMAX}"></label>
      <label><span>${L(GTX.level)}</span><input type="number" id="gen-level" value="${Gen.level}" step="1" min="${GEN_MIN}" max="${GEN_MAX}"></label>
      <button class="b primary" id="gen-on">${L(GTX.on)}</button><button class="b" id="gen-off">${L(GTX.off)}</button></div>
      <div class="big" id="gen-state">&nbsp;</div></div>
      <div class="card"><h3 style="margin-top:0">${L(x.mem)}</h3><div class="row">
      <label class="grow"><span>${L(x.name)}</span><input type="text" id="gm-name" placeholder="IF 10.7 MHz"></label>
      <button class="b" id="gm-save">${L(x.save)}</button></div><div id="gm-list"></div></div>
      <div class="card"><h3 style="margin-top:0">${L(x.sweep)}</h3><div class="row">
      <label><span>${L(x.from)}</span><input type="number" id="sw-a" value="${GM.sw.a}" step="any"></label>
      <label><span>${L(x.to)}</span><input type="number" id="sw-b" value="${GM.sw.b}" step="any"></label>
      <label><span>${L(x.stepK)}</span><input type="number" id="sw-s" value="${GM.sw.step}" step="any" min="0.1"></label>
      <label><span>${L(x.dwell)}</span><input type="number" id="sw-d" value="${GM.sw.dwell}" step="100" min="200"></label>
      <label class="inline"><input type="checkbox" id="sw-loop"><span>${L(x.loop)}</span></label>
      <button class="b primary" id="sw-run">${L(x.start)}</button></div></div>
      <div class="card"><h3 style="margin-top:0">${L(x.lsteps)}</h3><div class="row">
      <label><span>${L(x.fromL)}</span><input type="number" id="lv-a" value="${GM.lv.a}" step="1"></label>
      <label><span>${L(x.toL)}</span><input type="number" id="lv-b" value="${GM.lv.b}" step="1"></label>
      <label><span>${L(x.stepL)}</span><input type="number" id="lv-s" value="${GM.lv.step}" step="1" min="1"></label>
      <label><span>${L(x.dwell)}</span><input type="number" id="lv-d" value="${GM.lv.dwell}" step="100" min="200"></label>
      <button class="b primary" id="lv-run">${L(x.start)}</button></div></div>`;
    this.state();
    $('gen-on').onclick = () => this.set(+$('gen-freq').value * 1e6, +$('gen-level').value);
    $('gen-off').onclick = async () => { GM.run = false; try { await Gen.off(); } catch (e) { this.err(e); } this.state(); };
    $('gm-save').onclick = () => {
      GM.mem.push({ name: $('gm-name').value || `${$('gen-freq').value} MHz`, f: clampF(+$('gen-freq').value), l: clampLevel(+$('gen-level').value) });
      saveMem(); $('gm-name').value = ''; this.mem();
    };
    this.mem();
    $('sw-run').onclick = () => GM.run ? (GM.run = false) : this.sweep();
    $('lv-run').onclick = () => GM.run ? (GM.run = false) : this.levels();
  },
  leave() { GM.run = false; },
  async set(f, l) {
    try { await Gen.set(clampF(f / 1e6) * 1e6, clampLevel(l)); } catch (e) { this.err(e); }
    this.state();
  },
  err(e) { if ($('gen-state')) $('gen-state').innerHTML = `<span class="bad">${esc(e.message)}</span>`; },
  state(extra = '') {
    if (!$('gen-state')) return;
    $('gen-state').innerHTML = Gen.on ? `<span class="good">${L(GTX.on)}</span>: ${fmtMHz(Gen.f)} MHz, ${Gen.level} dBm ${extra}` : `<span class="hint">${L(GTX.off)}</span>`;
    if ($('gen-freq') && !GM.run) { $('gen-freq').value = Gen.f / 1e6; $('gen-level').value = Gen.level; }
  },
  mem() {
    const x = this.t;
    $('gm-list').innerHTML = GM.mem.length ? `<table>${GM.mem.map((m, i) => `<tr><td>${esc(m.name)}</td><td class="num">${m.f} MHz</td><td class="num">${m.l} dBm</td>
      <td><button class="b small" data-use="${i}">${L(x.use)}</button> <button class="b small" data-del="${i}">${L(x.del)}</button></td></tr>`).join('')}</table>` : `<p class="hint">${L(x.noMem)}</p>`;
    $('gm-list').querySelectorAll('[data-use]').forEach(b => b.onclick = () => { const m = GM.mem[+b.dataset.use]; this.set(m.f * 1e6, m.l); });
    $('gm-list').querySelectorAll('[data-del]').forEach(b => b.onclick = () => { GM.mem.splice(+b.dataset.del, 1); saveMem(); this.mem(); });
  },
  // run a list of steps, one every dwell ms, until done or stopped
  async runSteps(btn, list, apply, dwell, loop) {
    GM.run = true; btn.textContent = L(GTX.stop);
    try {
      do {
        for (const s of list) {
          if (!GM.run) break;
          const t = Date.now();
          await apply(s);
          this.state();
          await sleep(Math.max(0, dwell - (Date.now() - t)));
        }
      } while (GM.run && loop && loop());
    } catch (e) { this.err(e); }
    finally { GM.run = false; if (document.body.contains(btn)) btn.textContent = L(this.t.start); this.state(); }
  },
  async sweep() {
    const a = clampF(+$('sw-a').value), b = clampF(+$('sw-b').value), st = Math.max(0.1, +$('sw-s').value) / 1e3, d = Math.max(200, +$('sw-d').value);
    GM.sw = { a, b, step: st * 1e3, dwell: d };
    if (!(b > a)) return this.err(new Error('From < To'));
    const n = Math.min(10000, Math.floor((b - a) / st + 1e-9)), list = Array.from({ length: n + 1 }, (_, i) => +(a + i * st).toFixed(6));
    if (!Gen.on) await Gen.set(a * 1e6, clampLevel(+$('gen-level').value));
    await this.runSteps($('sw-run'), list, async f => { await dev.cmd(`freq ${Math.round(f * 1e6)}`); Gen.f = f * 1e6; }, d, () => $('sw-loop') && $('sw-loop').checked);
  },
  async levels() {
    const a = clampLevel(+$('lv-a').value), b = clampLevel(+$('lv-b').value), st = Math.max(1, Math.round(+$('lv-s').value)), d = Math.max(200, +$('lv-d').value);
    GM.lv = { a, b, step: st, dwell: d };
    const dir = b >= a ? 1 : -1, list = [];
    for (let l = a; dir > 0 ? l <= b : l >= b; l += dir * st) list.push(l);
    if (!Gen.on) await Gen.set(clampF(+$('gen-freq').value) * 1e6, a);
    await this.runSteps($('lv-run'), list, async l => { await dev.cmd(`level ${l}`); Gen.level = l; }, d);
  },
});

// ================================================================ receiver sensitivity
const RS = { f: 145.5, target: -120, att: 50, rows: [] };
tool({
  id: 'gen-sens', experimental: true, cat: 'gen',
  title: { en: 'Receiver sensitivity', it: 'Sensibilità di un ricevitore' },
  summary: { en: 'Feed a receiver a known weak signal through fixed attenuators: the page computes the generator level for the level you want at the receiver, in dBm and µV, and keeps a table of what you hear.',
             it: 'Dai a un ricevitore un segnale debole noto attraverso attenuatori fissi: la pagina calcola il livello del generatore per il livello voluto al ricevitore, in dBm e µV, e tiene una tabella di quello che senti.' },
  needs: [
    { en: 'Fixed attenuators adding up to 40-60 dB, good to the frequency you test (SMA or BNC, not adjustable ones).', it: 'Attenuatori fissi per 40-60 dB in tutto, buoni fino alla frequenza di prova (SMA o BNC, non regolabili).' },
    { en: 'Well shielded cables, short; the receiver on its own power supply with its antenna removed.', it: 'Cavi ben schermati e corti; il ricevitore con il suo alimentatore e senza antenna.' },
  ],
  diagram: [
    { t: { en: 'tinySA LOW output', it: 'tinySA uscita LOW' }, k: 'sa', n: { en: '-76 to -6 dBm', it: 'da -76 a -6 dBm' } },
    { t: { en: 'Fixed attenuators', it: 'Attenuatori fissi' }, k: 'att', n: { en: '40-60 dB', it: '40-60 dB' } },
    { t: { en: 'Receiver antenna input', it: 'Ingresso antenna del ricevitore' }, k: 'dut' },
  ],
  safety: [
    { en: 'Never transmit into this chain: disable VOX and PTT. A transmitter would destroy the attenuators and the tinySA.', it: 'Non trasmettere mai in questa catena: disattiva VOX e PTT. Un trasmettitore distruggerebbe gli attenuatori e il tinySA.' },
  ],
  steps: [
    { en: 'Write the frequency, the total of your attenuators and the level you want at the receiver.', it: 'Scrivi la frequenza, il totale dei tuoi attenuatori e il livello che vuoi al ricevitore.' },
    { en: 'Check that the page can reach it (the generator goes from -76 to -6 dBm), then press Set.', it: 'Controlla che la pagina ci arrivi (il generatore va da -76 a -6 dBm), poi premi Imposta.' },
    { en: 'Lower the level with -1 dB until the signal is just audible (CW, AM) or the FM noise drops by about 12 dB (quieting). Write what you hear and press Add row.',
      it: 'Abbassa il livello con -1 dB finché il segnale è appena udibile (CW, AM) o il soffio FM cala di circa 12 dB (quieting). Scrivi cosa senti e premi Aggiungi riga.' },
    { en: 'Check for leakage: disconnect the attenuators at the receiver end. If you still hear the signal, it is leaking around them and the reading is not valid.',
      it: 'Controlla le perdite: stacca gli attenuatori dal lato del ricevitore. Se senti ancora il segnale, passa attorno agli attenuatori e la lettura non vale.' },
  ],
  reading: [
    { en: 'On 50 Ω: -107 dBm = 1 µV, -113 dBm = 0.5 µV, -120 dBm = 0.22 µV, -127 dBm = 0.1 µV.', it: 'Su 50 Ω: -107 dBm = 1 µV, -113 dBm = 0,5 µV, -120 dBm = 0,22 µV, -127 dBm = 0,1 µV.' },
    { en: 'A good HF receiver hears CW around -130 dBm with a narrow filter; a VHF FM handheld gets 12 dB quieting around -120 dBm.', it: 'Un buon ricevitore HF sente la CW intorno a -130 dBm con filtro stretto; un portatile VHF FM ha 12 dB di quieting intorno a -120 dBm.' },
    { en: 'The value is a comparison tool: same setup, two receivers, or the same receiver before and after a repair.', it: 'Il valore serve a confrontare: stessa catena, due ricevitori, o lo stesso ricevitore prima e dopo una riparazione.' },
  ],
  limits: [
    { en: 'The result is as exact as the attenuators (±1 dB each) plus the generator (±2 dB).', it: 'Il risultato è preciso quanto gli attenuatori (±1 dB ciascuno) più il generatore (±2 dB).' },
    { en: 'The tinySA box and its cables leak a little: below about -120 dBm leakage can be stronger than the signal. The leakage check in the steps is not optional.',
      it: 'Il tinySA e i suoi cavi perdono un poco: sotto circa -120 dBm la perdita può superare il segnale. Il controllo delle perdite nei passi non è facoltativo.' },
    { en: 'Not a SINAD meter: "12 dB quieting" here is judged by ear or on the S meter.', it: 'Non è un SINAD-metro: il "quieting di 12 dB" qui si valuta a orecchio o sull\'S-meter.' },
  ],
  t: {
    att: { en: 'Attenuators in total (dB)', it: 'Attenuatori in totale (dB)' }, target: { en: 'Wanted at the receiver (dBm)', it: 'Voluto al ricevitore (dBm)' },
    gen: { en: 'Generator level', it: 'Livello del generatore' }, rx: { en: 'At the receiver', it: 'Al ricevitore' },
    set: { en: 'Set', it: 'Imposta' }, heard: { en: 'What you hear', it: 'Cosa senti' }, ph: { en: 'e.g. CW just audible, 500 Hz filter', it: 'es. CW appena udibile, filtro 500 Hz' },
    add: { en: 'Add row', it: 'Aggiungi riga' }, title: { en: 'Receiver sensitivity', it: 'Sensibilità ricevitore' },
    range: { en: 'With these attenuators the page reaches', it: 'Con questi attenuatori la pagina arriva da' }, to: { en: 'to', it: 'a' },
    out: { en: 'Out of reach: change the attenuation.', it: 'Fuori portata: cambia l\'attenuazione.' },
  },
  render(body) {
    const x = this.t;
    body.innerHTML = `<div class="card"><div class="row">
      <label><span>${L(GTX.freq)}</span><input type="number" id="rs-f" value="${RS.f}" step="any"></label>
      <label><span>${L(x.att)}</span><input type="number" id="rs-att" value="${RS.att}" step="1"></label>
      <label><span>${L(x.target)}</span><input type="number" id="rs-t" value="${RS.target}" step="1"></label>
      <button class="b primary" id="rs-set">${L(x.set)}</button>
      <button class="b" id="rs-dn">-1 dB</button><button class="b" id="rs-up">+1 dB</button>
      <button class="b" id="rs-off">${L(GTX.off)}</button></div>
      <p id="rs-calc"></p><div class="row" style="gap:32px"><div><div class="hint">${L(x.rx)}</div><div class="big" id="rs-now">—</div></div>
      <div><div class="hint">${L(x.gen)}</div><div class="big" id="rs-gen">—</div></div></div>
      <div class="row"><label class="grow"><span>${L(x.heard)}</span><input type="text" id="rs-heard" placeholder="${esc(L(x.ph))}"></label>
      <button class="b" id="rs-add">${L(x.add)}</button></div><div id="rs-rows"></div></div>`;
    const calc = () => {
      RS.f = +$('rs-f').value; RS.att = +$('rs-att').value; RS.target = +$('rs-t').value;
      const g = RS.target + RS.att;
      $('rs-calc').innerHTML = `${L(x.range)} ${GEN_MIN - RS.att} ${L(x.to)} ${GEN_MAX - RS.att} dBm (${uv(GEN_MIN - RS.att)} – ${uv(GEN_MAX - RS.att)}). ` +
        (g < GEN_MIN || g > GEN_MAX ? `<span class="bad">${L(x.out)}</span>` : `<span class="good">${L(x.gen)}: ${g} dBm.</span>`) +
        (RS.att < 30 && RS.target < -100 ? ` <span class="warn">${L({ en: 'Little attenuation: leakage from the tinySA may reach the receiver directly.', it: 'Poca attenuazione: le perdite del tinySA possono arrivare direttamente al ricevitore.' })}</span>` : '');
    };
    ['rs-f', 'rs-att', 'rs-t'].forEach(id => $(id).oninput = calc); calc();
    $('rs-set').onclick = () => this.apply(RS.target);
    $('rs-dn').onclick = () => this.apply((Gen.on ? Gen.level - RS.att : RS.target) - 1);
    $('rs-up').onclick = () => this.apply((Gen.on ? Gen.level - RS.att : RS.target) + 1);
    $('rs-off').onclick = async () => { try { await Gen.off(); } catch (e) {} this.show(); };
    $('rs-add').onclick = () => {
      if (!Gen.on) return;
      RS.rows.push({ f: Gen.f, at: Gen.level - RS.att, heard: $('rs-heard').value });
      $('rs-heard').value = ''; this.show();
    };
    logBox(body, this.id, () => RS.rows.length && { title: `${L(x.title)} ${RS.f} MHz`,
      summary: [[L(x.att), `${RS.att} dB`], ...RS.rows.map(r => [`${r.at} dBm (${uv(r.at)})`, r.heard])],
      csv: 'frequency_hz,level_at_receiver_dbm,microvolt,heard\n' + RS.rows.map(r => `${Math.round(r.f)},${r.at},${(Math.sqrt(dbmToW(r.at) * 50) * 1e6).toPrecision(3)},"${r.heard.replace(/"/g, '""')}"`).join('\n') + '\n' });
    this.show();
  },
  async apply(at) {
    const g = clampLevel(at + RS.att);
    try { await Gen.set(clampF(RS.f) * 1e6, g); } catch (e) { $('rs-calc').innerHTML = `<span class="bad">${esc(e.message)}</span>`; }
    this.show();
  },
  show() {
    if (!$('rs-now')) return;
    $('rs-now').textContent = Gen.on ? `${Gen.level - RS.att} dBm · ${uv(Gen.level - RS.att)}` : '—';
    $('rs-gen').textContent = Gen.on ? `${Gen.level} dBm` : L(GTX.off);
    $('rs-rows').innerHTML = RS.rows.length ? `<table><tr><th>MHz</th><th>${L(this.t.rx)}</th><th>${L(this.t.heard)}</th></tr>${RS.rows.map(r =>
      `<tr><td class="num">${fmtMHz(r.f, 4)}</td><td class="num">${r.at} dBm · ${uv(r.at)}</td><td>${esc(r.heard)}</td></tr>`).join('')}</table>` : '';
  },
});
function uv(dbm) { const v = Math.sqrt(dbmToW(dbm) * 50) * 1e6; return v >= 1000 ? `${(v / 1000).toPrecision(3)} mV` : `${v.toPrecision(2)} µV`; }
