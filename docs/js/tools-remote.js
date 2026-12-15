// Instrument tools: remote control of the screen, firmware update over
// WebUSB with the DFU bootloader in the ROM of the STM32.
'use strict';

// ================================================================ remote control
const RC = { auto: true, busy: false, timer: 0 };
tool({
  id: 'remote', cat: 'dev',
  title: { en: 'Remote control', it: 'Telecomando' },
  summary: { en: 'The screen of the tinySA in the page: click on it as if you touched the instrument. Every menu and every feature of the firmware can be reached from the computer.',
             it: 'Lo schermo del tinySA nella pagina: cliccaci sopra come se toccassi lo strumento. Ogni menu e ogni funzione del firmware si raggiunge dal computer.' },
  needs: [{ en: 'The tinySA connected (Connect at the top).', it: 'Il tinySA collegato (Collega in alto).' }],
  steps: [
    { en: 'Click on the picture where you would touch the screen. Keep the button pressed for a long touch.', it: 'Clicca sull\'immagine dove toccheresti lo schermo. Tieni premuto per un tocco lungo.' },
    { en: 'The picture is read again after each click and, with Follow on, every 2 seconds.', it: 'L\'immagine viene riletta dopo ogni clic e, con Segui attivo, ogni 2 secondi.' },
  ],
  reading: [
    { en: 'The jog wheel has no remote command: everything it does can be done by touching the menus.', it: 'Il jog non ha un comando remoto: tutto quello che fa si ottiene toccando i menu.' },
  ],
  limits: [
    { en: 'Reading the screen takes about half a second over USB: the picture lags behind the instrument.', it: 'Leggere lo schermo richiede circa mezzo secondo via USB: l\'immagine è in ritardo rispetto allo strumento.' },
    { en: 'While Follow is on, the other pages of the companion wait for the reads: switch it off before measuring.', it: 'Con Segui attivo, le altre pagine della companion aspettano le letture: spegnilo prima di misurare.' },
  ],
  t: { follow: { en: 'Follow (every 2 s)', it: 'Segui (ogni 2 s)' }, refresh: { en: 'Read now', it: 'Leggi ora' }, hint: { en: 'Click to touch', it: 'Clicca per toccare' } },
  render(body) {
    const x = this.t;
    body.innerHTML = `<div class="card"><div class="row"><button class="b primary" id="rc-get">${L(x.refresh)}</button>
      <label class="inline"><input type="checkbox" id="rc-auto" ${RC.auto ? 'checked' : ''}><span>${L(x.follow)}</span></label>
      <button class="b" id="rc-save">${L(T.savePng)}</button><span class="hint" id="rc-msg">${L(x.hint)}</span></div>
      <canvas id="rc-screen" width="320" height="240" style="cursor:pointer" tabindex="0"></canvas></div>`;
    const c = $('rc-screen');
    const pos = e => { const r = c.getBoundingClientRect(); return [Math.max(0, Math.min(319, Math.round((e.clientX - r.left) * 320 / r.width))), Math.max(0, Math.min(239, Math.round((e.clientY - r.top) * 240 / r.height)))]; };
    let down = null;
    c.onpointerdown = e => { e.preventDefault(); down = pos(e); c.setPointerCapture(e.pointerId); this.touch('touch', down); };
    c.onpointerup = e => { if (!down) return; const p = down; down = null; this.touch('release', p).then(() => sleep(250)).then(() => this.grab()); };
    $('rc-get').onclick = () => this.grab();
    $('rc-save').onclick = () => c.toBlob(b => download(`tinysa-screen-${stamp()}.png`, b));
    $('rc-auto').onchange = () => { RC.auto = $('rc-auto').checked; this.loop(); };
    this.grab(); this.loop();
  },
  leave() { clearTimeout(RC.timer); RC.timer = 0; },
  loop() {
    clearTimeout(RC.timer);
    if (!RC.auto) return;
    RC.timer = setTimeout(async () => { if (!$('rc-screen')) return; await this.grab(); this.loop(); }, 2000);
  },
  async touch(kind, p) {
    try { await dev.cmd(`${kind} ${p[0]} ${p[1]}`, 5000); }
    catch (e) { if ($('rc-msg')) $('rc-msg').innerHTML = `<span class="bad">${esc(e.message)}</span>`; }
  },
  async grab() {
    if (RC.busy || !dev.port) { if (!dev.port && $('rc-msg')) $('rc-msg').textContent = L(T.needConnect); return; }
    RC.busy = true;
    try { drawScreen($('rc-screen'), await dev.capture(320, 240)); if ($('rc-msg')) $('rc-msg').textContent = L(this.t.hint); }
    catch (e) { if ($('rc-msg')) $('rc-msg').innerHTML = `<span class="bad">${esc(e.message)}</span>`; }
    finally { RC.busy = false; }
  },
});
// RGB565 big endian, as sent by the capture command
function drawScreen(c, px) {
  if (!c) return;
  const g = c.getContext('2d'), img = g.createImageData(320, 240);
  for (let i = 0, j = 0; i < px.length; i += 2, j += 4) {
    const v = (px[i] << 8) | px[i + 1], r = v >> 11, gg = (v >> 5) & 63, b = v & 31;
    img.data[j] = (r << 3) | (r >> 2); img.data[j + 1] = (gg << 2) | (gg >> 4); img.data[j + 2] = (b << 3) | (b >> 2); img.data[j + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}

// ================================================================ DFU (DfuSe, STM32 system bootloader)
const FLASH_BASE = 0x08000000, FW_MAX = 116 * 1024, FLASH_ALL = 128 * 1024, PAGE = 2048;
const DFU = { DNLOAD: 1, UPLOAD: 2, GETSTATUS: 3, CLRSTATUS: 4, ABORT: 6, ERROR: 10, IDLE: 2, DNBUSY: 4, DNIDLE: 5, UPIDLE: 9 };
class Dfu {
  constructor(d) { this.d = d; this.intf = 0; this.xfer = 1024; }
  async open() {
    await this.d.open();
    if (this.d.configuration === null) await this.d.selectConfiguration(1);
    await this.d.claimInterface(this.intf);
    await this.d.selectAlternateInterface(this.intf, 0);      // alt 0 = internal flash
    // the block size: DfuSe counts the address of block n as n * wTransferSize
    try {
      const r = await this.d.controlTransferIn({ requestType: 'standard', recipient: 'device', request: 6, value: 0x0200, index: 0 }, 255);
      const b = new Uint8Array(r.data.buffer, r.data.byteOffset, r.data.byteLength);
      for (let i = 0; i + 6 < b.length && b[i]; i += b[i]) if (b[i + 1] === 0x21) this.xfer = b[i + 5] | (b[i + 6] << 8);
    } catch (e) {}
    await this.idle();
  }
  async close() { try { await this.d.releaseInterface(this.intf); } catch (e) {} try { await this.d.close(); } catch (e) {} }
  setup(request, value = 0) { return { requestType: 'class', recipient: 'interface', request, value, index: this.intf }; }
  async status() {
    const r = await this.d.controlTransferIn(this.setup(DFU.GETSTATUS), 6);
    if (r.status !== 'ok') throw new Error(`DFU GETSTATUS: ${r.status}`);
    const v = r.data;
    return { status: v.getUint8(0), poll: v.getUint8(1) | (v.getUint8(2) << 8) | (v.getUint8(3) << 16), state: v.getUint8(4) };
  }
  async idle() {
    let s = await this.status();
    if (s.state === DFU.ERROR) { await this.d.controlTransferOut(this.setup(DFU.CLRSTATUS)); s = await this.status(); }
    if (s.state !== DFU.IDLE) { await this.d.controlTransferOut(this.setup(DFU.ABORT)); s = await this.status(); }
    if (s.state !== DFU.IDLE) throw new Error(`DFU state ${s.state}`);
  }
  // a download request, then status until it is done
  async dnload(value, data) {
    const o = await this.d.controlTransferOut(this.setup(DFU.DNLOAD, value), data);
    if (o.status !== 'ok') throw new Error(`DFU DNLOAD: ${o.status}`);
    let s;
    for (let n = 0; n < 200; n++) {
      s = await this.status();
      if (s.state !== DFU.DNBUSY) break;
      await sleep(Math.max(s.poll, 5));
    }
    if (s.status !== 0 || s.state !== DFU.DNIDLE) throw new Error(`DFU error: status ${s.status}, state ${s.state}`);
  }
  cmd(code, addr) { const b = new Uint8Array(5); b[0] = code; new DataView(b.buffer).setUint32(1, addr, true); return this.dnload(0, b); }
  setAddress(a) { return this.cmd(0x21, a); }
  erasePage(a) { return this.cmd(0x41, a); }
  async read(len, progress) {
    await this.idle(); await this.setAddress(FLASH_BASE); await this.idle();
    const out = new Uint8Array(len);
    for (let off = 0, n = 0; off < len; off += this.xfer, n++) {
      const r = await this.d.controlTransferIn(this.setup(DFU.UPLOAD, 2 + n), this.xfer);
      if (r.status !== 'ok') throw new Error(`DFU UPLOAD: ${r.status}`);
      out.set(new Uint8Array(r.data.buffer, r.data.byteOffset, Math.min(r.data.byteLength, len - off)), off);
      progress && progress(off + this.xfer, len);
    }
    await this.idle();
    return out;
  }
  async write(bin, progress) {
    await this.idle();
    const pages = Math.ceil(bin.length / PAGE);
    for (let p = 0; p < pages; p++) { await this.erasePage(FLASH_BASE + p * PAGE); progress && progress('erase', p + 1, pages); }
    for (let off = 0; off < bin.length; off += this.xfer) {
      await this.setAddress(FLASH_BASE + off);
      await this.dnload(2, bin.subarray(off, Math.min(bin.length, off + this.xfer)));
      progress && progress('write', Math.min(bin.length, off + this.xfer), bin.length);
    }
  }
  // set the start address, then an empty download: the bootloader starts the firmware
  async leave() {
    await this.idle(); await this.setAddress(FLASH_BASE);
    try { await this.d.controlTransferOut(this.setup(DFU.DNLOAD, 2), new Uint8Array(0)); await this.status(); } catch (e) {}
  }
}
// what makes a file plausible as tinySA basic firmware
function checkFirmware(b) {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength), sp = v.getUint32(0, true), rv = v.getUint32(4, true);
  if (b.length < 1024) return { en: 'File too small for a firmware.', it: 'File troppo piccolo per un firmware.' };
  if (b.length > FW_MAX) return { en: `File larger than ${FW_MAX} bytes: it would overwrite the settings and calibration.`, it: `File più grande di ${FW_MAX} byte: sovrascriverebbe impostazioni e calibrazione.` };
  if ((sp & 0xfff00000) !== 0x20000000 || sp > 0x20004000) return { en: 'The file does not start like an STM32F072 firmware (stack pointer).', it: 'Il file non inizia come un firmware per STM32F072 (stack pointer).' };
  if (rv < FLASH_BASE || rv >= FLASH_BASE + b.length || !(rv & 1)) return { en: 'The file does not start like an STM32F072 firmware (reset vector).', it: 'Il file non inizia come un firmware per STM32F072 (reset vector).' };
  return null;
}
async function sha256(b) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join(''); }

const FW = { bin: null, name: '', sha: '', manifest: null, busy: false };
tool({
  id: 'fw-update', cat: 'dev', experimental: true,
  title: { en: 'Firmware update', it: 'Aggiornamento firmware' },
  summary: { en: 'Write the tinySA HamTools firmware (or another .bin for the tinySA basic) from the browser, with the DFU bootloader of the instrument. A backup of the whole flash can be saved first.',
             it: 'Scrivi il firmware tinySA HamTools (o un altro .bin per il tinySA basic) dal browser, con il bootloader DFU dello strumento. Prima si può salvare un backup di tutta la flash.' },
  needs: [
    { en: 'Chrome, Edge or Opera on a computer (WebUSB). On Windows the DFU device may need the WinUSB driver (Zadig): not verified.', it: 'Chrome, Edge o Opera su un computer (WebUSB). Su Windows il dispositivo DFU può richiedere il driver WinUSB (Zadig): non verificato.' },
    { en: 'A good USB cable and the battery of the tinySA charged.', it: 'Un buon cavo USB e la batteria del tinySA carica.' },
  ],
  safety: [
    { en: 'Do not unplug the cable and do not switch the tinySA off while writing. If it happens, nothing is lost for good: the DFU bootloader is in the ROM of the processor and cannot be erased. Put the tinySA in DFU again and repeat.',
      it: 'Non staccare il cavo e non spegnere il tinySA durante la scrittura. Se succede, niente è perso per sempre: il bootloader DFU è nella ROM del processore e non si cancella. Rimetti il tinySA in DFU e ripeti.' },
    { en: 'Only for the tinySA basic (the first model, up to 960 MHz). The Ultra has another processor: this page refuses its files, but check anyway.', it: 'Solo per il tinySA basic (il primo modello, fino a 960 MHz). L\'Ultra ha un altro processore: questa pagina ne rifiuta i file, ma controlla comunque.' },
  ],
  steps: [
    { en: 'Choose the firmware: a published version, or a .bin file from your computer.', it: 'Scegli il firmware: una versione pubblicata, o un file .bin dal tuo computer.' },
    { en: 'Put the tinySA in DFU: with the tinySA connected press Enter DFU; otherwise CONFIG → MORE → DFU on the instrument, or switch it on holding the jog pressed. In DFU the screen stays dark.',
      it: 'Metti il tinySA in DFU: con il tinySA collegato premi Entra in DFU; altrimenti CONFIG → MORE → DFU sullo strumento, o accendilo tenendo premuto il jog. In DFU lo schermo resta scuro.' },
    { en: 'Press Choose the DFU device and pick "STM32 BOOTLOADER" (or "DFU in FS Mode").', it: 'Premi Scegli il dispositivo DFU e seleziona "STM32 BOOTLOADER" (o "DFU in FS Mode").' },
    { en: 'Optional but wise: Save a backup of the flash. Then press Write: the page erases only the firmware pages, writes, reads back to verify and restarts the tinySA.',
      it: 'Facoltativo ma prudente: Salva un backup della flash. Poi premi Scrivi: la pagina cancella solo le pagine del firmware, scrive, rilegge per verificare e riavvia il tinySA.' },
  ],
  reading: [
    { en: 'Settings, calibration and stored traces are kept: they are in the last pages of the flash, which are not erased.', it: 'Impostazioni, calibrazione e tracce salvate restano: sono nelle ultime pagine della flash, che non vengono cancellate.' },
    { en: 'The backup is the whole 128 KB flash, firmware and settings: written back with dfu-util it returns the tinySA exactly as it was.', it: 'Il backup è tutta la flash da 128 KB, firmware e impostazioni: riscritto con dfu-util riporta il tinySA esattamente com\'era.' },
  ],
  limits: [
    { en: 'The backup cannot be written back from this page (it would overwrite the settings with the old ones): use dfu-util, as in the README.', it: 'Il backup non si riscrive da questa pagina (sovrascriverebbe le impostazioni con quelle vecchie): usa dfu-util, come nel README.' },
    { en: 'Going from a much older firmware can reset the settings of the tinySA: then repeat touch calibration and LEVEL CAL.', it: 'Passando da un firmware molto più vecchio le impostazioni del tinySA possono azzerarsi: allora rifai la calibrazione del touch e la LEVEL CAL.' },
  ],
  t: {
    src: { en: '1. Firmware', it: '1. Firmware' }, file: { en: 'or a file', it: 'oppure un file' }, none: { en: 'No firmware chosen.', it: 'Nessun firmware scelto.' },
    known: { en: 'matches the published file', it: 'corrisponde al file pubblicato' }, unknown: { en: 'not a published file: check where it comes from', it: 'non è un file pubblicato: controlla da dove viene' },
    dfu: { en: '2. Enter DFU', it: '2. Entra in DFU' }, pick: { en: '3. Choose the DFU device', it: '3. Scegli il dispositivo DFU' },
    backup: { en: 'Save a backup of the flash', it: 'Salva un backup della flash' }, write: { en: '4. Write', it: '4. Scrivi' },
    noUsb: { en: 'This browser has no WebUSB: use Chrome, Edge or Opera.', it: 'Questo browser non ha WebUSB: usa Chrome, Edge o Opera.' },
    inDfu: { en: 'The tinySA restarts in DFU: the screen goes dark. Now choose the DFU device.', it: 'Il tinySA si riavvia in DFU: lo schermo si spegne. Ora scegli il dispositivo DFU.' },
    notConn: { en: 'Not connected: put the tinySA in DFU from its menu (CONFIG → MORE → DFU).', it: 'Non collegato: metti il tinySA in DFU dal suo menu (CONFIG → MORE → DFU).' },
    ready: { en: 'DFU device ready.', it: 'Dispositivo DFU pronto.' }, erase: { en: 'Erasing', it: 'Cancellazione' }, writing: { en: 'Writing', it: 'Scrittura' },
    verify: { en: 'Verifying', it: 'Verifica' }, reading: { en: 'Reading', it: 'Lettura' },
    done: { en: 'Written and verified. The tinySA restarts with the new firmware; connect it again with Connect.', it: 'Scritto e verificato. Il tinySA si riavvia con il nuovo firmware; ricollegalo con Collega.' },
    bad: { en: 'Verification failed: the flash does not match the file. Do not restart the tinySA: write again.', it: 'Verifica fallita: la flash non corrisponde al file. Non riavviare il tinySA: scrivi di nuovo.' },
    saved: { en: 'Backup saved', it: 'Backup salvato' },
  },
  async render(body) {
    const x = this.t;
    body.innerHTML = `<div class="card">${navigator.usb ? '' : `<p class="bad">${L(x.noUsb)}</p>`}
      <div class="row"><label><span>${L(x.src)}</span><select id="fw-sel"><option value="">—</option></select></label>
      <label><span>${L(x.file)}</span><input type="file" id="fw-file" accept=".bin"></label></div>
      <p id="fw-info" class="hint">${L(x.none)}</p>
      <div class="row"><button class="b" id="fw-dfu">${L(x.dfu)}</button><button class="b" id="fw-pick">${L(x.pick)}</button>
      <button class="b" id="fw-backup" disabled>${L(x.backup)}</button><button class="b primary" id="fw-write" disabled>${L(x.write)}</button></div>
      <progress id="fw-prog" max="1" value="0" style="width:100%"></progress><p id="fw-msg"></p></div>`;
    $('fw-file').onchange = async () => { const f = $('fw-file').files[0]; if (f) { $('fw-sel').value = ''; this.load(new Uint8Array(await f.arrayBuffer()), f.name); } };
    $('fw-sel').onchange = async () => {
      const m = FW.manifest && FW.manifest.files.find(f => f.file === $('fw-sel').value);
      if (!m) return;
      try { const r = await fetch(`firmware/${m.file}`); if (!r.ok) throw new Error(r.status); this.load(new Uint8Array(await r.arrayBuffer()), m.file); }
      catch (e) { this.msg(`<span class="bad">${esc(e.message)}</span>`); }
    };
    $('fw-dfu').onclick = () => this.enterDfu();
    $('fw-pick').onclick = () => this.pick();
    $('fw-backup').onclick = () => this.backup();
    $('fw-write').onclick = () => this.write();
    try {
      if (!FW.manifest) FW.manifest = await (await fetch('firmware/manifest.json')).json();
      $('fw-sel').innerHTML = '<option value="">—</option>' + FW.manifest.files.map(f => `<option value="${esc(f.file)}">${esc(`${FW.manifest.version} · ${f.lang}`)}</option>`).join('');
    } catch (e) { /* opened from disk: only local files */ }
    if (FW.bin) this.info();
    this.buttons();
  },
  msg(h) { if ($('fw-msg')) $('fw-msg').innerHTML = h; },
  prog(v, max) { const p = $('fw-prog'); if (p) { p.max = max; p.value = v; } },
  async load(bin, name) {
    const bad = checkFirmware(bin);
    FW.bin = bad ? null : bin; FW.name = name; FW.sha = await sha256(bin);
    if (bad) { $('fw-info').innerHTML = `<span class="bad">${esc(name)}: ${L(bad)}</span>`; this.buttons(); return; }
    this.info(); this.buttons();
  },
  info() {
    const x = this.t, pub = FW.manifest && FW.manifest.files.find(f => f.sha256 === FW.sha);
    $('fw-info').innerHTML = `<b>${esc(FW.name)}</b> · ${FW.bin.length} byte · SHA-256 <code>${FW.sha.slice(0, 16)}…</code> · ` +
      (pub ? `<span class="good">${L(x.known)} (${esc(FW.manifest.version)} ${esc(pub.lang)})</span>` : `<span class="warn">${L(x.unknown)}</span>`);
  },
  buttons() {
    const ok = !!(FW.dfu && !FW.busy);
    if ($('fw-backup')) { $('fw-backup').disabled = !ok; $('fw-write').disabled = !(ok && FW.bin); $('fw-pick').disabled = FW.busy; $('fw-dfu').disabled = FW.busy; }
  },
  async enterDfu() {
    if (!dev.port) { this.msg(L(this.t.notConn)); return; }
    await dev.run(async () => {
      if (dev.extGain) { try { await dev.cmdNow(`ext_gain ${dev.extGain}`); } catch (e) {} dev.extGain = 0; }
      dev.userClose = true;
      await dev.write('reset dfu\r');
      await sleep(400);
    });
    try { await dev.close(); } catch (e) {}
    App.disconnected();
    this.msg(L(this.t.inDfu));
  },
  async pick() {
    if (!navigator.usb) return this.msg(`<span class="bad">${L(this.t.noUsb)}</span>`);
    try {
      const d = await navigator.usb.requestDevice({ filters: [{ vendorId: 0x0483, productId: 0xdf11 }] });
      if (FW.dfu) await FW.dfu.close();
      FW.dfu = new Dfu(d); await FW.dfu.open();
      this.msg(`<span class="good">${L(this.t.ready)}</span> ${esc(d.productName || '')}`);
    } catch (e) { FW.dfu = null; this.msg(`<span class="bad">${esc(e.message)}</span>`); }
    this.buttons();
  },
  async busy(fn) {
    FW.busy = true; this.buttons();
    try { await fn(); } catch (e) { this.msg(`<span class="bad">${esc(e.message)}</span>`); }
    finally { FW.busy = false; this.buttons(); }
  },
  backup() {
    return this.busy(async () => {
      const x = this.t;
      const b = await FW.dfu.read(FLASH_ALL, (v, m) => { this.prog(v, m); this.msg(`${L(x.reading)} ${Math.min(v, m) >> 10} / ${m >> 10} KB`); });
      download(`tinysa-backup-${stamp()}.bin`, new Blob([b], { type: 'application/octet-stream' }));
      this.msg(`<span class="good">${L(x.saved)}</span> · SHA-256 <code>${(await sha256(b)).slice(0, 16)}…</code>`);
    });
  },
  write() {
    return this.busy(async () => {
      const x = this.t, bin = FW.bin;
      await FW.dfu.write(bin, (k, v, m) => { this.prog(v, m); this.msg(`${L(k === 'erase' ? x.erase : x.writing)} ${k === 'erase' ? `${v}/${m}` : `${v >> 10} / ${m >> 10} KB`}`); });
      const back = await FW.dfu.read(bin.length, (v, m) => { this.prog(v, m); this.msg(`${L(x.verify)} ${Math.min(v, m) >> 10} / ${m >> 10} KB`); });
      if (back.some((v, i) => v !== bin[i])) { this.msg(`<span class="bad">${L(x.bad)}</span>`); return; }
      await FW.dfu.leave(); await FW.dfu.close(); FW.dfu = null;
      this.msg(`<span class="good">${L(x.done)}</span>`);
    });
  },
});
