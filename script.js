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
// Sistema Avanzado de Cursores HD + Formas Contextuales + Efectos Intensos
(function() {
  // Limpiar cursor flotante anterior si existía
  document.querySelectorAll('div').forEach(d => {
    if (d.style && d.style.zIndex === '999999') d.remove();
  });

  const modalCard = document.querySelector('.modal-card');
  const creditsBox = document.querySelector('.credits-box');

  // Agregar interruptor independiente de "Efectos de Cursor" en Ajustes
  const fxRow = document.createElement('div');
  fxRow.className = 'setting-item';
  fxRow.innerHTML = `
    <label>✨ Efectos de Cursor:</label>
    <input type="checkbox" id="chkCursorFx" checked style="width:18px; height:18px; cursor:pointer;">
  `;
  modalCard.insertBefore(fxRow, creditsBox);

  const chkFx = document.getElementById('chkCursorFx');
  let cursorFxEnabled = localStorage.getItem('hb_cursor_fx') !== 'false';
  chkFx.checked = cursorFxEnabled;
  chkFx.onchange = (e) => {
    cursorFxEnabled = e.target.checked;
    localStorage.setItem('hb_cursor_fx', cursorFxEnabled);
  };

  // Contenedor del puntero HD
  const pointer = document.createElement('div');
  pointer.id = 'hdCustomPointer';
  pointer.style.cssText = 'position:fixed; top:0; left:0; width:36px; height:36px; pointer-events:none; z-index:999999; display:none; transition: transform 0.08s ease-out;';
  document.body.appendChild(pointer);

  const hideStyle = document.createElement('style');
  document.head.appendChild(hideStyle);

  // Ilustraciones SVG detalladas para Normal, Manito (hover) y Mira (recorte)
  const svgBank = {
    santa: {
      arrow: `<svg viewBox="0 0 40 40" width="36" height="36"><defs><linearGradient id="gR" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ff4d4d"/><stop offset="100%" stop-color="#990000"/></linearGradient><filter id="sh"><feDropShadow dx="1" dy="2" stdDeviation="1.5" flood-opacity="0.5"/></filter></defs><g filter="url(#sh)"><polygon points="5,5 14,32 19,22 30,19" fill="#f8fafc" stroke="#1e293b" stroke-width="2" stroke-linejoin="round"/><path d="M4,13 Q17,-1 31,13 L23,17 Z" fill="url(#gR)" stroke="#7f1d1d" stroke-width="1.2"/><circle cx="32" cy="13" r="4.2" fill="#ffffff" stroke="#cbd5e1" stroke-width="1"/><rect x="3" y="10" width="21" height="5.5" rx="2.7" fill="#ffffff" stroke="#cbd5e1" stroke-width="1"/></g></svg>`,
      hand: `<svg viewBox="0 0 40 40" width="36" height="36"><defs><filter id="sh2"><feDropShadow dx="1" dy="2" stdDeviation="1.5" flood-opacity="0.5"/></filter></defs><g filter="url(#sh2)"><path d="M16,6 C18,6 19,7.5 19,9.5 L19,17 L21,16 C23,15.5 24,17 24,18.5 L24,19 L26,18.5 C27.5,18 29,19.5 29,21 L29,26 C29,31 25,35 19,35 C13,35 10,31 10,25 L10,20 C10,18.5 11.5,17.5 13,18 L13,9.5 C13,7.5 14,6 16,6 Z" fill="#dc2626" stroke="#7f1d1d" stroke-width="1.8"/><rect x="9" y="29" width="21" height="6" rx="3" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.2"/></g></svg>`,
      cross: `<svg viewBox="0 0 40 40" width="34" height="34"><circle cx="20" cy="20" r="11" fill="none" stroke="#ef4444" stroke-width="2.2" stroke-dasharray="4 3"/><circle cx="20" cy="20" r="3" fill="#ffffff" stroke="#dc2626" stroke-width="1.5"/><line x1="20" y1="3" x2="20" y2="11" stroke="#ffffff" stroke-width="2"/><line x1="20" y1="29" x2="20" y2="37" stroke="#ffffff" stroke-width="2"/><line x1="3" y1="20" x2="11" y2="20" stroke="#ffffff" stroke-width="2"/><line x1="29" y1="20" x2="37" y2="20" stroke="#ffffff" stroke-width="2"/></svg>`
    },
    magic: {
      arrow: `<svg viewBox="0 0 40 40" width="36" height="36"><defs><linearGradient id="wG" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="#451a03"/><stop offset="75%" stop-color="#b45309"/><stop offset="76%" stop-color="#fde047"/><stop offset="100%" stop-color="#fef08a"/></linearGradient><filter id="gl"><feDropShadow dx="0" dy="0" stdDeviation="2.5" flood-color="#00f0ff"/></filter></defs><line x1="6" y1="34" x2="27" y2="13" stroke="url(#wG)" stroke-width="5" stroke-linecap="round"/><polygon points="29,3 31.5,9.5 38,10.5 33,15 34.5,21.5 29,18 23.5,21.5 25,15 20,10.5 26.5,9.5" fill="#00f0ff" filter="url(#gl)"/><circle cx="29" cy="12" r="2.5" fill="#ffffff"/></svg>`,
      hand: `<svg viewBox="0 0 40 40" width="36" height="36"><path d="M16,6 C18,6 19,7.5 19,9.5 L19,17 L21,16 C23,15.5 24,17 24,18.5 L24,19 L26,18.5 C27.5,18 29,19.5 29,21 L29,26 C29,31 25,35 19,35 C13,35 10,31 10,25 L10,20 C10,18.5 11.5,17.5 13,18 L13,9.5 C13,7.5 14,6 16,6 Z" fill="#fef08a" stroke="#ca8a04" stroke-width="1.8"/><polygon points="16,1 17.2,4 20.5,4.2 18,6.2 18.8,9.5 16,7.6 13.2,9.5 14,6.2 11.5,4.2 14.8,4" fill="#00f0ff"/></svg>`,
      cross: `<svg viewBox="0 0 40 40" width="34" height="34"><polygon points="20,4 23,17 36,20 23,23 20,36 17,23 4,20 17,17" fill="none" stroke="#facc15" stroke-width="2"/><circle cx="20" cy="20" r="2.5" fill="#00f0ff"/></svg>`
    },
    cat: {
      arrow: `<svg viewBox="0 0 40 40" width="36" height="36"><defs><linearGradient id="cG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1e293b"/><stop offset="100%" stop-color="#090d16"/></linearGradient><filter id="cGl"><feDropShadow dx="0" dy="0" stdDeviation="2" flood-color="#00f0ff"/></filter></defs><g filter="url(#cGl)"><polygon points="7,18 4,4 16,11" fill="url(#cG)" stroke="#00f0ff" stroke-width="2" stroke-linejoin="round"/><polygon points="33,18 36,4 24,11" fill="url(#cG)" stroke="#00f0ff" stroke-width="2" stroke-linejoin="round"/><polygon points="8,15 6,7 14,11" fill="#ff007f"/><polygon points="32,15 34,7 26,11" fill="#ff007f"/><ellipse cx="20" cy="23" rx="14" ry="12" fill="url(#cG)" stroke="#00f0ff" stroke-width="2"/><ellipse cx="14.5" cy="21" rx="2.5" ry="3.2" fill="#00f0ff"/><ellipse cx="25.5" cy="21" rx="2.5" ry="3.2" fill="#00f0ff"/><circle cx="15" cy="20" r="1" fill="#ffffff"/><circle cx="26" cy="20" r="1" fill="#ffffff"/><polygon points="18,25.5 22,25.5 20,28" fill="#ff007f"/><path d="M15,30 Q20,33.5 25,30" stroke="#ffffff" stroke-width="1.8" fill="none" stroke-linecap="round"/></g></svg>`,
      hand: `<svg viewBox="0 0 40 40" width="36" height="36"><ellipse cx="20" cy="24" rx="10" ry="8.5" fill="#1e293b" stroke="#00f0ff" stroke-width="2"/><ellipse cx="20" cy="25" rx="5.5" ry="4.5" fill="#ff007f"/><circle cx="11" cy="14" r="3.5" fill="#1e293b" stroke="#00f0ff" stroke-width="1.8"/><circle cx="17" cy="10" r="3.5" fill="#1e293b" stroke="#00f0ff" stroke-width="1.8"/><circle cx="23" cy="10" r="3.5" fill="#1e293b" stroke="#00f0ff" stroke-width="1.8"/><circle cx="29" cy="14" r="3.5" fill="#1e293b" stroke="#00f0ff" stroke-width="1.8"/></svg>`,
      cross: `<svg viewBox="0 0 40 40" width="34" height="34"><circle cx="20" cy="20" r="10" fill="none" stroke="#00f0ff" stroke-width="2"/><circle cx="20" cy="20" r="3" fill="#ff007f"/><line x1="20" y1="4" x2="20" y2="12" stroke="#00f0ff" stroke-width="2"/><line x1="20" y1="28" x2="20" y2="36" stroke="#00f0ff" stroke-width="2"/><line x1="4" y1="20" x2="12" y2="20" stroke="#00f0ff" stroke-width="2"/><line x1="28" y1="20" x2="36" y2="20" stroke="#00f0ff" stroke-width="2"/></svg>`
    }
  };
  const sel = document.getElementById('cursorSelect');
  let curMode = sel ? sel.value : 'default';
  let curShape = 'arrow';

  function refreshPointer() {
    if (!curMode || curMode === 'default' || !svgBank[curMode]) {
      pointer.style.display = 'none';
      hideStyle.textContent = '';
      return;
    }
    pointer.style.display = 'block';
    hideStyle.textContent = '* { cursor: none !important; }';
    pointer.innerHTML = svgBank[curMode][curShape];

    if (curShape === 'cross') pointer.style.transform = 'translate(-17px, -17px)';
    else if (curMode === 'magic' && curShape === 'arrow') pointer.style.transform = 'translate(-28px, -8px)';
    else if (curMode === 'cat' && curShape === 'arrow') pointer.style.transform = 'translate(-6px, -6px)';
    else pointer.style.transform = 'translate(-5px, -4px)';
  }

  if (sel) {
    sel.onchange = (e) => {
      curMode = e.target.value;
      localStorage.setItem('hb_saved_cursor', curMode);
      refreshPointer();
    };
  }
  refreshPointer();

  // Detectar si está sobre el lienzo de recorte (mira) o sobre un botón/menú (manito)
  window.addEventListener('mousemove', (e) => {
    if (curMode === 'default') return;
    pointer.style.left = e.clientX + 'px';
    pointer.style.top = e.clientY + 'px';

    const t = e.target;
    let nextShape = 'arrow';
    if (t && t.id === 'drawCanvas') {
      nextShape = 'cross';
    } else if (t && (t.tagName === 'BUTTON' || t.tagName === 'SELECT' || t.tagName === 'LABEL' || t.tagName === 'INPUT' || t.closest('button') || t.closest('label') || t.closest('.piece'))) {
      nextShape = 'hand';
    }
    if (nextShape !== curShape) {
      curShape = nextShape;
      refreshPointer();
    }

    // Efectos de partículas mucho más fuertes y vistosos
    if (!cursorFxEnabled) return;
    for (let i = 0; i < 2; i++) {
      const p = document.createElement('div');
      p.style.cssText = 'position:fixed; pointer-events:none; z-index:999998; font-weight:bold; transition: transform 0.75s cubic-bezier(0.16,1,0.3,1), opacity 0.75s ease-out;';
      const spreadX = (Math.random() - 0.5) * 70;
      const spreadY = 25 + Math.random() * 55;
      const rot = (Math.random() - 0.5) * 360;
      const scale = 0.8 + Math.random() * 0.9;

      if (curMode === 'santa') {
        p.textContent = Math.random() > 0.35 ? '❄' : '❅';
        p.style.color = '#ffffff';
        p.style.fontSize = (14 + Math.random() * 10) + 'px';
        p.style.textShadow = '0 0 8px #38bdf8, 0 0 14px #ffffff';
      } else if (curMode === 'magic') {
        p.textContent = Math.random() > 0.4 ? '✨' : '★';
        p.style.color = Math.random() > 0.5 ? '#fde047' : '#00f0ff';
        p.style.fontSize = (13 + Math.random() * 9) + 'px';
        p.style.textShadow = '0 0 10px #facc15';
      } else if (curMode === 'cat') {
        p.textContent = Math.random() > 0.3 ? '🐾' : '✦';
        p.style.color = Math.random() > 0.5 ? '#00f0ff' : '#ff007f';
        p.style.fontSize = (13 + Math.random() * 8) + 'px';
        p.style.textShadow = '0 0 8px #00f0ff';
      }

      p.style.left = (e.clientX + (Math.random() * 16 - 8)) + 'px';
      p.style.top = (e.clientY + (Math.random() * 16 - 8)) + 'px';
      document.body.appendChild(p);

      requestAnimationFrame(() => {
        p.style.transform = `translate(${spreadX}px, ${spreadY}px) rotate(${rot}deg) scale(${scale})`;
        p.style.opacity = '0';
      });
      setTimeout(() => p.remove(), 780);
    }
  });
})();
// Cursores SVG HD con Punta de Precisión (0,0) + Espada de Luz + Bloqueo total de cursor clásico
(function() {
  const oldPtr = document.getElementById('hdCustomPointer');
  if (oldPtr) oldPtr.remove();

  // Cambiar etiqueta de Gatito a Espada de Luz en el selector
  const sel = document.getElementById('cursorSelect');
  if (sel) {
    const catOpt = sel.querySelector('option[value="cat"]');
    if (catOpt) catOpt.textContent = '⚔️ Espada de Luz Neón';
  }

  // Bloqueo absoluto de cursor nativo en todos los elementos y estados
  const lockStyle = document.createElement('style');
  document.head.appendChild(lockStyle);

  const ptr = document.createElement('div');
  ptr.id = 'hdCustomPointer';
  ptr.style.cssText = 'position:fixed; top:0; left:0; width:38px; height:38px; pointer-events:none; z-index:2147483647; display:none;';
  document.body.appendChild(ptr);

  // Todos los dibujos tienen su PUNTA EXACTA en la coordenada (2, 2) arriba a la izquierda
  const sharpSVGs = {
    santa: {
      arrow: `<svg viewBox="0 0 40 40" width="38" height="38"><defs><linearGradient id="sBlade" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="100%" stop-color="#cbd5e1"/></linearGradient><linearGradient id="sHat" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ff3b3b"/><stop offset="100%" stop-color="#880000"/></linearGradient><filter id="sSh"><feDropShadow dx="1" dy="2" stdDeviation="1.5" flood-opacity="0.65"/></filter></defs><g filter="url(#sSh)"><polygon points="2,2 11,33 17,22 29,18" fill="url(#sBlade)" stroke="#0f172a" stroke-width="1.8" stroke-linejoin="round"/><path d="M9,14 Q23,2 34,16 L24,19 Z" fill="url(#sHat)" stroke="#450a0a" stroke-width="1.2"/><circle cx="35" cy="16" r="3.8" fill="#ffffff" stroke="#94a3b8" stroke-width="1"/><rect x="7" y="12" width="19" height="4.8" rx="2.4" fill="#ffffff" stroke="#94a3b8" stroke-width="1"/></g></svg>`,
      hand: `<svg viewBox="0 0 40 40" width="38" height="38"><g filter="url(#sSh)"><polygon points="2,2 8,16 12,11" fill="#facc15" stroke="#0f172a" stroke-width="1.2"/><path d="M14,8 C16,8 17,9.5 17,11.5 L17,18 L19,17.5 C21,17 22,18.5 22,20 L24,19.5 C25.5,19 27,20.5 27,22 L27,27 C27,32 23,36 17,36 C11,36 8,32 8,26 L8,21 C8,19.5 9.5,18.5 11,19 L11,11.5 C11,9.5 12,8 14,8 Z" fill="#dc2626" stroke="#450a0a" stroke-width="1.6"/><rect x="7" y="30" width="21" height="5.5" rx="2.7" fill="#ffffff" stroke="#94a3b8" stroke-width="1"/></g></svg>`,
      cross: `<svg viewBox="0 0 40 40" width="36" height="36"><circle cx="20" cy="20" r="11" fill="none" stroke="#ef4444" stroke-width="2" stroke-dasharray="4 3"/><circle cx="20" cy="20" r="2.2" fill="#ffffff" stroke="#dc2626" stroke-width="1.5"/><line x1="20" y1="2" x2="20" y2="11" stroke="#ffffff" stroke-width="2"/><line x1="20" y1="29" x2="20" y2="38" stroke="#ffffff" stroke-width="2"/><line x1="2" y1="20" x2="11" y2="20" stroke="#ffffff" stroke-width="2"/><line x1="29" y1="20" x2="38" y2="20" stroke="#ffffff" stroke-width="2"/></svg>`
    },
    magic: {
      arrow: `<svg viewBox="0 0 40 40" width="38" height="38"><defs><linearGradient id="mTip" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#ffffff"/><stop offset="45%" stop-color="#00f0ff"/><stop offset="100%" stop-color="#facc15"/></linearGradient><filter id="mGl"><feDropShadow dx="0" dy="0" stdDeviation="2.5" flood-color="#00f0ff"/></filter></defs><g filter="url(#mGl)"><polygon points="2,2 14,6 6,14" fill="#ffffff" stroke="#00f0ff" stroke-width="1.2"/><line x1="7" y1="7" x2="34" y2="34" stroke="#78350f" stroke-width="4.5" stroke-linecap="round"/><line x1="7" y1="7" x2="16" y2="16" stroke="url(#mTip)" stroke-width="5" stroke-linecap="round"/><polygon points="11,2 12.5,5.5 16,6 13.2,8.5 14,12 11,10 8,12 8.8,8.5 6,6 9.5,5.5" fill="#fde047"/></g></svg>`,
      hand: `<svg viewBox="0 0 40 40" width="38" height="38"><polygon points="2,2 8,15 12,11" fill="#00f0ff" stroke="#0f172a" stroke-width="1.2"/><path d="M14,8 C16,8 17,9.5 17,11.5 L17,18 L19,17.5 C21,17 22,18.5 22,20 L24,19.5 C25.5,19 27,20.5 27,22 L27,27 C27,32 23,36 17,36 C11,36 8,32 8,26 L8,21 C8,19.5 9.5,18.5 11,19 L11,11.5 C11,9.5 12,8 14,8 Z" fill="#fef08a" stroke="#854d0e" stroke-width="1.6"/></svg>`,
      cross: `<svg viewBox="0 0 40 40" width="36" height="36"><polygon points="20,2 23,17 38,20 23,23 20,38 17,23 2,20 17,17" fill="none" stroke="#facc15" stroke-width="2"/><circle cx="20" cy="20" r="2.2" fill="#00f0ff"/></svg>`
    },
    cat: {
      arrow: `<svg viewBox="0 0 40 40" width="38" height="38"><defs><filter id="lGl"><feDropShadow dx="0" dy="0" stdDeviation="2.8" flood-color="#00f0ff"/></filter></defs><g filter="url(#lGl)"><line x1="3" y1="3" x2="25" y2="25" stroke="#00f0ff" stroke-width="7" stroke-linecap="round" opacity="0.65"/><line x1="2.5" y1="2.5" x2="25" y2="25" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round"/><line x1="21" y1="29" x2="29" y2="21" stroke="#334155" stroke-width="4" stroke-linecap="round"/><line x1="25" y1="25" x2="36" y2="36" stroke="#1e293b" stroke-width="5.5" stroke-linecap="round"/><line x1="27" y1="27" x2="34" y2="34" stroke="#94a3b8" stroke-width="2" stroke-dasharray="2 2"/></g></svg>`,
      hand: `<svg viewBox="0 0 40 40" width="38" height="38"><g filter="url(#lGl)"><polygon points="2,2 8,15 12,11" fill="#00f0ff" stroke="#0f172a" stroke-width="1.2"/><path d="M14,8 C16,8 17,9.5 17,11.5 L17,18 L19,17.5 C21,17 22,18.5 22,20 L24,19.5 C25.5,19 27,20.5 27,22 L27,27 C27,32 23,36 17,36 C11,36 8,32 8,26 L8,21 C8,19.5 9.5,18.5 11,19 L11,11.5 C11,9.5 12,8 14,8 Z" fill="#0f172a" stroke="#00f0ff" stroke-width="1.8"/></g></svg>`,
      cross: `<svg viewBox="0 0 40 40" width="36" height="36"><circle cx="20" cy="20" r="10" fill="none" stroke="#00f0ff" stroke-width="2"/><circle cx="20" cy="20" r="2.2" fill="#ffffff"/><line x1="20" y1="2" x2="20" y2="11" stroke="#00f0ff" stroke-width="2"/><line x1="20" y1="29" x2="20" y2="38" stroke="#00f0ff" stroke-width="2"/><line x1="2" y1="20" x2="11" y2="20" stroke="#00f0ff" stroke-width="2"/><line x1="29" y1="20" x2="38" y2="20" stroke="#00f0ff" stroke-width="2"/></svg>`
    }
  };

  let curMode = sel ? sel.value : 'default';
  let curShape = 'arrow';

  function updateSharpPointer() {
    if (!curMode || curMode === 'default' || !sharpSVGs[curMode]) {
      ptr.style.display = 'none';
      lockStyle.textContent = '';
      return;
    }
    ptr.style.display = 'block';
    lockStyle.textContent = 'html, body, *, *:hover, *:active, *:focus, button, select, option, input, label, canvas { cursor: none !important; }';
    ptr.innerHTML = sharpSVGs[curMode][curShape];
    ptr.style.transform = curShape === 'cross' ? 'translate(-18px, -18px)' : 'translate(-2px, -2px)';
  }

  if (sel) {
    sel.onchange = (e) => {
      curMode = e.target.value;
      localStorage.setItem('hb_saved_cursor', curMode);
      updateSharpPointer();
    };
  }
  updateSharpPointer();

  window.addEventListener('mousemove', (e) => {
    if (curMode === 'default') return;
    ptr.style.left = e.clientX + 'px';
    ptr.style.top = e.clientY + 'px';

    const t = e.target;
    let next = 'arrow';
    if (t && t.id === 'drawCanvas') next = 'cross';
    else if (t && (t.tagName === 'BUTTON' || t.tagName === 'SELECT' || t.tagName === 'LABEL' || t.tagName === 'INPUT' || t.closest('button') || t.closest('label') || t.closest('.piece'))) next = 'hand';

    if (next !== curShape) {
      curShape = next;
      updateSharpPointer();
    }
  });
})();

// Limpiar por completo los cursores personalizados, efectos y opciones del menú
(function() {
  localStorage.removeItem('hb_saved_cursor');
  localStorage.removeItem('hb_cursor_fx');

  document.getElementById('cursorSelect')?.closest('.setting-item')?.remove();
  document.getElementById('chkCursorFx')?.closest('.setting-item')?.remove();
  document.getElementById('hdCustomPointer')?.remove();

  document.querySelectorAll('div').forEach(d => {
    if (d.style && (d.style.zIndex === '999999' || d.style.zIndex === '2147483647')) d.remove();
  });

  const resetCursorStyle = document.createElement('style');
  resetCursorStyle.textContent = `
    html, body, * { cursor: auto !important; }
    button, select, label, input, .piece, .check-bg, .tol-box { cursor: pointer !important; }
    #drawCanvas { cursor: crosshair !important; }
    .cursor-trail { display: none !important; }
  `;
  document.head.appendChild(resetCursorStyle);
})();
// Mejorar grabación de "Descargar Headbop" a Alta Definición (1080p + 12 Mbps sin pixelado)
btnRec.onclick = () => {
  if (hbDownloads < 3) {
    hbDownloads++;
    localStorage.setItem('hb_xmas_count', hbDownloads);
    updateXmasLockStatus();
    if (hbDownloads === 3) statusDiv.innerHTML = '🎉 <b>¡Desbloqueaste la UI y Música de Navidad!</b>';
  }
  if (btnRec.dataset.recording === '1') return;
  btnRec.dataset.recording = '1';
  btnRec.textContent = '🔴 Grabando HD (3s)...';

  const stageEl = document.querySelector('.stage');
  const stageW = stageEl.offsetWidth || 600;
  const stageH = stageEl.offsetHeight || 490;

  // Escalar a resolución HD real (1280px de ancho)
  const scale = 1280 / stageW;
  const recCanvas = document.createElement('canvas');
  recCanvas.width = Math.round(stageW * scale);
  recCanvas.height = Math.round(stageH * scale);

  const rCtx = recCanvas.getContext('2d');
  rCtx.imageSmoothingEnabled = true;
  rCtx.imageSmoothingQuality = 'high';

  const stream = recCanvas.captureStream(60);
  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
  const recorder = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: 12000000 // 12 Mbps de calidad cristalina
  });

  const chunks = new Array();
  recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
  recorder.onstop = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
    a.download = 'headbop_HD_chroma.webm';
    a.click();
    btnRec.dataset.recording = '0';
    btnRec.textContent = '🎬 Descargar Headbop';
  };

  const pieceIds = ['legs', 'body', 'armL', 'armR', 'head'];
  let active = true;
  recorder.start();

  function renderFrame() {
    if (!active) return;
    rCtx.save();
    rCtx.scale(scale, scale);
    rCtx.fillStyle = '#00b140';
    rCtx.fillRect(0, 0, stageW, stageH);

    pieceIds.forEach(id => {
      const wrap = document.getElementById('wrap-' + id), img = document.getElementById('p-' + id);
      if (!wrap || !img || !img.src || wrap.style.display === 'none') return;
      const style = window.getComputedStyle(wrap);
      const left = parseFloat(wrap.style.left) || 0, top = parseFloat(wrap.style.top) || 0;
      const w = img.offsetWidth, h = img.offsetHeight;
      if (w === 0 || h === 0) return;

      rCtx.save();
      const orig = style.transformOrigin.split(' ');
      const ox = parseFloat(orig.at(0)) || w / 2, oy = parseFloat(orig.at(1)) || h / 2;
      rCtx.translate(left + ox, top + oy);
      if (style.transform && style.transform !== 'none') {
        const m = new DOMMatrix(style.transform);
        rCtx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
      }
      rCtx.drawImage(img, -ox, -oy, w, h);
      rCtx.restore();
    });

    rCtx.restore();
    requestAnimationFrame(renderFrame);
  }

  renderFrame();
  setTimeout(() => { active = false; recorder.stop(); }, 3200);
};
// Grabación Full HD (1280px) capturando TODO el cuadrado verde y la posición exacta de cada pieza
btnRec.onclick = () => {
  if (hbDownloads < 3) {
    hbDownloads++;
    localStorage.setItem('hb_xmas_count', hbDownloads);
    updateXmasLockStatus();
    if (hbDownloads === 3) statusDiv.innerHTML = '🎉 <b>¡Desbloqueaste la UI y Música de Navidad!</b>';
  }
  if (btnRec.dataset.recording === '1') return;
  btnRec.dataset.recording = '1';
  btnRec.textContent = '🔴 Grabando HD (3s)...';

  const stageEl = document.querySelector('.stage');
  const stageRect = stageEl.getBoundingClientRect();
  const stageW = stageRect.width || 600;
  const stageH = stageRect.height || 490;

  // Escalar todo el cuadrado verde a 1280px de ancho (HD nítido)
  const scale = 1280 / stageW;
  const recCanvas = document.createElement('canvas');
  recCanvas.width = Math.round(stageW * scale);
  recCanvas.height = Math.round(stageH * scale);

  const rCtx = recCanvas.getContext('2d');
  rCtx.imageSmoothingEnabled = true;
  rCtx.imageSmoothingQuality = 'high';

  const stream = recCanvas.captureStream(60);
  const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
  const recorder = new MediaRecorder(stream, {
    mimeType: mime,
    videoBitsPerSecond: 14000000 // 14 Mbps Full HD
  });

  const chunks = new Array();
  recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
  recorder.onstop = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
    a.download = 'headbop_FullHD_chroma.webm';
    a.click();
    btnRec.dataset.recording = '0';
    btnRec.textContent = '🎬 Descargar Headbop';
  };

  const pieceIds = ['legs', 'body', 'armL', 'armR', 'head'];
  let active = true;
  recorder.start();

  function renderFrame() {
    if (!active) return;
    const currentStageRect = stageEl.getBoundingClientRect();

    rCtx.save();
    rCtx.scale(scale, scale);

    // Pintar TODO el cuadrado verde completo
    rCtx.fillStyle = '#00b140';
    rCtx.fillRect(0, 0, stageW, stageH);

    pieceIds.forEach(id => {
      const wrap = document.getElementById('wrap-' + id);
      const img = document.getElementById('p-' + id);
      if (!wrap || !img || !img.src || wrap.style.display === 'none') return;

      const style = window.getComputedStyle(wrap);
      const w = img.offsetWidth;
      const h = img.offsetHeight;
      if (w === 0 || h === 0) return;

      // Posición real del contenedor de la pieza dentro del cuadrado verde
      const parentRect = wrap.parentElement.getBoundingClientRect();
      const left = (parentRect.left - currentStageRect.left) + (parseFloat(wrap.style.left) || 0);
      const top = (parentRect.top - currentStageRect.top) + (parseFloat(wrap.style.top) || 0);

      rCtx.save();
      const orig = style.transformOrigin.split(' ');
      const ox = parseFloat(orig.at(0)) || w / 2;
      const oy = parseFloat(orig.at(1)) || h / 2;

      rCtx.translate(left + ox, top + oy);
      if (style.transform && style.transform !== 'none') {
        const m = new DOMMatrix(style.transform);
        rCtx.transform(m.a, m.b, m.c, m.d, m.e, m.f);
      }
      rCtx.drawImage(img, -ox, -oy, w, h);
      rCtx.restore();
    });

    rCtx.restore();
    requestAnimationFrame(renderFrame);
  }

  renderFrame();
  setTimeout(() => { active = false; recorder.stop(); }, 3200);
};
// Nuevas barras de Estiramiento y Zoom + Botón Saves
(function() {
  const slidersBox = document.querySelector('.sliders');
  if (slidersBox) {
    const extraDiv = document.createElement('div');
    extraDiv.style.cssText = 'display:flex; gap:10px; align-items:center; flex-wrap:wrap; justify-content:center; width:100%; margin-top:4px;';
    extraDiv.innerHTML = `
      <label style="font-size:0.82rem; display:flex; align-items:center; gap:5px;">
        Estiramiento: <input type="range" id="stretchRange" min="0.6" max="1.6" step="0.05" value="1" style="width:75px;">
      </label>
      <label style="font-size:0.82rem; display:flex; align-items:center; gap:5px;">
        Zoom: <input type="range" id="zoomRange" min="0.5" max="1.8" step="0.05" value="1" style="width:75px;">
      </label>
    `;
    slidersBox.parentNode.insertBefore(extraDiv, slidersBox.nextSibling);

    document.getElementById('stretchRange').oninput = (e) => {
      puppet.style.setProperty('--stretch', e.target.value);
      document.querySelectorAll('.piece img').forEach(img => {
        if (!puppet.classList.contains('spin360')) img.style.transform = `scaleY(${e.target.value})`;
      });
    };
    document.getElementById('zoomRange').oninput = (e) => {
      puppet.style.setProperty('--zoom', e.target.value);
    };
  }

  // Crear botón "Saves" en la barra superior
  const btnSaves = document.createElement('button');
  btnSaves.className = 'btn-mini';
  btnSaves.textContent = '💾 Saves';
  const bar = document.querySelector('.bar');
  const btnSet = document.getElementById('btnSettings');
  bar.insertBefore(btnSaves, btnSet);

  // Crear panel desplegable de Save 1, 2 y 3
  const pop = document.createElement('div');
  pop.className = 'saves-popover hidden';
  pop.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--border); padding-bottom:6px;">
      <span>💾 Guardar / Cargar</span>
      <button id="closeSaves" class="btn-mini" style="padding:2px 6px;">✕</button>
    </div>
    ${[1, 2, 3].map(n => `
      <div class="save-slot">
        <span id="slotLabel${n}">Save ${n} ${localStorage.getItem('hb_slot_' + n) ? '✅' : '(Vacío)'}</span>
        <div class="save-slot-btns">
          <button class="btn-save-act" data-save="${n}">Save</button>
          <button class="btn-load-act" data-load="${n}">Load</button>
        </div>
      </div>
    `).join('')}
  `;
  document.body.appendChild(pop);

  btnSaves.onclick = () => pop.classList.toggle('hidden');
  document.getElementById('closeSaves').onclick = () => pop.classList.add('hidden');
  // Guardar estado completo en Save 1, 2 o 3
  pop.querySelectorAll('[data-save]').forEach(btn => {
    btn.onclick = () => {
      const n = btn.getAttribute('data-save');
      const data = {
        rigMode,
        style: bopStyleSelect.value,
        speed: document.getElementById('speedRange').value,
        power: document.getElementById('powerRange').value,
        stretch: document.getElementById('stretchRange')?.value || '1',
        zoom: document.getElementById('zoomRange')?.value || '1',
        pieceSize,
        parts: {}
      };
      ['head', 'body', 'armL', 'armR', 'legs'].forEach(id => {
        const img = document.getElementById('p-' + id);
        const wrap = document.getElementById('wrap-' + id);
        data.parts[id] = {
          src: img.getAttribute('src') || '',
          top: wrap.style.top,
          left: wrap.style.left,
          locked: wrap.classList.contains('paused-part')
        };
      });
      try {
        localStorage.setItem('hb_slot_' + n, JSON.stringify(data));
        document.getElementById('slotLabel' + n).textContent = `Save ${n} ✅`;
        statusDiv.innerHTML = `💾 <b>¡Animación guardada en Save ${n}!</b>`;
      } catch (err) {
        statusDiv.innerHTML = '⚠️ <b>Imagen muy pesada para guardar</b>';
      }
    };
  });

  // Cargar estado completo desde Save 1, 2 o 3
  pop.querySelectorAll('[data-load]').forEach(btn => {
    btn.onclick = () => {
      const n = btn.getAttribute('data-load');
      const raw = localStorage.getItem('hb_slot_' + n);
      if (!raw) { statusDiv.innerHTML = `⚠️ <b>Save ${n} está vacío</b>`; return; }
      const data = JSON.parse(raw);

      setRigMode(data.rigMode || 'simple');
      bopStyleSelect.value = data.style || 'bop-classic';
      document.getElementById('speedRange').value = data.speed || '0.5';
      document.getElementById('powerRange').value = data.power || '1';
      puppet.style.setProperty('--spd', (data.speed || '0.5') + 's');
      puppet.style.setProperty('--pwr', data.power || '1');

      if (document.getElementById('stretchRange')) {
        document.getElementById('stretchRange').value = data.stretch || '1';
        puppet.style.setProperty('--stretch', data.stretch || '1');
      }
      if (document.getElementById('zoomRange')) {
        document.getElementById('zoomRange').value = data.zoom || '1';
        puppet.style.setProperty('--zoom', data.zoom || '1');
      }

      pieceSize = data.pieceSize || 120;
      puppet.style.setProperty('--pSize', pieceSize + 'px');

      Object.keys(data.parts).forEach(id => {
        const p = data.parts[id];
        const img = document.getElementById('p-' + id);
        const wrap = document.getElementById('wrap-' + id);
        if (p.src) {
          img.src = p.src;
          document.getElementById('btn-' + id)?.classList.add('done');
        } else {
          img.removeAttribute('src');
        }
        wrap.style.top = p.top;
        wrap.style.left = p.left;
        wrap.classList.toggle('paused-part', !!p.locked);
      });

      applyPuppetClasses();
      renderButtons();
      statusDiv.innerHTML = `✅ <b>¡Save ${n} cargado!</b>`;
      pop.classList.add('hidden');
    };
  });
})();
// Agregar barras de Estiramiento y Zoom justo debajo de "Tamaño: - +"
(function() {
  if (document.getElementById('stretchRange')) return;
  const scaleBtn = document.getElementById('btnScaleUp');
  if (!scaleBtn) return;

  const extraDiv = document.createElement('div');
  extraDiv.style.cssText = 'display:flex; gap:12px; align-items:center; flex-wrap:wrap; justify-content:center; width:100%; margin-top:6px;';
  extraDiv.innerHTML = `
    <label style="font-size:0.84rem; font-weight:700; display:flex; align-items:center; gap:6px;">
      Estiramiento: <input type="range" id="stretchRange" min="0.6" max="1.6" step="0.05" value="1" style="width:85px;">
    </label>
    <label style="font-size:0.84rem; font-weight:700; display:flex; align-items:center; gap:6px;">
      Zoom: <input type="range" id="zoomRange" min="0.5" max="1.8" step="0.05" value="1" style="width:85px;">
    </label>
  `;
  scaleBtn.parentElement.parentElement.appendChild(extraDiv);

  document.getElementById('stretchRange').oninput = (e) => {
    const val = e.target.value;
    puppet.style.setProperty('--stretch', val);
    document.querySelectorAll('.piece').forEach(el => {
      if (!puppet.classList.contains('spin360')) {
        el.style.transform = `scaleY(${val}) scaleX(${(2 - parseFloat(val)).toFixed(2)})`;
      }
    });
  };

  document.getElementById('zoomRange').oninput = (e) => {
    puppet.style.setProperty('--zoom', e.target.value);
    puppet.style.transform = `scale(${e.target.value})`;
  };
})();
// Modo Reactivo al Audio (conectado debajo de Estiramiento y Zoom)
(function() {
  if (document.getElementById('btnAudioReact')) return;
  const anchor = document.getElementById('zoomRange') || document.getElementById('btnScaleUp');
  if (!anchor) return;

  const reactWrap = document.createElement('div');
  reactWrap.style.cssText = 'display:flex; gap:8px; align-items:center; justify-content:center; flex-wrap:wrap; width:100%; margin-top:8px;';
  reactWrap.innerHTML = `
    <button id="btnAudioReact" class="btn-mini" style="font-weight:800;">🔊 Reaccionar a Música: OFF</button>
    <label style="font-size:0.82rem; font-weight:700; display:flex; align-items:center; gap:5px;">
      Sensibilidad: <input type="range" id="reactThresh" min="110" max="240" value="175" style="width:80px;">
    </label>
  `;
  anchor.closest('div').parentElement.appendChild(reactWrap);

  const btnReact = document.getElementById('btnAudioReact');
  const threshInput = document.getElementById('reactThresh');
  let reactActive = false, analyser = null, sourceNode = null, dataArray = null, lastHit = 0;

  btnReact.onclick = () => {
    if (!bgPlayer.src) {
      statusDiv.innerHTML = '⚠️ <b>Primero subí una canción en "Poner Música"</b>';
      return;
    }
    reactActive = !reactActive;
    btnReact.textContent = reactActive ? '🔊 Reaccionar a Música: ON' : '🔊 Reaccionar a Música: OFF';
    btnReact.style.background = reactActive ? 'var(--accent)' : '';
    btnReact.style.color = reactActive ? 'var(--accent-text)' : '';

    if (reactActive) {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      if (!sourceNode) {
        sourceNode = audioCtx.createMediaElementSource(bgPlayer);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        sourceNode.connect(analyser);
        analyser.connect(audioCtx.destination);
        dataArray = new Uint8Array(analyser.frequencyBinCount);
      }
      puppet.classList.add('paused-all');
      listenAudioBeats();
    } else {
      puppet.classList.remove('paused-all');
      puppet.style.transform = `scale(${document.getElementById('zoomRange')?.value || 1})`;
    }
  };

  function listenAudioBeats() {
    if (!reactActive) return;
    analyser.getByteFrequencyData(dataArray);
    let sum = 0;
    for (let i = 0; i < 24; i++) sum += dataArray[i];
    const avg = sum / 24;

    const threshold = 350 - parseInt(threshInput.value, 10);
    const now = performance.now();
    const zoomBase = parseFloat(document.getElementById('zoomRange')?.value || 1);
    const pwr = parseFloat(document.getElementById('powerRange')?.value || 1);

    if (avg > threshold && now - lastHit > 110) {
      lastHit = now;
      const intensity = Math.min(1.4, (avg - threshold) / 60) * pwr;
      puppet.style.transition = 'transform 0.06s ease-out';
      puppet.style.transform = `translateY(${-18 * intensity}px) scale(${zoomBase * (1 + 0.14 * intensity)}, ${zoomBase * (1 - 0.12 * intensity)})`;
      setTimeout(() => {
        if (reactActive) {
          puppet.style.transition = 'transform 0.14s ease-in';
          puppet.style.transform = `translateY(0px) scale(${zoomBase})`;
        }
      }, 75);
    }
    requestAnimationFrame(listenAudioBeats);
  }
})();

// Hacer que "Reaccionar a Música" ejecute el estilo elegido (Realistic Headbop, etc.) según la Fuerza
(function() {
  const oldBtn = document.getElementById('btnAudioReact');
  if (!oldBtn) return;

  // Regla CSS para disparar 1 ciclo exacto del estilo elegido por cada golpe fuerte
  const st = document.createElement('style');
  st.textContent = `
    .puppet.audio-mode .piece,
    .puppet.audio-mode .piece img {
      animation-iteration-count: 1 !important;
      animation-fill-mode: both !important;
    }
    .puppet.audio-idle .piece,
    .puppet.audio-idle .piece img {
      animation: none !important;
    }
  `;
  document.head.appendChild(st);

  // Limpiar evento anterior del botón sin borrar código arriba
  const btnReact = oldBtn.cloneNode(true);
  oldBtn.parentNode.replaceChild(btnReact, oldBtn);

  const threshInput = document.getElementById('reactThresh');
  let reactActive = false, analyser = null, sourceNode = null, dataArray = null;
  let lastHit = 0, idleTimer = null, rafId = null;

  btnReact.onclick = () => {
    if (!bgPlayer.src) {
      statusDiv.innerHTML = '⚠️ <b>Primero subí una canción en "Poner Música"</b>';
      return;
    }
    reactActive = !reactActive;
    btnReact.textContent = reactActive ? '🔊 Reaccionar a Música: ON' : '🔊 Reaccionar a Música: OFF';
    btnReact.style.background = reactActive ? 'var(--accent)' : '';
    btnReact.style.color = reactActive ? 'var(--accent-text)' : '';

    if (reactActive) {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      if (!sourceNode) {
        sourceNode = audioCtx.createMediaElementSource(bgPlayer);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        sourceNode.connect(analyser);
        analyser.connect(audioCtx.destination);
        dataArray = new Uint8Array(analyser.frequencyBinCount);
      }
      puppet.classList.remove('paused-all');
      puppet.classList.add('audio-mode', 'audio-idle');
      listenStyleBeats();
    } else {
      cancelAnimationFrame(rafId);
      clearTimeout(idleTimer);
      puppet.classList.remove('audio-mode', 'audio-idle');
      puppet.style.setProperty('--pwr', document.getElementById('powerRange')?.value || '1');
      applyPuppetClasses();
    }
  };

  function listenStyleBeats() {
    if (!reactActive) return;
    analyser.getByteFrequencyData(dataArray);

    let sum = 0;
    for (let i = 0; i < 24; i++) sum += dataArray[i];
    const avg = sum / 24;

    const threshold = 350 - parseInt(threshInput.value, 10);
    const now = performance.now();
    const basePwr = parseFloat(document.getElementById('powerRange')?.value || '1');
    const spdMs = parseFloat(document.getElementById('speedRange')?.value || '0.5') * 1000;

    if (avg > threshold && now - lastHit > Math.max(130, spdMs * 0.55)) {
      lastHit = now;
      // Escalar la Fuerza elegida según qué tan fuerte pegó el sonido
      const hitBoost = Math.min(1.5, Math.max(0.75, (avg - threshold) / 45));
      puppet.style.setProperty('--pwr', (basePwr * hitBoost).toFixed(2));

      // Reiniciar la animación del modo activo (Realistic Headbop, 360, etc.)
      puppet.classList.add('audio-idle');
      void puppet.offsetWidth;
      puppet.classList.remove('audio-idle');

      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        if (reactActive) puppet.classList.add('audio-idle');
      }, spdMs);
    }

    rafId = requestAnimationFrame(listenStyleBeats);
  }
})();
// Agregar 4to modo: "Foto Entera" (cuadrado estilizado según el tema UI, sin recortar)
(function() {
  const modeBar = document.querySelector('.mode-toggle');
  if (!modeBar || document.getElementById('modePhotoSq')) return;

  const btnPhotoSq = document.createElement('button');
  btnPhotoSq.id = 'modePhotoSq';
  btnPhotoSq.textContent = currentLang === 'en' ? 'Full Photo' : (currentLang === 'pt' ? 'Foto Inteira' : 'Foto Entera');
  modeBar.appendChild(btnPhotoSq);

  function loadFullSquarePhoto() {
    if (!sourceImg) return;
    const size = Math.min(sourceImg.width, sourceImg.height, 800);
    const sqCanvas = document.createElement('canvas');
    sqCanvas.width = size;
    sqCanvas.height = size;
    const sCtx = sqCanvas.getContext('2d');
    sCtx.imageSmoothingEnabled = true;
    sCtx.imageSmoothingQuality = 'high';

    const sx = (sourceImg.width - size) / 2;
    const sy = (sourceImg.height - size) / 2;
    sCtx.drawImage(sourceImg, sx, sy, size, size, 0, 0, size, size);

    const wrap = document.getElementById('wrap-body');
    wrap.style.top = '55px';
    wrap.style.left = '135px';
    document.getElementById('p-body').src = sqCanvas.toDataURL('image/png');
    statusDiv.innerHTML = '🖼️ <b>Foto Entera cargada</b>';
  }

  const origSetRigMode = setRigMode;
  setRigMode = function(m) {
    if (m === 'photoSq') {
      rigMode = 'photoSq';
      document.querySelectorAll('.mode-toggle button').forEach(b => b.classList.remove('active'));
      btnPhotoSq.classList.add('active');
      document.getElementById('wrap-head').style.display = 'none';
      ['wrap-armL', 'wrap-armR', 'wrap-legs'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = 'none';
      });
      document.getElementById('wrap-body').style.display = 'block';
      applyPuppetClasses();
      loadFullSquarePhoto();
      return;
    }
    btnPhotoSq.classList.remove('active');
    origSetRigMode(m);
  };

  const origApplyClasses = applyPuppetClasses;
  applyPuppetClasses = function() {
    origApplyClasses();
    if (rigMode === 'photoSq') {
      puppet.classList.add('whole-mode', 'photo-square-mode');
    } else {
      puppet.classList.remove('photo-square-mode');
    }
  };

  btnPhotoSq.onclick = () => setRigMode('photoSq');

  // Si ya estás en modo "Foto Entera" y subís una foto nueva, la carga directo al escenario
  const fileIn = document.getElementById('fileInput');
  if (fileIn) {
    fileIn.addEventListener('change', () => {
      setTimeout(() => {
        if (rigMode === 'photoSq') loadFullSquarePhoto();
      }, 250);
    });
  }

  // Actualizar nombre si cambiás de idioma
  const langSelect = document.getElementById('langSelect');
  if (langSelect) {
    langSelect.addEventListener('change', (e) => {
      const l = e.target.value;
      btnPhotoSq.textContent = l === 'en' ? 'Full Photo' : (l === 'pt' ? 'Foto Inteira' : 'Foto Entera');
    });
  }
})();

// Asegurar que "Foto Entera" y "Cuerpo Entero" carguen la imagen completa sin fallar
(function() {
  function sendFullSquareToStage() {
    if (!sourceImg) return;
    const size = Math.min(sourceImg.width, sourceImg.height, 800);
    const sqCanvas = document.createElement('canvas');
    sqCanvas.width = size;
    sqCanvas.height = size;
    const sCtx = sqCanvas.getContext('2d');
    sCtx.imageSmoothingEnabled = true;
    sCtx.imageSmoothingQuality = 'high';

    const sx = (sourceImg.width - size) / 2;
    const sy = (sourceImg.height - size) / 2;
    sCtx.drawImage(sourceImg, sx, sy, size, size, 0, 0, size, size);

    const wrap = document.getElementById('wrap-body');
    wrap.style.display = 'block';
    wrap.style.top = '55px';
    wrap.style.left = '135px';
    document.getElementById('p-body').src = sqCanvas.toDataURL('image/png');
    statusDiv.innerHTML = '🖼️ <b>¡Foto Entera lista en el escenario!</b>';
  }

  function sendCleanLayerToStage() {
    if (!sourceImg) return;
    const wrap = document.getElementById('wrap-body');
    wrap.style.display = 'block';
    wrap.style.top = '55px';
    wrap.style.left = '135px';
    document.getElementById('p-body').src = cleanLayer.toDataURL('image/png');
    statusDiv.innerHTML = '🧍 <b>¡Cuerpo Entero listo en el escenario!</b>';
  }

  // Enganchar al botón "Foto Entera"
  const btnSq = document.getElementById('modePhotoSq');
  if (btnSq) {
    btnSq.addEventListener('click', sendFullSquareToStage);
  }

  // Enganchar al botón "Cuerpo Entero" para que también la mande directo al escenario
  const btnWh = document.getElementById('modeWhole');
  if (btnWh) {
    btnWh.addEventListener('click', sendCleanLayerToStage);
  }

  // Cuando subís una foto nueva, esperar a que cargue real en el canvas y enviarla al escenario
  const origPrepare2 = prepareImage;
  prepareImage = function() {
    origPrepare2();
    if (rigMode === 'photoSq') sendFullSquareToStage();
    else if (rigMode === 'whole') sendCleanLayerToStage();
  };
})();
// Asegurar que "Foto Entera" y "Cuerpo Entero" carguen la imagen completa sin fallar
(function() {
  function sendFullSquareToStage() {
    if (!sourceImg) return;
    const size = Math.min(sourceImg.width, sourceImg.height, 800);
    const sqCanvas = document.createElement('canvas');
    sqCanvas.width = size;
    sqCanvas.height = size;
    const sCtx = sqCanvas.getContext('2d');
    sCtx.imageSmoothingEnabled = true;
    sCtx.imageSmoothingQuality = 'high';

    const sx = (sourceImg.width - size) / 2;
    const sy = (sourceImg.height - size) / 2;
    sCtx.drawImage(sourceImg, sx, sy, size, size, 0, 0, size, size);

    const wrap = document.getElementById('wrap-body');
    wrap.style.display = 'block';
    wrap.style.top = '55px';
    wrap.style.left = '135px';
    document.getElementById('p-body').src = sqCanvas.toDataURL('image/png');
    statusDiv.innerHTML = '🖼️ <b>¡Foto Entera lista en el escenario!</b>';
  }

  function sendCleanLayerToStage() {
    if (!sourceImg) return;
    const wrap = document.getElementById('wrap-body');
    wrap.style.display = 'block';
    wrap.style.top = '55px';
    wrap.style.left = '135px';
    document.getElementById('p-body').src = cleanLayer.toDataURL('image/png');
    statusDiv.innerHTML = '🧍 <b>¡Cuerpo Entero listo en el escenario!</b>';
  }

  // Enganchar al botón "Foto Entera"
  const btnSq = document.getElementById('modePhotoSq');
  if (btnSq) {
    btnSq.addEventListener('click', sendFullSquareToStage);
  }

  // Enganchar al botón "Cuerpo Entero" para que también la mande directo al escenario
  const btnWh = document.getElementById('modeWhole');
  if (btnWh) {
    btnWh.addEventListener('click', sendCleanLayerToStage);
  }

  // Cuando subís una foto nueva, esperar a que cargue real en el canvas y enviarla al escenario
  const origPrepare2 = prepareImage;
  prepareImage = function() {
    origPrepare2();
    if (rigMode === 'photoSq') sendFullSquareToStage();
    else if (rigMode === 'whole') sendCleanLayerToStage();
  };
})();
