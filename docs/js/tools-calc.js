// Calculators: they work without the tinySA.
'use strict';

// A small form: fields [{ id, label, value, step }], compute() fills the result.
function calcForm(body, fields, compute, resultId = 'calc-out') {
  body.innerHTML = `<div class="card"><div class="row">${fields.map(f => f.options
    ? `<label><span>${L(f.label)}</span><select id="${f.id}">${f.options.map(o => `<option value="${o[0]}">${esc(L(o[1]))}</option>`).join('')}</select></label>`
    : `<label><span>${L(f.label)}</span><input type="number" id="${f.id}" value="${f.value}" step="${f.step || 'any'}"></label>`).join('')}</div>
    <div id="${resultId}"></div></div>`;
  fields.forEach(f => { if (f.options) $(f.id).value = f.value; $(f.id).oninput = compute; });
  compute();
}
const num = id => parseFloat($(id).value);
const table = rows => `<table>${rows.map(r => `<tr><th>${L(r[0])}</th><td class="num">${r[1]}</td></tr>`).join('')}</table>`;
const fix = (v, d = 2) => isFinite(v) ? v.toFixed(d) : '—';
function eng(v, unit) {                         // 0.0012 V -> 1.20 mV
  if (!isFinite(v) || v === 0) return `0 ${unit}`;
  const p = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
  const [m, s] = p.find(([m]) => Math.abs(v) >= m) || p[p.length - 1];
  const x = v / m;
  return `${x.toFixed(x >= 100 ? 0 : x >= 10 ? 1 : 2)} ${s}${unit}`;
}

// ================================================================ signal levels
tool({
  id: 'calc-levels', cat: 'calc',
  title: { en: 'Signal levels', it: 'Livelli di segnale' },
  summary: { en: 'dBm, watts, volts on 50 Ω, µV, dBµV and S units: write one, read the others.',
             it: 'dBm, watt, volt su 50 Ω, µV, dBµV e unità S: ne scrivi uno, leggi gli altri.' },
  reading: [
    { en: 'S units follow IARU Technical Recommendation R.1: S9 = -73 dBm below 30 MHz, -93 dBm above, 6 dB per S unit.',
      it: 'Le unità S seguono la raccomandazione tecnica IARU R.1: S9 = -73 dBm sotto 30 MHz, -93 dBm sopra, 6 dB per unità S.' },
    { en: 'Volts are RMS on a 50 Ω load.', it: 'I volt sono efficaci (RMS) su un carico di 50 Ω.' },
  ],
  limits: [{ en: 'The S meter of a real radio is seldom calibrated to this standard.', it: 'L\'S-meter di una radio vera raramente è tarato su questo standard.' }],
  render(body) {
    const units = [['dbm', { en: 'dBm', it: 'dBm' }], ['w', { en: 'watts', it: 'watt' }], ['v', { en: 'volts RMS (50 Ω)', it: 'volt RMS (50 Ω)' }],
                   ['uv', { en: 'µV RMS (50 Ω)', it: 'µV RMS (50 Ω)' }], ['dbuv', { en: 'dBµV', it: 'dBµV' }]];
    calcForm(body, [
      { id: 'lv-val', label: { en: 'Value', it: 'Valore' }, value: -73 },
      { id: 'lv-unit', label: { en: 'Unit', it: 'Unità' }, value: 'dbm', options: units },
    ], () => {
      const v = num('lv-val'), u = $('lv-unit').value;
      const dbm = { dbm: v, w: 10 * Math.log10(v * 1000), v: 10 * Math.log10(v * v / 50 * 1000),
                    uv: 10 * Math.log10((v * 1e-6) ** 2 / 50 * 1000), dbuv: v - 107 }[u];
      const w = 10 ** ((dbm - 30) / 10), volt = Math.sqrt(w * 50);
      const s = (s9) => { const d = dbm - s9; return d > 0 ? `S9 + ${d.toFixed(0)} dB` : `S${Math.max(0, 9 + d / 6).toFixed(1)}`; };
      $('calc-out').innerHTML = table([
        [{ en: 'dBm', it: 'dBm' }, fix(dbm, 1)], [{ en: 'Power', it: 'Potenza' }, eng(w, 'W')],
        [{ en: 'Voltage on 50 Ω', it: 'Tensione su 50 Ω' }, eng(volt, 'V')], [{ en: 'dBµV', it: 'dBµV' }, fix(dbm + 107, 1)],
        [{ en: 'S meter below 30 MHz', it: 'S-meter sotto 30 MHz' }, s(-73)], [{ en: 'S meter above 30 MHz', it: 'S-meter sopra 30 MHz' }, s(-93)],
      ]);
    });
  },
});

// ================================================================ attenuator for a transmitter
tool({
  id: 'calc-txatt', cat: 'calc',
  title: { en: 'Attenuator for a transmitter', it: 'Attenuatore per un trasmettitore' },
  summary: { en: 'How much attenuation you need between a transmitter and the tinySA, and how much power the first attenuator must take.',
             it: 'Quanta attenuazione serve fra un trasmettitore e il tinySA, e quanta potenza deve reggere il primo attenuatore.' },
  reading: [
    { en: 'Use the next attenuator value above the one calculated: more attenuation is always safe, less is not.', it: 'Usa il valore di attenuatore immediatamente superiore a quello calcolato: più attenuazione è sempre sicura, meno no.' },
    { en: 'The first attenuator of the chain takes almost all of the power: its rating must be at least the transmitter power, with margin for long transmissions.',
      it: 'Il primo attenuatore della catena dissipa quasi tutta la potenza: deve reggere almeno la potenza del trasmettitore, con margine per trasmissioni lunghe.' },
    { en: 'A dummy load with a sampling port is the first attenuator: its coupling (for example -40 dB) goes in the sum.', it: 'Un carico fittizio con presa campione fa da primo attenuatore: il suo accoppiamento (per esempio -40 dB) entra nella somma.' },
  ],
  limits: [{ en: 'Power ratings of small attenuators are often for short periods only: read the datasheet.', it: 'La potenza delle piccole attenuazioni spesso vale solo per tempi brevi: leggi il datasheet.' }],
  render(body) {
    calcForm(body, [
      { id: 'ta-p', label: { en: 'Transmitter power (W)', it: 'Potenza del trasmettitore (W)' }, value: 5 },
      { id: 'ta-t', label: { en: 'Wanted level at the tinySA (dBm)', it: 'Livello voluto al tinySA (dBm)' }, value: -15 },
    ], () => {
      const p = num('ta-p'), tgt = Math.min(num('ta-t'), 10);
      const dbm = 10 * Math.log10(p * 1000), need = dbm - tgt;
      const r = Math.ceil(need / 10) * 10;
      $('calc-out').innerHTML = table([
        [{ en: 'Transmitter power', it: 'Potenza del trasmettitore' }, `${fix(dbm, 1)} dBm`],
        [{ en: 'Attenuation needed', it: 'Attenuazione necessaria' }, `${fix(need, 1)} dB`],
        [{ en: 'Suggested (round up)', it: 'Consigliata (arrotondata in su)' }, `${r} dB → ${fix(dbm - r, 1)} dBm ${L({ en: 'at the tinySA', it: 'al tinySA' })}`],
        [{ en: 'First attenuator must take', it: 'Il primo attenuatore deve reggere' }, `≥ ${eng(p, 'W')}`],
      ]) + (dbm - r > -10 ? `<p class="warn">${L({ en: 'Above -10 dBm the tinySA starts adding harmonics of its own.', it: 'Sopra -10 dBm il tinySA comincia ad aggiungere armoniche sue.' })}</p>` : '');
    });
  },
});

// ================================================================ resistive pads
tool({
  id: 'calc-pads', cat: 'calc',
  title: { en: 'Resistive attenuator (π and T)', it: 'Attenuatore resistivo (π e T)' },
  summary: { en: 'Resistor values for a π or T attenuator, exact and the nearest E24 value.', it: 'Valori dei resistori per un attenuatore a π o a T, esatti e il più vicino della serie E24.' },
  reading: [
    { en: 'π: two resistors to ground (shunt) at the ends, one in series between them. T: two in series, one to ground in the middle.',
      it: 'π: due resistori verso massa (parallelo) agli estremi, uno in serie fra loro. T: due in serie, uno verso massa al centro.' },
    { en: 'With E24 values the attenuation and the impedance move a little: build it, then check with the tinySA and its generator.',
      it: 'Con i valori E24 attenuazione e impedenza cambiano un poco: costruiscilo, poi controllalo con il tinySA e il suo generatore.' },
  ],
  limits: [{ en: 'Use non-inductive resistors (film, SMD) and short leads; above some tens of MHz the layout matters.', it: 'Usa resistori antinduttivi (a film, SMD) e reofori corti; sopra qualche decina di MHz conta il montaggio.' },
           { en: 'Check the power each resistor takes: in the input resistors it is the highest.', it: 'Controlla la potenza su ogni resistore: è massima su quelli d\'ingresso.' }],
  render(body) {
    const E24 = [1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1];
    const e24 = r => { const d = 10 ** Math.floor(Math.log10(r)); let b = E24[0] * d;
      for (const m of [...E24.map(e => e * d), 10 * d]) if (Math.abs(m - r) < Math.abs(b - r)) b = m; return b; };
    const ohm = r => `${eng(r, 'Ω')} (E24 ${eng(e24(r), 'Ω')})`;
    calcForm(body, [
      { id: 'pd-db', label: { en: 'Attenuation (dB)', it: 'Attenuazione (dB)' }, value: 10 },
      { id: 'pd-z', label: { en: 'Impedance (Ω)', it: 'Impedenza (Ω)' }, value: 50 },
    ], () => {
      const K = 10 ** (num('pd-db') / 20), Z = num('pd-z');
      $('calc-out').innerHTML = `<h3>π</h3>` + table([
        [{ en: 'Shunt resistors (2)', it: 'Resistori in parallelo (2)' }, ohm(Z * (K + 1) / (K - 1))],
        [{ en: 'Series resistor', it: 'Resistore in serie' }, ohm(Z * (K * K - 1) / (2 * K))]]) +
        `<h3>T</h3>` + table([
        [{ en: 'Series resistors (2)', it: 'Resistori in serie (2)' }, ohm(Z * (K - 1) / (K + 1))],
        [{ en: 'Shunt resistor', it: 'Resistore in parallelo' }, ohm(Z * 2 * K / (K * K - 1))]]);
    });
  },
});

// ================================================================ SWR
tool({
  id: 'calc-swr', cat: 'calc',
  title: { en: 'SWR and return loss', it: 'ROS e return loss' },
  summary: { en: 'SWR, return loss, reflection coefficient, reflected power and mismatch loss: write one, read the others.',
             it: 'ROS, return loss, coefficiente di riflessione, potenza riflessa e perdita per disadattamento: ne scrivi uno, leggi gli altri.' },
  reading: [
    { en: 'Mismatch loss is the power that does not reach the load because it is reflected. With a tuner it is not lost, but the line works harder.',
      it: 'La perdita per disadattamento è la potenza che non arriva al carico perché viene riflessa. Con un accordatore non si perde, ma la linea lavora di più.' },
    { en: 'SWR 2:1 reflects about 11 % of the power: a loss of about 0.5 dB.', it: 'Un ROS di 2:1 riflette circa l\'11 % della potenza: una perdita di circa 0,5 dB.' },
  ],
  render(body) {
    const q = [['swr', { en: 'SWR', it: 'ROS' }], ['rl', { en: 'Return loss (dB)', it: 'Return loss (dB)' }],
               ['g', { en: 'Reflection coefficient |Γ|', it: 'Coefficiente di riflessione |Γ|' }], ['pr', { en: 'Reflected power (%)', it: 'Potenza riflessa (%)' }]];
    calcForm(body, [
      { id: 'sw-val', label: { en: 'Value', it: 'Valore' }, value: 1.5 },
      { id: 'sw-q', label: { en: 'Quantity', it: 'Grandezza' }, value: 'swr', options: q },
    ], () => {
      const v = num('sw-val'), k = $('sw-q').value;
      const g = { swr: (v - 1) / (v + 1), rl: 10 ** (-v / 20), g: v, pr: Math.sqrt(v / 100) }[k];
      const bad = !(g >= 0 && g < 1);
      $('calc-out').innerHTML = bad ? `<p class="bad">${L({ en: 'Value out of range.', it: 'Valore fuori intervallo.' })}</p>` : table([
        [q[0][1], `${fix((1 + g) / (1 - g), 2)} : 1`], [q[1][1], `${fix(-20 * Math.log10(g), 1)} dB`],
        [q[2][1], fix(g, 3)], [q[3][1], `${fix(g * g * 100, 1)} %`],
        [{ en: 'Mismatch loss', it: 'Perdita per disadattamento' }, `${fix(-10 * Math.log10(1 - g * g), 2)} dB`]]);
    });
  },
});

// ================================================================ coaxial cable loss
tool({
  id: 'calc-coax', cat: 'calc',
  title: { en: 'Coaxial cable loss', it: 'Perdita di un cavo coassiale' },
  summary: { en: 'Loss of a cable at a frequency and length, from the value in its datasheet, and the power that reaches the antenna.',
             it: 'Perdita di un cavo a una frequenza e lunghezza, dal valore del suo datasheet, e la potenza che arriva all\'antenna.' },
  reading: [
    { en: 'Take the loss per 100 m at one frequency from the datasheet of your cable; the page scales it to the frequency you want.',
      it: 'Prendi dal datasheet del tuo cavo la perdita per 100 m a una frequenza; la pagina la porta alla frequenza che vuoi.' },
  ],
  limits: [
    { en: 'The scaling assumes the loss grows with the square root of the frequency (conductor loss). Close to the datasheet frequency it is good; far away, use the datasheet value at that frequency.',
      it: 'La conversione suppone che la perdita cresca con la radice quadrata della frequenza (perdita nei conduttori). Vicino alla frequenza del datasheet va bene; lontano, usa il valore del datasheet a quella frequenza.' },
    { en: 'The loss is for a matched line: with high SWR the real loss is higher.', it: 'La perdita è per una linea adattata: con ROS alto la perdita reale è maggiore.' },
  ],
  render(body) {
    calcForm(body, [
      { id: 'cx-ref', label: { en: 'Datasheet loss (dB/100 m)', it: 'Perdita da datasheet (dB/100 m)' }, value: 6.6 },
      { id: 'cx-fref', label: { en: 'at (MHz)', it: 'a (MHz)' }, value: 100 },
      { id: 'cx-f', label: { en: 'Frequency (MHz)', it: 'Frequenza (MHz)' }, value: 145 },
      { id: 'cx-len', label: { en: 'Length (m)', it: 'Lunghezza (m)' }, value: 20 },
      { id: 'cx-p', label: { en: 'Power in (W)', it: 'Potenza in ingresso (W)' }, value: 50 },
    ], () => {
      const per100 = num('cx-ref') * Math.sqrt(num('cx-f') / num('cx-fref'));
      const loss = per100 * num('cx-len') / 100, out = num('cx-p') * 10 ** (-loss / 10);
      $('calc-out').innerHTML = table([
        [{ en: 'Loss per 100 m at this frequency', it: 'Perdita per 100 m a questa frequenza' }, `${fix(per100, 2)} dB`],
        [{ en: 'Loss of the cable', it: 'Perdita del cavo' }, `${fix(loss, 2)} dB`],
        [{ en: 'Power at the far end', it: 'Potenza all\'altro capo' }, `${eng(out, 'W')} (${fix(out / num('cx-p') * 100, 0)} %)`],
        [{ en: 'Lost in the cable', it: 'Persa nel cavo' }, eng(num('cx-p') - out, 'W')]]);
    });
  },
});

// ================================================================ antenna and line lengths
tool({
  id: 'calc-lengths', cat: 'calc',
  title: { en: 'Antenna and line lengths', it: 'Lunghezze di antenne e linee' },
  summary: { en: 'Wavelength, dipole and vertical lengths, and electrical lengths of coaxial stubs.', it: 'Lunghezza d\'onda, lunghezze di dipoli e verticali, e lunghezze elettriche di spezzoni di coassiale.' },
  reading: [
    { en: 'The shortening factor of a wire antenna is usually 0.95-0.97: cut a little longer and trim while measuring.',
      it: 'Il fattore di accorciamento di un\'antenna a filo di solito è 0,95-0,97: taglia un po\' più lungo e accorcia misurando.' },
    { en: 'Coaxial stubs use the velocity factor of the cable (0.66 solid PE, about 0.8-0.85 foam): read it in the datasheet.',
      it: 'Gli spezzoni di coassiale usano il fattore di velocità del cavo (0,66 PE pieno, circa 0,8-0,85 espanso): leggilo nel datasheet.' },
  ],
  limits: [{ en: 'Real antennas depend on height, nearby objects and wire size: these are starting lengths.', it: 'Le antenne reali dipendono da altezza, oggetti vicini e diametro del filo: queste sono lunghezze di partenza.' }],
  render(body) {
    calcForm(body, [
      { id: 'ln-f', label: { en: 'Frequency (MHz)', it: 'Frequenza (MHz)' }, value: 14.15 },
      { id: 'ln-k', label: { en: 'Antenna shortening factor', it: 'Fattore di accorciamento antenna' }, value: 0.95 },
      { id: 'ln-vf', label: { en: 'Cable velocity factor', it: 'Fattore di velocità del cavo' }, value: 0.66 },
    ], () => {
      const lam = 299.792458 / num('ln-f'), k = num('ln-k'), vf = num('ln-vf');
      const m = v => `${fix(v, v < 1 ? 3 : 2)} m`;
      $('calc-out').innerHTML = table([
        [{ en: 'Wavelength in free space', it: 'Lunghezza d\'onda nello spazio libero' }, m(lam)],
        [{ en: 'Half-wave dipole, total', it: 'Dipolo a mezz\'onda, totale' }, m(lam / 2 * k)],
        [{ en: 'Half-wave dipole, each leg', it: 'Dipolo a mezz\'onda, ogni braccio' }, m(lam / 4 * k)],
        [{ en: 'Quarter-wave vertical', it: 'Verticale a quarto d\'onda' }, m(lam / 4 * k)],
        [{ en: '5/8 wave vertical', it: 'Verticale 5/8 d\'onda' }, m(lam * 5 / 8 * k)],
        [{ en: 'Coax λ/4 stub', it: 'Spezzone di coassiale λ/4' }, m(lam / 4 * vf)],
        [{ en: 'Coax λ/2 stub', it: 'Spezzone di coassiale λ/2' }, m(lam / 2 * vf)]]);
    });
  },
});

// ================================================================ harmonics
tool({
  id: 'calc-harmonics', cat: 'calc',
  title: { en: 'Harmonics of a frequency', it: 'Armoniche di una frequenza' },
  summary: { en: 'Where the harmonics of a frequency fall, in which amateur band, and which tinySA input sees them.',
             it: 'Dove cadono le armoniche di una frequenza, in quale banda radioamatoriale, e quale ingresso del tinySA le vede.' },
  reading: [{ en: 'Harmonics that fall in another amateur band are the ones other stations will notice first.', it: 'Le armoniche che cadono in un\'altra banda radioamatoriale sono quelle che le altre stazioni notano per prime.' }],
  render(body) {
    calcForm(body, [{ id: 'hm-f', label: { en: 'Frequency (MHz)', it: 'Frequenza (MHz)' }, value: 7.1 }], () => {
      const f = num('hm-f');
      let rows = '';
      for (let n = 2; n <= 10; n++) {
        const h = f * n, b = bandOf(h);
        const inp = h <= 350 ? 'LOW' : h <= 960 ? 'HIGH' : L({ en: 'out of range', it: 'fuori portata' });
        rows += `<tr><td>${n}</td><td class="num">${fix(h, 4)}</td><td>${b ? `<span class="warn">${b[0]}</span>` : ''}</td><td>${inp}</td></tr>`;
      }
      $('calc-out').innerHTML = `<table><tr><th>n</th><th>MHz</th><th>${L({ en: 'Amateur band', it: 'Banda radioamatoriale' })}</th><th>${L({ en: 'tinySA input', it: 'Ingresso tinySA' })}</th></tr>${rows}</table>`;
    });
  },
});
