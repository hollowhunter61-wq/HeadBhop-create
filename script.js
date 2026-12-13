const canvas = document.getElementById('drawCanvas'), ctx = canvas.getContext('2d');
const statusDiv = document.getElementById('status'), chkWhite = document.getElementById('chkRemoveWhite');
const bgTol = document.getElementById('bgTol'), trashBin = document.getElementById('trashBin');
const bopStyleSelect = document.getElementById('bopStyle'), puppet = document.getElementById('puppet');
const stageBg = document.getElementById('stageBg'), btnPlayPause = document.getElementById('btnPlayPause');
const bgPlayer = document.getElementById('bgPlayer'), btnPauseAll = document.getElementById('btnPauseAll');
const petalsContainer = document.getElementById('petalsContainer');

let sourceImg = null, rigMode = 'simple', currentPart = 'head', pieceSize = 120, isAllPaused = false;
let polyPoints = new Array(), hoverPos = null, currentLang = 'es';
const cleanLayer = document.createElement('canvas');
cleanLayer.width = 800; cleanLayer.height = 800;

for (let i = 0; i < 22; i++) {
  const p = document.createElement('div');
  p.className = 'petal';
  p.style.left = (Math.random() * 100) + 'vw';
  p.style.animationDuration = (4 + Math.random() * 5) + 's';
  p.style.animationDelay = (-Math.random() * 6) + 's';
  petalsContainer.appendChild(p);
}

const defPos = {
  legs: { top: '185px', left: '65px' }, body: { top: '105px', left: '60px' },
  armL: { top: '110px', left: '20px' }, armR: { top: '110px', left: '135px' }, head: { top: '15px', left: '58px' }
};

const i18n = {
  es: {
    changePhoto: 'Cambiar Foto', addMusic: 'Poner Música', removeWhite: 'Quitar fondo blanco', tolerance: 'Tolerancia',
    settingsTitle: 'Ajustes', langLabel: 'Idioma:', themeLabel: 'Estilo UI:', step1: '1. Recortar punto por punto',
    clearAll: 'Limpiar todo', m2: 'Cabeza y Cuerpo', mSub: 'Cabeza + Cuerpo Sutil', mWhole: 'Cuerpo Entero',
    undoPt: '↩ Deshacer punto', cutPiece: '✂️ Cortar pieza', step2: '2. Escenario',
    baseBeat: 'Ritmo Base', speed: 'Vel', power: 'Fuerza', pieceSize: 'Tamaño:',
    pauseAll: '⏸ Pausar Anim.', resumeAll: '▶ Reanudar Anim.',
    parts: { head: 'Cabeza', body: 'Cuerpo', whole: 'Cuerpo Entero' }
  },
  en: {
    changePhoto: 'Change Photo', addMusic: 'Add Music', removeWhite: 'Remove white bg', tolerance: 'Tolerance',
    settingsTitle: 'Settings', langLabel: 'Language:', themeLabel: 'UI Style:', step1: '1. Point-to-point crop',
    clearAll: 'Clear all', m2: 'Head & Body', mSub: 'Head + Subtle Body', mWhole: 'Full Body',
    undoPt: '↩ Undo point', cutPiece: '✂️ Cut piece', step2: '2. Stage',
    baseBeat: 'Base Beat', speed: 'Speed', power: 'Power', pieceSize: 'Size:',
    pauseAll: '⏸ Pause Anim.', resumeAll: '▶ Resume Anim.',
    parts: { head: 'Head', body: 'Body', whole: 'Full Body' }
  },
  pt: {
    changePhoto: 'Mudar Foto', addMusic: 'Pôr Música', removeWhite: 'Tirar fundo branco', tolerance: 'Tolerância',
    settingsTitle: 'Configurações', langLabel: 'Idioma:', themeLabel: 'Estilo UI:', step1: '1. Recortar ponto a ponto',
    clearAll: 'Limpar tudo', m2: 'Cabeça e Corpo', mSub: 'Cabeça + Corpo Sutil', mWhole: 'Corpo Inteiro',
    undoPt: '↩ Desfazer ponto', cutPiece: '✂️ Cortar peça', step2: '2. Palco',
    baseBeat: 'Batida Base', speed: 'Vel', power: 'Força', pieceSize: 'Tamanho:',
    pauseAll: '⏸ Pausar Anim.', resumeAll: '▶ Retomar Anim.',
    parts: { head: 'Cabeça', body: 'Corpo', whole: 'Corpo Inteiro' }
  }
};

document.getElementById('modeFull')?.remove();
const btnWhole = document.createElement('button');
btnWhole.id = 'modeWhole'; btnWhole.setAttribute('data-i18n', 'mWhole');
btnWhole.textContent = i18n[currentLang].mWhole;
document.querySelector('.mode-toggle').appendChild(btnWhole);

function getPartsList(mode) {
  const p = i18n[currentLang].parts;
  if (mode === 'whole') return [{id:'body',label:p.whole}];
  return [{id:'head',label:p.head},{id:'body',label:p.body}];
}

function applyPuppetClasses() {
  puppet.className = 'puppet ' + bopStyleSelect.value +
    (rigMode === 'headSubtle' ? ' subtle-body' : '') +
    (rigMode === 'whole' ? ' whole-mode' : '') +
    (isAllPaused ? ' paused-all' : '');
}
applyPuppetClasses();
function prepareImage() {
  if (!sourceImg) return;
  const ratio = sourceImg.height / sourceImg.width;
  const hdW = 800, hdH = Math.round(hdW * Math.max(0.85, Math.min(1.32, ratio)));
  canvas.width = hdW; canvas.height = hdH; cleanLayer.width = hdW; cleanLayer.height = hdH;

  const cCtx = cleanLayer.getContext('2d');
  cCtx.imageSmoothingEnabled = true; cCtx.imageSmoothingQuality = 'high';
  cCtx.clearRect(0, 0, hdW, hdH);
  const s = Math.min(hdW / sourceImg.width, hdH / sourceImg.height);
  const w = sourceImg.width * s, h = sourceImg.height * s;
  cCtx.drawImage(sourceImg, (hdW - w) / 2, (hdH - h) / 2, w, h);

  if (chkWhite.checked) {
    const imgData = cCtx.getImageData(0, 0, hdW, hdH);
    const d = imgData.data, th = 255 - parseInt(bgTol.value, 10);
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] >= th && d[i + 1] >= th && d[i + 2] >= th) d[i + 3] = 0;
    }
    cCtx.putImageData(imgData, 0, 0);
  }
  redraw();
}

function redraw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(cleanLayer, 0, 0);
  if (polyPoints.length === 0) return;
  ctx.strokeStyle = '#00f0ff'; ctx.lineWidth = 4; ctx.beginPath();
  ctx.moveTo(polyPoints.at(0).x, polyPoints.at(0).y);
  for (let i = 1; i < polyPoints.length; i++) ctx.lineTo(polyPoints.at(i).x, polyPoints.at(i).y);
  if (hoverPos) ctx.lineTo(hoverPos.x, hoverPos.y);
  ctx.stroke();

  polyPoints.forEach((p, idx) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, idx === 0 ? 11 : 8, 0, Math.PI * 2);
    ctx.fillStyle = idx === 0 ? '#22c55e' : '#ff007f';
    ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke();
  });
}

function getPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
}

canvas.onmousemove = (e) => { if (!sourceImg || polyPoints.length === 0) return; hoverPos = getPos(e); redraw(); };
canvas.onclick = (e) => {
  if (!sourceImg) return;
  const pt = getPos(e);
  if (polyPoints.length >= 3 && Math.hypot(pt.x - polyPoints.at(0).x, pt.y - polyPoints.at(0).y) <= 24) { cutPolygon(); return; }
  polyPoints.push(pt); redraw();
};

document.getElementById('btnUndoPt').onclick = () => { polyPoints.pop(); redraw(); };
document.getElementById('btnClosePoly').onclick = cutPolygon;

function cutPolygon() {
  if (polyPoints.length < 3) return;
  let minX = canvas.width, minY = canvas.height, maxX = 0, maxY = 0;
  polyPoints.forEach(p => { if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x; if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y; });
  const w = Math.max(10, Math.ceil(maxX - minX)), h = Math.max(10, Math.ceil(maxY - minY));
  const cut = document.createElement('canvas'); cut.width = w; cut.height = h;
  const cCtx = cut.getContext('2d');
  cCtx.beginPath(); cCtx.moveTo(polyPoints.at(0).x - minX, polyPoints.at(0).y - minY);
  for (let i = 1; i < polyPoints.length; i++) cCtx.lineTo(polyPoints.at(i).x - minX, polyPoints.at(i).y - minY);
  cCtx.closePath(); cCtx.clip();
  cCtx.drawImage(cleanLayer, minX, minY, w, h, 0, 0, w, h);

  const wrap = document.getElementById('wrap-' + currentPart);
  if (rigMode === 'whole') { wrap.style.top = '55px'; wrap.style.left = '135px'; }
  else { wrap.style.top = defPos[currentPart].top; wrap.style.left = defPos[currentPart].left; }
  document.getElementById('p-' + currentPart).src = cut.toDataURL('image/png');
  document.getElementById('btn-' + currentPart)?.classList.add('done');
  polyPoints = new Array(); hoverPos = null; redraw();

  const list = getPartsList(rigMode), idx = list.findIndex(p => p.id === currentPart);
  if (idx !== -1 && idx + 1 < list.length) selectPart(list.at(idx + 1).id, list.at(idx + 1).label);
}

function isOverTrash(x, y) { const r = trashBin.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; }

document.querySelectorAll('.piece').forEach(el => {
  let drag = false, ox = 0, oy = 0, tDrag = false, tox = 0, toy = 0;
  el.onmousedown = (e) => { drag = true; ox = e.clientX - el.offsetLeft; oy = e.clientY - el.offsetTop; };
  window.addEventListener('mousemove', (e) => { if (!drag) return; el.style.left = (e.clientX - ox) + 'px'; el.style.top = (e.clientY - oy) + 'px'; trashBin.classList.toggle('hover', isOverTrash(e.clientX, e.clientY)); });
  window.addEventListener('mouseup', (e) => {
    if (!drag) return; drag = false; trashBin.classList.remove('hover');
    if (isOverTrash(e.clientX, e.clientY)) {
      const id = el.getAttribute('data-part');
      document.getElementById('p-' + id).removeAttribute('src'); document.getElementById('btn-' + id)?.classList.remove('done');
      el.style.top = defPos[id].top; el.style.left = defPos[id].left;
    }
  });
  el.addEventListener('touchstart', (e) => { const t = e.touches.item(0); if (!t) return; tDrag = true; tox = t.clientX - el.offsetLeft; toy = t.clientY - el.offsetTop; e.preventDefault(); }, { passive: false });
  window.addEventListener('touchmove', (e) => { if (!tDrag) return; const t = e.touches.item(0); if (!t) return; el.style.left = (t.clientX - tox) + 'px'; el.style.top = (t.clientY - toy) + 'px'; trashBin.classList.toggle('hover', isOverTrash(t.clientX, t.clientY)); e.preventDefault(); }, { passive: false });
  window.addEventListener('touchend', (e) => {
    if (!tDrag) return; tDrag = false; const t = e.changedTouches.item(0); trashBin.classList.remove('hover');
    if (t && isOverTrash(t.clientX, t.clientY)) {
      const id = el.getAttribute('data-part');
      document.getElementById('p-' + id).removeAttribute('src'); document.getElementById('btn-' + id)?.classList.remove('done');
      el.style.top = defPos[id].top; el.style.left = defPos[id].left;
    }
  });
});

document.getElementById('bgSelect').onchange = (e) => { stageBg.style.backgroundImage = ''; stageBg.className = 'stage-bg bg-' + e.target.value; };
document.getElementById('bgFileInput').onchange = (e) => {
  const f = e.target.files.item(0); if (!f) return;
  const r = new FileReader(); r.onload = (ev) => { stageBg.className = 'stage-bg'; stageBg.style.backgroundImage = 'url(' + ev.target.result + ')'; };
  r.readAsDataURL(f);
};

btnPauseAll.onclick = () => {
  isAllPaused = !isAllPaused; btnPauseAll.classList.toggle('paused', isAllPaused);
  btnPauseAll.textContent = isAllPaused ? i18n[currentLang].resumeAll : i18n[currentLang].pauseAll;
  applyPuppetClasses();
};

document.getElementById('btnScaleUp').onclick = () => { pieceSize = Math.min(200, pieceSize + 15); puppet.style.setProperty('--pSize', pieceSize + 'px'); };
document.getElementById('btnScaleDown').onclick = () => { pieceSize = Math.max(60, pieceSize - 15); puppet.style.setProperty('--pSize', pieceSize + 'px'); };

function setRigMode(m) {
  rigMode = m;
  document.getElementById('modeSimple').classList.toggle('active', m === 'simple');
  document.getElementById('modeHeadSubtle').classList.toggle('active', m === 'headSubtle');
  btnWhole.classList.toggle('active', m === 'whole');
  document.getElementById('wrap-head').style.display = m === 'whole' ? 'none' : 'block';
  ['wrap-armL','wrap-armR','wrap-legs'].forEach(id => document.getElementById(id).style.display = 'none');
  if (m === 'whole') { const b = document.getElementById('wrap-body'); b.style.top = '55px'; b.style.left = '135px'; }
  applyPuppetClasses(); renderButtons();
}

function renderButtons() {
  const c = document.getElementById('partButtons'); c.innerHTML = '';
  const locksDiv = document.getElementById('partLocks'); locksDiv.innerHTML = '';
  getPartsList(rigMode).forEach((p, i) => {
    const b = document.createElement('button');
    b.className = 'part-btn' + (p.id === currentPart ? ' active' : '');
    b.id = 'btn-' + p.id; b.textContent = p.label; b.onclick = () => selectPart(p.id, p.label); c.appendChild(b);

    const lb = document.createElement('button'), wrapEl = document.getElementById('wrap-' + p.id);
    const isLocked = wrapEl.classList.contains('paused-part');
    lb.className = 'lock-btn' + (isLocked ? ' locked' : '');
    lb.textContent = (isLocked ? '🔒 ' : '🔓 ') + p.label;
    lb.onclick = () => {
      wrapEl.classList.toggle('paused-part');
      const nowLocked = wrapEl.classList.contains('paused-part');
      lb.classList.toggle('locked', nowLocked); lb.textContent = (nowLocked ? '🔒 ' : '🔓 ') + p.label;
    };
    locksDiv.appendChild(lb);
    if (i === 0) selectPart(p.id, p.label);
  });
}

function selectPart(id, label) {
  currentPart = id; polyPoints = new Array(); hoverPos = null; redraw();
  document.querySelectorAll('.part-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('btn-' + id)?.classList.add('active');
  statusDiv.innerHTML = '✂️ <b>' + label + '</b>';
}

function resetAllParts() {
  ['head','body','armL','armR','legs'].forEach(id => {
    document.getElementById('p-' + id).removeAttribute('src');
    const w = document.getElementById('wrap-' + id); w.classList.remove('paused-part');
    w.style.top = defPos[id].top; w.style.left = defPos[id].left;
  });
  document.querySelectorAll('.part-btn').forEach(b => b.classList.remove('done'));
  sourceImg = null; canvas.width = 800; canvas.height = 800; cleanLayer.width = 800; cleanLayer.height = 800;
  ctx.clearRect(0, 0, canvas.width, canvas.height); renderButtons();
}
document.getElementById('btnSettings').onclick = () => document.getElementById('settingsModal').classList.remove('hidden');
document.getElementById('btnCloseSettings').onclick = () => document.getElementById('settingsModal').classList.add('hidden');
const themeSel = document.getElementById('themeSelect');
themeSel.onchange = (e) => { document.body.className = e.target.value; localStorage.setItem('hb_saved_theme', e.target.value); };

const langSel = document.getElementById('langSelect');
function applyLang(lang) {
  currentLang = lang;
  document.querySelectorAll('[data-i18n]').forEach(el => { const k = el.getAttribute('data-i18n'); if (i18n[currentLang][k]) el.textContent = i18n[currentLang][k]; });
  btnPauseAll.textContent = isAllPaused ? i18n[currentLang].resumeAll : i18n[currentLang].pauseAll;
  renderButtons();
}
langSel.onchange = (e) => { applyLang(e.target.value); localStorage.setItem('hb_saved_lang', e.target.value); };

document.getElementById('fileInput').onchange = (e) => {
  const f = e.target.files.item(0); if (!f) return;
  const r = new FileReader(); r.onload = (ev) => { const img = new Image(); img.onload = () => { resetAllParts(); sourceImg = img; prepareImage(); }; img.src = ev.target.result; };
  r.readAsDataURL(f);
};

chkWhite.onchange = prepareImage; bgTol.oninput = prepareImage;
document.getElementById('modeSimple').onclick = () => setRigMode('simple');
document.getElementById('modeHeadSubtle').onclick = () => setRigMode('headSubtle');
btnWhole.onclick = () => setRigMode('whole');
document.getElementById('btnReset').onclick = resetAllParts;
bopStyleSelect.onchange = applyPuppetClasses;
document.getElementById('speedRange').oninput = (e) => puppet.style.setProperty('--spd', e.target.value + 's');
document.getElementById('powerRange').oninput = (e) => puppet.style.setProperty('--pwr', e.target.value);

let audioCtx = null, beatInt = null, playingKick = false;
document.getElementById('musicInput').onchange = (e) => {
  const file = e.target.files.item(0); if (!file) return;
  if (playingKick) { clearInterval(beatInt); playingKick = false; }
  const reader = new FileReader();
  reader.onload = (ev) => {
    bgPlayer.src = ev.target.result; bgPlayer.volume = 1.0;
    bgPlayer.play().then(() => { btnPlayPause.style.display = 'inline-block'; btnPlayPause.textContent = '⏸'; })
    .catch(() => { btnPlayPause.style.display = 'inline-block'; btnPlayPause.textContent = '▶'; });
  };
  reader.readAsDataURL(file);
};

btnPlayPause.onclick = () => { if (!bgPlayer.src) return; if (bgPlayer.paused) { bgPlayer.play(); btnPlayPause.textContent = '⏸'; } else { bgPlayer.pause(); btnPlayPause.textContent = '▶'; } };
document.getElementById('beatBtn').onclick = () => {
  if (playingKick) { clearInterval(beatInt); playingKick = false; return; }
  bgPlayer.pause(); if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  playingKick = true;
  const kick = () => {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.setValueAtTime(140, audioCtx.currentTime); o.frequency.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
    g.gain.setValueAtTime(0.5, audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
    o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.2);
  };
  kick(); beatInt = setInterval(kick, parseFloat(document.getElementById('speedRange').value) * 1000);
};

const lobbyWrap = document.createElement('div'); lobbyWrap.style.cssText = 'display:flex; align-items:center; gap:4px;';
const lobbySelect = document.createElement('select');
lobbySelect.innerHTML = '<option value="off">🔇 Elevador: Off</option><option value="bossa">🎹 Lobby Bossa</option><option value="jazz">🎷 Ascensor Jazz</option><option value="chill">☁️ Sala Chill</option>';
const btnLobbyPause = document.createElement('button'); btnLobbyPause.className = 'btn-mini'; btnLobbyPause.textContent = '⏸'; btnLobbyPause.style.display = 'none';
lobbyWrap.appendChild(lobbySelect); lobbyWrap.appendChild(btnLobbyPause);
document.querySelector('.music-btn').parentNode.insertBefore(lobbyWrap, document.querySelector('.music-btn'));

let lobbyTimer = null, lobbyStep = 0, isLobbyPaused = false;
function stopLobbyMusic() { if (lobbyTimer) { clearInterval(lobbyTimer); lobbyTimer = null; } lobbySelect.value = 'off'; isLobbyPaused = false; btnLobbyPause.style.display = 'none'; }
function playLobbyNote(freq, dur, type = 'sine', vol = 0.08) {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const now = audioCtx.currentTime, osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now); gain.gain.exponentialRampToValueAtTime(vol, now + 0.04); gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain); gain.connect(audioCtx.destination); osc.start(now); osc.stop(now + dur + 0.05);
}
const lobbyTracks = {
  bossa: { tempo: 210, wave: 'sine', melody: [523.3,0,493.9,440,392,0,329.6,0,349.2,0,440,523.3,493.9,0,392,0,329.6,0,293.7,261.6,293.7,0,349.2,0,392,0,493.9,587.3,523.3,0,0,0], bass: [130.8,0,196,130.8,164.8,0,246.9,0,174.6,0,261.6,174.6,196,0,293.7,0,146.8,0,220,146.8,196,0,293.7,0,130.8,0,196,0,130.8,0,0,0] },
  jazz: { tempo: 185, wave: 'triangle', melody: [220,0,261.6,293.7,311.1,329.6,0,392,440,0,392,329.6,293.7,261.6,220,0,196,0,220,261.6,293.7,0,329.6,0,392,329.6,293.7,261.6,220,0,0,0], bass: [110,110,0,130.8,146.8,0,164.8,0,110,0,164.8,0,146.8,0,130.8,0,98,98,0,123.5,146.8,0,174.6,0,164.8,0,196,0,110,0,0,0] },
  chill: { tempo: 380, wave: 'sine', melody: [784,0,0,659.3,587.3,0,523.3,0,659.3,0,0,0,493.9,0,523.3,0,587.3,0,0,493.9,440,0,392,0,440,0,0,0,0,0,523.3,0], bass: [130.8,0,0,0,196,0,0,0,110,0,0,0,164.8,0,0,0,87.3,0,0,0,130.8,0,0,0,98,0,0,0,146.8,0,0,0] },
  xmas: { tempo: 195, wave: 'triangle', melody: [196,0,329.6,0,293.7,0,261.6,0,196,0,0,0,0,0,196,196,196,0,329.6,0,293.7,0,261.6,0,220,0,0,0,0,0,0,0,220,0,349.2,0,329.6,0,293.7,0,246.9,0,0,0,0,0,0,0,392,0,392,0,349.2,0,293.7,0,329.6,0,0,0,0,0,0,0,329.6,0,329.6,0,329.6,0,0,0,329.6,0,329.6,0,329.6,0,0,0,329.6,0,392,0,261.6,0,293.7,0,329.6,0,0,0,0,0,0,0,349.2,0,349.2,0,349.2,0,349.2,0,349.2,0,329.6,0,329.6,0,329.6,329.6,392,0,392,0,349.2,0,293.7,0,261.6,0,0,0,0,0,0,0], bass: [130.8,0,196,0,130.8,0,196,0,130.8,0,196,0,130.8,0,196,0,130.8,0,196,0,130.8,0,196,0,174.6,0,261.6,0,174.6,0,261.6,0,174.6,0,261.6,0,174.6,0,261.6,0,196,0,293.7,0,196,0,293.7,0,196,0,293.7,0,196,0,293.7,0,130.8,0,196,0,130.8,0,196,0,130.8,0,196,0,130.8,0,196,0,130.8,0,196,0,130.8,0,196,0,130.8,0,196,0,130.8,0,196,0,130.8,0,196,0,130.8,0,196,0,174.6,0,261.6,0,174.6,0,261.6,0,130.8,0,196,0,130.8,0,196,0,196,0,293.7,0,196,0,293.7,0,130.8,0,196,0,130.8,0,0,0] }
};

function startLobbyLoop() {
  if (lobbyTimer) { clearInterval(lobbyTimer); lobbyTimer = null; }
  const mode = lobbySelect.value; if (mode === 'off') return;
  bgPlayer.pause(); btnPlayPause.style.display = 'none';
  if (playingKick) { clearInterval(beatInt); playingKick = false; }
  lobbyStep = 0; const track = lobbyTracks[mode];
  const tick = () => {
    const idx = lobbyStep % track.melody.length;
    if (track.melody[idx] > 0) playLobbyNote(track.melody[idx], 0.35, track.wave, 0.09);
    if (track.bass[idx] > 0) playLobbyNote(track.bass[idx], 0.32, 'triangle', 0.07);
    lobbyStep++;
  };
  tick(); lobbyTimer = setInterval(tick, track.tempo);
}

lobbySelect.onchange = () => { isLobbyPaused = false; btnLobbyPause.textContent = '⏸'; btnLobbyPause.style.display = lobbySelect.value === 'off' ? 'none' : 'inline-block'; startLobbyLoop(); };
btnLobbyPause.onclick = () => { if (lobbySelect.value === 'off') return; if (!isLobbyPaused) { isLobbyPaused = true; clearInterval(lobbyTimer); lobbyTimer = null; btnLobbyPause.textContent = '▶'; } else { isLobbyPaused = false; btnLobbyPause.textContent = '⏸'; startLobbyLoop(); } };
document.getElementById('musicInput').addEventListener('click', stopLobbyMusic);
document.getElementById('beatBtn').addEventListener('click', stopLobbyMusic);

let hbDownloads = parseInt(localStorage.getItem('hb_xmas_count') || '0', 10);
const snowContainer = document.createElement('div'); snowContainer.className = 'snow-layer'; document.body.appendChild(snowContainer);
for (let i = 0; i < 35; i++) {
  const sf = document.createElement('div'); sf.className = 'snowflake'; sf.textContent = i % 2 === 0 ? '❄' : '❅';
  sf.style.left = (Math.random() * 100) + 'vw'; sf.style.fontSize = (10 + Math.random() * 12) + 'px';
  sf.style.animationDuration = (3.5 + Math.random() * 5) + 's'; sf.style.animationDelay = (-Math.random() * 5) + 's';
  snowContainer.appendChild(sf);
}
window.addEventListener('click', (e) => {
  if (!document.body.classList.contains('theme-xmas')) return;
  for (let i = 0; i < 6; i++) {
    const p = document.createElement('div'); p.className = 'click-flake'; p.textContent = '❄';
    p.style.left = e.clientX + 'px'; p.style.top = e.clientY + 'px';
    const angle = (Math.PI * 2 * i) / 6;
    p.style.setProperty('--tx', Math.cos(angle) * 45 + 'px'); p.style.setProperty('--ty', Math.sin(angle) * 45 + 'px');
    document.body.appendChild(p); setTimeout(() => p.remove(), 850);
  }
});

const optXmasTheme = document.createElement('option'); optXmasTheme.value = 'theme-xmas'; themeSel.appendChild(optXmasTheme);
const optXmasMusic = document.createElement('option'); optXmasMusic.value = 'xmas'; lobbySelect.appendChild(optXmasMusic);
function updateXmasLockStatus() {
  const unlocked = hbDownloads >= 3;
  optXmasTheme.disabled = !unlocked; optXmasTheme.textContent = unlocked ? '🎄 Navidad (¡Desbloqueado!)' : `🔒 Navidad (${hbDownloads}/3 Headbops)`;
  optXmasMusic.disabled = !unlocked; optXmasMusic.textContent = unlocked ? '🎅 Villancico Elevador' : `🔒 Villancico (${hbDownloads}/3 Headbops)`;
}
updateXmasLockStatus();

const btnRec = document.createElement('button'); btnRec.className = 'btn-cut'; btnRec.textContent = '🎬 Descargar Headbop';
document.querySelector('.bar').appendChild(btnRec);
btnRec.onclick = () => {
  if (hbDownloads < 3) { hbDownloads++; localStorage.setItem('hb_xmas_count', hbDownloads); updateXmasLockStatus(); }
  if (btnRec.dataset.recording === '1') return;
  btnRec.dataset.recording = '1'; btnRec.textContent = '🔴 Grabando (3s)...';
  const recCanvas = document.createElement('canvas'); recCanvas.width = 395; recCanvas.height = 290;
  const rCtx = recCanvas.getContext('2d'), stream = recCanvas.captureStream(60);
  const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' }), chunks = new Array();
  recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
  recorder.onstop = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
    a.download = 'headbop_chroma.webm'; a.click(); btnRec.dataset.recording = '0'; btnRec.textContent = '🎬 Descargar Headbop';
  };
  const pieceIds = ['legs', 'body', 'armL', 'armR', 'head']; let active = true; recorder.start();
  function renderFrame() {
    if (!active) return;
    rCtx.fillStyle = '#00b140'; rCtx.fillRect(0, 0, recCanvas.width, recCanvas.height);
    pieceIds.forEach(id => {
      const wrap = document.getElementById('wrap-' + id), img = document.getElementById('p-' + id);
      if (!wrap || !img || !img.src || wrap.style.display === 'none') return;
      const style = window.getComputedStyle(wrap), left = parseFloat(wrap.style.left) || 0, top = parseFloat(wrap.style.top) || 0;
      const w = img.offsetWidth, h = img.offsetHeight; if (w === 0 || h === 0) return;
      rCtx.save(); const orig = style.transformOrigin.split(' ');
      const ox = parseFloat(orig.at(0)) || w / 2, oy = parseFloat(orig.at(1)) || h / 2;
      rCtx.translate(left + ox, top + oy);
      if (style.transform && style.transform !== 'none') { const m = new DOMMatrix(style.transform); rCtx.transform(m.a, m.b, m.c, m.d, m.e, m.f); }
      rCtx.drawImage(img, -ox, -oy, w, h); rCtx.restore();
    });
    requestAnimationFrame(renderFrame);
  }
  renderFrame(); setTimeout(() => { active = false; recorder.stop(); }, 3200);
};

const savedTheme = localStorage.getItem('hb_saved_theme');
if (savedTheme && (savedTheme !== 'theme-xmas' || hbDownloads >= 3)) { document.body.className = savedTheme; themeSel.value = savedTheme; }
const savedLang = localStorage.getItem('hb_saved_lang');
if (savedLang && i18n[savedLang]) { langSel.value = savedLang; applyLang(savedLang); }

setRigMode('simple');
// Selector de Cursores Personalizados con Estelas dentro de Ajustes (⚙️)
(function() {
  const modalCard = document.querySelector('.modal-card');
  const creditsBox = document.querySelector('.credits-box');

  const row = document.createElement('div');
  row.className = 'setting-item';
  row.innerHTML = `
    <label>🖱️ Cursor:</label>
    <select id="cursorSelect">
      <option value="default">Normal</option>
      <option value="santa">🎅 Gorrito Navidad (Nieve)</option>
      <option value="magic">✨ Varita Mágica</option>
      <option value="cat">🐱 Gatito Neón</option>
    </select>
  `;
  modalCard.insertBefore(row, creditsBox);

  const cursorSel = document.getElementById('cursorSelect');

  const cursorsSVG = {
    default: 'auto',
    santa: `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://w3.org" width="32" height="32" viewBox="0 0 32 32"><polygon points="4,4 12,24 16,17 24,15" fill="#fff" stroke="#1e293b" stroke-width="2"/><path d="M5,11 Q14,1 24,12 L19,14 Z" fill="#dc2626"/><circle cx="25" cy="12" r="3" fill="#fff"/><rect x="4" y="9" width="16" height="4" rx="2" fill="#fff"/></svg>')}") 4 4, auto`,
    magic: `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://w3.org" width="32" height="32" viewBox="0 0 32 32"><line x1="6" y1="26" x2="22" y2="10" stroke="#facc15" stroke-width="4" stroke-linecap="round"/><polygon points="24,4 26,9 31,9 27,12 28,17 24,14 20,17 21,12 17,9 22,9" fill="#00f0ff"/></svg>')}") 24 8, auto`,
    cat: `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://w3.org" width="32" height="32" viewBox="0 0 32 32"><polygon points="6,14 4,4 13,9" fill="#1e2436" stroke="#00f0ff" stroke-width="2"/><polygon points="26,14 28,4 19,9" fill="#1e2436" stroke="#00f0ff" stroke-width="2"/><circle cx="16" cy="18" r="11" fill="#1e2436" stroke="#00f0ff" stroke-width="2"/><circle cx="12" cy="17" r="2" fill="#00f0ff"/><circle cx="20" cy="17" r="2" fill="#00f0ff"/><polygon points="14,21 18,21 16,23" fill="#ff007f"/></svg>')}") 16 16, auto`
  };

  let activeCursor = localStorage.getItem('hb_saved_cursor') || 'default';
  function applyCursor(val) {
    activeCursor = val;
    document.body.style.cursor = cursorsSVG[val] || 'auto';
    localStorage.setItem('hb_saved_cursor', val);
  }

  cursorSel.value = activeCursor;
  applyCursor(activeCursor);
  cursorSel.onchange = (e) => applyCursor(e.target.value);

  let lastTrail = 0;
  window.addEventListener('mousemove', (e) => {
    if (activeCursor === 'default') return;
    const now = Date.now();
    if (now - lastTrail < 45) return;
    lastTrail = now;

    const el = document.createElement('div');
    el.className = 'cursor-trail';
    if (activeCursor === 'santa') { el.textContent = '❄'; el.style.color = '#ffffff'; el.style.textShadow = '0 0 6px #38bdf8'; }
    else if (activeCursor === 'magic') { el.textContent = '✨'; }
    else if (activeCursor === 'cat') { el.textContent = '🐾'; el.style.color = '#00f0ff'; }

    el.style.left = (e.clientX + (Math.random() * 14 - 7)) + 'px';
    el.style.top = (e.clientY + (Math.random() * 14 - 7)) + 'px';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 800);
  });
})();
// Dibujar los cursores en PNG real (32x32) para que el navegador los muestre siempre
(function() {
  function makeCursorPNG(drawFn, hx, hy) {
    const c = document.createElement('canvas');
    c.width = 32; c.height = 32;
    drawFn(c.getContext('2d'));
    return `url("${c.toDataURL('image/png')}") ${hx} ${hy}, auto`;
  }

  const pngCursors = {
    default: 'auto',
    santa: makeCursorPNG((x) => {
      // Flecha blanca
      x.fillStyle = '#ffffff'; x.strokeStyle = '#0f172a'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(4, 4); x.lineTo(12, 26); x.lineTo(16, 18); x.lineTo(25, 16); x.closePath();
      x.fill(); x.stroke();
      // Gorrito rojo arriba de la flecha
      x.fillStyle = '#dc2626';
      x.beginPath(); x.moveTo(3, 10); x.quadraticCurveTo(13, 0, 23, 11); x.lineTo(17, 13); x.closePath(); x.fill();
      x.fillStyle = '#ffffff';
      x.fillRect(2, 8, 16, 4);
      x.beginPath(); x.arc(24, 11, 3, 0, Math.PI * 2); x.fill();
    }, 4, 4),

    magic: makeCursorPNG((x) => {
      x.strokeStyle = '#facc15'; x.lineWidth = 4; x.lineCap = 'round';
      x.beginPath(); x.moveTo(5, 27); x.lineTo(21, 11); x.stroke();
      x.fillStyle = '#00f0ff';
      x.beginPath(); x.arc(23, 9, 5, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#ffffff';
      x.beginPath(); x.arc(23, 9, 2, 0, Math.PI * 2); x.fill();
    }, 23, 9),

    cat: makeCursorPNG((x) => {
      x.fillStyle = '#1e2436'; x.strokeStyle = '#00f0ff'; x.lineWidth = 2;
      x.beginPath(); x.moveTo(6, 14); x.lineTo(4, 4); x.lineTo(13, 9); x.closePath(); x.fill(); x.stroke();
      x.beginPath(); x.moveTo(26, 14); x.lineTo(28, 4); x.lineTo(19, 9); x.closePath(); x.fill(); x.stroke();
      x.beginPath(); x.arc(16, 18, 11, 0, Math.PI * 2); x.fill(); x.stroke();
      x.fillStyle = '#00f0ff';
      x.beginPath(); x.arc(12, 17, 2, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.arc(20, 17, 2, 0, Math.PI * 2); x.fill();
      x.fillStyle = '#ff007f';
      x.beginPath(); x.moveTo(14, 21); x.lineTo(18, 21); x.lineTo(16, 23); x.closePath(); x.fill();
    }, 16, 16)
  };

  const sel = document.getElementById('cursorSelect');
  if (!sel) return;

  function setRealCursor(val) {
    const cur = pngCursors[val] || 'auto';
    document.body.style.cursor = cur;
    document.documentElement.style.cursor = cur;
    localStorage.setItem('hb_saved_cursor', val);
  }

  setRealCursor(sel.value);
  sel.addEventListener('change', (e) => setRealCursor(e.target.value));
})();
// Cursor flotante personalizado (100% infalible sobre cualquier botón o lienzo)
(function() {
  const customPointer = document.createElement('div');
  customPointer.style.cssText = 'position:fixed; top:0; left:0; pointer-events:none; z-index:999999; font-size:24px; transform:translate(-4px, -4px); display:none; filter:drop-shadow(0 2px 4px rgba(0,0,0,0.6));';
  document.body.appendChild(customPointer);

  const styleTag = document.createElement('style');
  document.head.appendChild(styleTag);

  const pointerIcons = {
    default: '',
    santa: '🎅',
    magic: '🪄',
    cat: '🐱'
  };

  function updateCustomPointer(val) {
    if (!val || val === 'default') {
      customPointer.style.display = 'none';
      styleTag.textContent = '';
    } else {
      customPointer.textContent = pointerIcons[val] || '🎅';
      customPointer.style.display = 'block';
      styleTag.textContent = '* { cursor: none !important; }';
    }
  }

  window.addEventListener('mousemove', (e) => {
    if (customPointer.style.display === 'block') {
      customPointer.style.left = e.clientX + 'px';
      customPointer.style.top = e.clientY + 'px';
    }
  });

  const sel = document.getElementById('cursorSelect');
  if (sel) {
    updateCustomPointer(sel.value);
    sel.addEventListener('change', (e) => updateCustomPointer(e.target.value));
  }
})();
