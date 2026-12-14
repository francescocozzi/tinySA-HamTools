// The measurement log and the station details used in reports.
'use strict';

tool({
  id: 'log', cat: 'log',
  title: { en: 'Measurement log', it: 'Registro delle misure' },
  summary: { en: 'Every measurement saved with "Save to log", kept in this browser on this computer. Print the ones you need or export them all.',
             it: 'Tutte le misure salvate con "Salva nel registro", conservate in questo browser su questo computer. Stampa quelle che ti servono o esportale tutte.' },
  limits: [
    { en: 'The log lives in this browser: clearing the site data deletes it. Export it now and then as a backup.',
      it: 'Il registro sta in questo browser: cancellando i dati del sito si perde. Esportalo ogni tanto come copia di sicurezza.' },
  ],
  txt: {
    empty: { en: 'The log is empty.', it: 'Il registro è vuoto.' },
    printSel: { en: 'Print selected', it: 'Stampa selezionate' },
    export: { en: 'Export all (JSON)', it: 'Esporta tutto (JSON)' },
    import: { en: 'Import JSON', it: 'Importa JSON' },
    del: { en: 'Delete', it: 'Elimina' }, csv: { en: 'data (CSV)', it: 'dati (CSV)' },
    sure: { en: 'Delete this entry?', it: 'Eliminare questa misura?' },
    imported: { en: 'entries imported', it: 'misure importate' },
    all: { en: 'all', it: 'tutte' },
  },
  render(body) {
    const x = this.txt, list = Log.all().slice().reverse();
    let h = `<div class="card noprint"><div class="row">
      <label class="inline"><input type="checkbox" id="lg-all"><span>${L(x.all)}</span></label>
      <button class="b primary" id="lg-print">${L(x.printSel)}</button>
      <button class="b" id="lg-export">${L(x.export)}</button>
      <label class="b filebtn">${L(x.import)}<input type="file" id="lg-import" accept=".json,application/json" hidden></label>
      <span class="hint" id="lg-msg"></span></div></div>`;
    if (!list.length) h += `<p class="hint">${L(x.empty)}</p>`;
    for (const e of list) {
      const tl = Tools.find(t => t.id === e.tool);
      const st = e.station || {};
      h += `<div class="card log-entry" data-id="${e.id}">
        <div class="row noprint" style="margin:0"><label class="inline"><input type="checkbox" class="lg-sel"></label>
          <span class="grow"></span>
          ${e.csv ? `<button class="b small lg-csv">${L(x.csv)}</button>` : ''}
          <button class="b small lg-del">${L(x.del)}</button></div>
        <h3>${esc(e.title || (tl ? L(tl.title) : e.tool))}</h3>
        <p class="hint">${new Date(e.date).toLocaleString()}${st.call ? ' · ' + esc(st.call) : ''}${st.name ? ' · ' + esc(st.name) : ''}${st.qth ? ' · ' + esc(st.qth) : ''}</p>
        ${table((e.summary || []).map(([k, v]) => [esc(k), esc(v)]))}
        ${e.notes ? `<p>${esc(e.notes)}</p>` : ''}</div>`;
    }
    body.innerHTML = h;
    const entry = n => Log.all().find(e => e.id === n.closest('.log-entry').dataset.id);
    body.querySelectorAll('.lg-del').forEach(b => b.onclick = () => {
      if (confirm(L(x.sure))) { Log.remove(entry(b).id); App.show('log'); }
    });
    body.querySelectorAll('.lg-csv').forEach(b => b.onclick = () => {
      const e = entry(b); download(`tinysa-${e.tool}-${e.date.slice(0, 19).replace(/[:T]/g, '-')}.csv`, new Blob([e.csv], { type: 'text/csv' }));
    });
    $('lg-all').onchange = () => body.querySelectorAll('.lg-sel').forEach(c => c.checked = $('lg-all').checked);
    $('lg-print').onclick = () => {
      const sel = [...body.querySelectorAll('.log-entry')].filter(n => n.querySelector('.lg-sel').checked);
      body.querySelectorAll('.log-entry').forEach(n => n.classList.toggle('noprint', sel.length > 0 && !sel.includes(n)));
      window.print();
      body.querySelectorAll('.log-entry').forEach(n => n.classList.remove('noprint'));
    };
    $('lg-export').onclick = () => download(`tinysa-log-${stamp()}.json`, new Blob([JSON.stringify(Log.all(), null, 1)], { type: 'application/json' }));
    $('lg-import').onchange = async () => {
      const f = $('lg-import').files[0]; if (!f) return;
      try {
        const add = JSON.parse(await f.text()), have = Log.all(), ids = new Set(have.map(e => e.id));
        const fresh = add.filter(e => e && e.id && !ids.has(e.id));
        Log.put(have.concat(fresh).sort((a, b) => a.date < b.date ? -1 : 1));
        App.show('log');
        $('lg-msg').textContent = `${fresh.length} ${L(x.imported)}`;
      } catch (e) { $('lg-msg').textContent = e.message; }
    };
  },
});

tool({
  id: 'station', cat: 'log',
  title: { en: 'Station details', it: 'Dati della stazione' },
  summary: { en: 'Call sign, name and location printed on reports and saved with every measurement. Kept in this browser only.',
             it: 'Nominativo, nome e località stampati sui report e salvati con ogni misura. Restano solo in questo browser.' },
  render(body) {
    const s = Station.get();
    const f = [['call', { en: 'Call sign', it: 'Nominativo' }], ['name', { en: 'Name', it: 'Nome' }], ['qth', { en: 'Location (QTH)', it: 'Località (QTH)' }],
               ['equip', { en: 'Instrument and accessories', it: 'Strumento e accessori' }]];
    body.innerHTML = `<div class="card"><div class="row">${f.map(([k, l]) =>
      `<label class="grow"><span>${L(l)}</span><input type="text" id="st-${k}" value="${esc(s[k] || '')}"></label>`).join('')}</div>
      <p class="hint" id="st-msg"></p></div>`;
    f.forEach(([k]) => $('st-' + k).oninput = () => {
      const n = {}; f.forEach(([k]) => n[k] = $('st-' + k).value.trim()); Station.set(n);
      $('st-msg').textContent = L({ en: 'Saved.', it: 'Salvato.' });
    });
  },
});
