const canvas = document.getElementById('drawCanvas'), ctx = canvas.getContext('2d');
const statusDiv = document.getElementById('status'), chkWhite = document.getElementById('chkRemoveWhite');
const bgTol = document.getElementById('bgTol'), trashBin = document.getElementById('trashBin');
const bopStyleSelect = document.getElementById('bopStyle'), puppet = document.getElementById('puppet');
const stageBg = document.getElementById('stageBg'), btnPlayPause = document.getElementById('btnPlayPause');
const bgPlayer = document.getElementById('bgPlayer'), btnPauseAll = document.getElementById('btnPauseAll');
const petalsContainer = document.getElementById('petalsContainer');

let sourceImg = null, rigMode = 'full', currentPart = 'head', pieceSize = 120, isAllPaused = false;
let polyPoints = new Array(), hoverPos = null, currentLang = 'es';
const cleanLayer = document.createElement('canvas');
cleanLayer.width = canvas.width; cleanLayer.height = canvas.height;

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
    clearAll: 'Limpiar todo', m5: '5 Partes', m2: 'Cabeza y Cuerpo', mSub: 'Cabeza + Cuerpo Sutil', mWhole: 'Cuerpo Entero',
    undoPt: '↩ Deshacer punto', cutPiece: '✂️ Cortar pieza', step2: '2. Escenario',
    baseBeat: 'Ritmo Base', speed: 'Vel', power: 'Fuerza', pieceSize: 'Tamaño:',
    pauseAll: '⏸ Pausar Anim.', resumeAll: '▶ Reanudar Anim.',
    parts: { head: 'Cabeza', body: 'Cuerpo', armL: 'Brazo Izq', armR: 'Brazo Der', legs: 'Piernas', whole: 'Cuerpo Entero' }
  },
  en: {
    changePhoto: 'Change Photo', addMusic: 'Add Music', removeWhite: 'Remove white bg', tolerance: 'Tolerance',
    settingsTitle: 'Settings', langLabel: 'Language:', themeLabel: 'UI Style:', step1: '1. Point-to-point crop',
    clearAll: 'Clear all', m5: '5 Parts', m2: 'Head & Body', mSub: 'Head + Subtle Body', mWhole: 'Full Body',
    undoPt: '↩ Undo point', cutPiece: '✂️ Cut piece', step2: '2. Stage',
    baseBeat: 'Base Beat', speed: 'Speed', power: 'Power', pieceSize: 'Size:',
    pauseAll: '⏸ Pause Anim.', resumeAll: '▶ Resume Anim.',
    parts: { head: 'Head', body: 'Body', armL: 'Left Arm', armR: 'Right Arm', legs: 'Legs', whole: 'Full Body' }
  },
  pt: {
    changePhoto: 'Mudar Foto', addMusic: 'Pôr Música', removeWhite: 'Tirar fundo branco', tolerance: 'Tolerância',
    settingsTitle: 'Configurações', langLabel: 'Idioma:', themeLabel: 'Estilo UI:', step1: '1. Recortar ponto a ponto',
    clearAll: 'Limpar tudo', m5: '5 Partes', m2: 'Cabeça e Corpo', mSub: 'Cabeça + Corpo Sutil', mWhole: 'Corpo Inteiro',
    undoPt: '↩ Desfazer ponto', cutPiece: '✂️ Cortar peça', step2: '2. Palco',
    baseBeat: 'Batida Base', speed: 'Vel', power: 'Força', pieceSize: 'Tamanho:',
    pauseAll: '⏸ Pausar Anim.', resumeAll: '▶ Retomar Anim.',
    parts: { head: 'Cabeça', body: 'Corpo', armL: 'Braço Esq', armR: 'Braço Dir', legs: 'Pernas', whole: 'Corpo Inteiro' }
  }
};
const btnWhole = document.createElement('button');
btnWhole.id = 'modeWhole';
btnWhole.setAttribute('data-i18n', 'mWhole');
btnWhole.textContent = i18n[currentLang].mWhole;
document.querySelector('.mode-toggle').appendChild(btnWhole);

function getPartsList(mode) {
  const p = i18n[currentLang].parts;
  if (mode === 'full') return [{id:'head',label:p.head},{id:'body',label:p.body},{id:'armL',label:p.armL},{id:'armR',label:p.armR},{id:'legs',label:p.legs}];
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
  const cCtx = cleanLayer.getContext('2d');
  cCtx.clearRect(0, 0, cleanLayer.width, cleanLayer.height);
  const s = Math.min(cleanLayer.width / sourceImg.width, cleanLayer.height / sourceImg.height);
  const w = sourceImg.width * s, h = sourceImg.height * s;
  cCtx.drawImage(sourceImg, (cleanLayer.width - w) / 2, (cleanLayer.height - h) / 2, w, h);
  if (chkWhite.checked) {
    const imgData = cCtx.getImageData(0, 0, cleanLayer.width, cleanLayer.height);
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
  ctx.strokeStyle = '#00f0ff'; ctx.lineWidth = 2; ctx.beginPath();
  ctx.moveTo(polyPoints.at(0).x, polyPoints.at(0).y);
  for (let i = 1; i < polyPoints.length; i++) ctx.lineTo(polyPoints.at(i).x, polyPoints.at(i).y);
  if (hoverPos) ctx.lineTo(hoverPos.x, hoverPos.y);
  ctx.stroke();

  polyPoints.forEach((p, idx) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, idx === 0 ? 6 : 4, 0, Math.PI * 2);
    ctx.fillStyle = idx === 0 ? '#22c55e' : '#ff007f';
    ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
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
  if (polyPoints.length >= 3) {
    const dist = Math.hypot(pt.x - polyPoints.at(0).x, pt.y - polyPoints.at(0).y);
    if (dist <= 12) { cutPolygon(); return; }
  }
  polyPoints.push(pt);
  redraw();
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
  let drag = false, ox = 0, oy = 0;
  const start = (e) => { drag = true; ox = e.clientX - el.offsetLeft; oy = e.clientY - el.offsetTop; };
  const move = (e) => { if (!drag) return; el.style.left = (e.clientX - ox) + 'px'; el.style.top = (e.clientY - oy) + 'px'; trashBin.classList.toggle('hover', isOverTrash(e.clientX, e.clientY)); };
  const end = (e) => {
    if (!drag) return; drag = false; trashBin.classList.remove('hover');
    if (isOverTrash(e.clientX, e.clientY)) {
      const id = el.getAttribute('data-part');
      document.getElementById('p-' + id).removeAttribute('src');
      document.getElementById('btn-' + id)?.classList.remove('done');
      el.style.top = defPos[id].top; el.style.left = defPos[id].left;
      const obj = getPartsList('full').find(p => p.id === id);
      if (obj) selectPart(obj.id, obj.label);
    }
  };
  el.onmousedown = start; window.addEventListener('mousemove', move); window.addEventListener('mouseup', end);
});

document.getElementById('bgSelect').onchange = (e) => { stageBg.style.backgroundImage = ''; stageBg.className = 'stage-bg bg-' + e.target.value; };
document.getElementById('bgFileInput').onchange = (e) => {
  const f = e.target.files.item(0); if (!f) return;
  const r = new FileReader();
  r.onload = (ev) => { stageBg.className = 'stage-bg'; stageBg.style.backgroundImage = 'url(' + ev.target.result + ')'; };
  r.readAsDataURL(f);
};

btnPauseAll.onclick = () => {
  isAllPaused = !isAllPaused;
  btnPauseAll.classList.toggle('paused', isAllPaused);
  btnPauseAll.textContent = isAllPaused ? i18n[currentLang].resumeAll : i18n[currentLang].pauseAll;
  applyPuppetClasses();
};

document.getElementById('btnScaleUp').onclick = () => { pieceSize = Math.min(200, pieceSize + 15); puppet.style.setProperty('--pSize', pieceSize + 'px'); };
document.getElementById('btnScaleDown').onclick = () => { pieceSize = Math.max(60, pieceSize - 15); puppet.style.setProperty('--pSize', pieceSize + 'px'); };

function setRigMode(m) {
  rigMode = m;
  document.getElementById('modeFull').classList.toggle('active', m === 'full');
  document.getElementById('modeSimple').classList.toggle('active', m === 'simple');
  document.getElementById('modeHeadSubtle').classList.toggle('active', m === 'headSubtle');
  btnWhole.classList.toggle('active', m === 'whole');
  document.getElementById('wrap-head').style.display = m === 'whole' ? 'none' : 'block';
  ['wrap-armL','wrap-armR','wrap-legs'].forEach(id => document.getElementById(id).style.display = m === 'full' ? 'block' : 'none');
  if (m === 'whole') { const b = document.getElementById('wrap-body'); b.style.top = '55px'; b.style.left = '135px'; }
  applyPuppetClasses();
  renderButtons();
}

function renderButtons() {
  const c = document.getElementById('partButtons'); c.innerHTML = '';
  const locksDiv = document.getElementById('partLocks'); locksDiv.innerHTML = '';
  const list = getPartsList(rigMode);

  list.forEach((p, i) => {
    const b = document.createElement('button');
    b.className = 'part-btn' + (p.id === currentPart ? ' active' : '');
    b.id = 'btn-' + p.id; b.textContent = p.label;
    b.onclick = () => selectPart(p.id, p.label);
    c.appendChild(b);

    const lb = document.createElement('button');
    const wrapEl = document.getElementById('wrap-' + p.id);
    const isLocked = wrapEl.classList.contains('paused-part');
    lb.className = 'lock-btn' + (isLocked ? ' locked' : '');
    lb.textContent = (isLocked ? '🔒 ' : '🔓 ') + p.label;
    lb.onclick = () => {
      wrapEl.classList.toggle('paused-part');
      const nowLocked = wrapEl.classList.contains('paused-part');
      lb.classList.toggle('locked', nowLocked);
      lb.textContent = (nowLocked ? '🔒 ' : '🔓 ') + p.label;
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
    const w = document.getElementById('wrap-' + id);
    w.classList.remove('paused-part');
    w.style.top = defPos[id].top; w.style.left = defPos[id].left;
  });
  document.querySelectorAll('.part-btn').forEach(b => b.classList.remove('done'));
  renderButtons();
}
document.getElementById('btnSettings').onclick = () => document.getElementById('settingsModal').classList.remove('hidden');
document.getElementById('btnCloseSettings').onclick = () => document.getElementById('settingsModal').classList.add('hidden');
document.getElementById('themeSelect').onchange = (e) => { document.body.className = e.target.value; };
document.getElementById('langSelect').onchange = (e) => {
  currentLang = e.target.value;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (i18n[currentLang][key]) el.textContent = i18n[currentLang][key];
  });
  btnPauseAll.textContent = isAllPaused ? i18n[currentLang].resumeAll : i18n[currentLang].pauseAll;
  renderButtons();
};

document.getElementById('fileInput').onchange = (e) => {
  const f = e.target.files.item(0); if (!f) return;
  const r = new FileReader();
  r.onload = (ev) => { const img = new Image(); img.onload = () => { sourceImg = img; resetAllParts(); prepareImage(); }; img.src = ev.target.result; };
  r.readAsDataURL(f);
};

chkWhite.onchange = prepareImage; bgTol.oninput = prepareImage;
document.getElementById('modeFull').onclick = () => setRigMode('full');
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

btnPlayPause.onclick = () => {
  if (!bgPlayer.src) return;
  if (bgPlayer.paused) { bgPlayer.play(); btnPlayPause.textContent = '⏸'; }
  else { bgPlayer.pause(); btnPlayPause.textContent = '▶'; }
};

document.getElementById('beatBtn').onclick = () => {
  if (playingKick) { clearInterval(beatInt); playingKick = false; return; }
  bgPlayer.pause();
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  playingKick = true;
  const kick = () => {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.setValueAtTime(140, audioCtx.currentTime); o.frequency.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
    g.gain.setValueAtTime(0.5, audioCtx.currentTime); g.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
    o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + 0.2);
  };
  kick();
  beatInt = setInterval(kick, parseFloat(document.getElementById('speedRange').value) * 1000);
};
const lobbyWrap = document.createElement('div');
lobbyWrap.style.cssText = 'display:flex; align-items:center; gap:4px;';
const lobbySelect = document.createElement('select');
lobbySelect.innerHTML = '<option value="off">🔇 Elevador: Off</option><option value="bossa">🎹 Lobby Bossa</option><option value="jazz">🎷 Ascensor Jazz</option><option value="chill">☁️ Sala Chill</option>';
const btnLobbyPause = document.createElement('button');
btnLobbyPause.className = 'btn-mini'; btnLobbyPause.textContent = '⏸'; btnLobbyPause.style.display = 'none';
lobbyWrap.appendChild(lobbySelect); lobbyWrap.appendChild(btnLobbyPause);
document.querySelector('.music-btn').parentNode.insertBefore(lobbyWrap, document.querySelector('.music-btn'));

let lobbyTimer = null, lobbyStep = 0, isLobbyPaused = false;
function stopLobbyMusic() { if (lobbyTimer) { clearInterval(lobbyTimer); lobbyTimer = null; } lobbySelect.value = 'off'; isLobbyPaused = false; btnLobbyPause.style.display = 'none'; }
function playLobbyNote(freq, dur, type = 'triangle', vol = 0.08) {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  const now = audioCtx.currentTime, osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now); gain.gain.exponentialRampToValueAtTime(vol, now + 0.04); gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(gain); gain.connect(audioCtx.destination); osc.start(now); osc.stop(now + dur + 0.05);
}

const lobbyTracks = {
  bossa: { tempo: 360, melody: [329.6,0,392,440,392,329.6,293.7,0,261.6,293.7,329.6,0,293.7,246.9,261.6,0], bass: [130.8,0,196,0,146.8,0,220,0,130.8,0,196,0,196,0,130.8,0] },
  jazz: { tempo: 420, melody: [523.3,493.9,440,392,440,0,349.2,392,440,392,329.6,293.7,329.6,0,261.6,0], bass: [174.6,0,174.6,0,164.8,0,164.8,0,146.8,0,196,0,130.8,0,196,0] },
  chill: { tempo: 480, melody: [440,0,523.3,0,659.3,587.3,523.3,0,392,0,493.9,0,587.3,523.3,440,0], bass: [110,0,164.8,0,110,0,164.8,0,98,0,146.8,0,130.8,0,164.8,0] },
  xmas: { tempo: 300, melody: [329.6,329.6,329.6,0,329.6,329.6,329.6,0,329.6,392,261.6,293.7,329.6,0,0,0], bass: [130.8,0,196,0,130.8,0,196,0,130.8,0,196,0,130.8,196,130.8,0] }
};

function startLobbyLoop() {
  if (lobbyTimer) { clearInterval(lobbyTimer); lobbyTimer = null; }
  const mode = lobbySelect.value; if (mode === 'off') return;
  bgPlayer.pause(); btnPlayPause.style.display = 'none';
  if (playingKick) { clearInterval(beatInt); playingKick = false; }
  lobbyStep = 0; const track = lobbyTracks[mode];
  const tick = () => {
    const idx = lobbyStep % track.melody.length;
    if (track.melody[idx] > 0) playLobbyNote(track.melody[idx], 0.45, 'sine', 0.09);
    if (track.bass[idx] > 0) playLobbyNote(track.bass[idx], 0.4, 'triangle', 0.07);
    lobbyStep++;
  };
  tick(); lobbyTimer = setInterval(tick, track.tempo);
}

lobbySelect.onchange = () => { isLobbyPaused = false; btnLobbyPause.textContent = '⏸'; btnLobbyPause.style.display = lobbySelect.value === 'off' ? 'none' : 'inline-block'; startLobbyLoop(); };
btnLobbyPause.onclick = () => {
  if (lobbySelect.value === 'off') return;
  if (!isLobbyPaused) { isLobbyPaused = true; clearInterval(lobbyTimer); lobbyTimer = null; btnLobbyPause.textContent = '▶'; }
  else { isLobbyPaused = false; btnLobbyPause.textContent = '⏸'; startLobbyLoop(); }
};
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

const themeSel = document.getElementById('themeSelect'), optXmasTheme = document.createElement('option'); optXmasTheme.value = 'theme-xmas'; themeSel.appendChild(optXmasTheme);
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
  if (hbDownloads < 3) {
    hbDownloads++; localStorage.setItem('hb_xmas_count', hbDownloads); updateXmasLockStatus();
    if (hbDownloads === 3) statusDiv.innerHTML = '🎉 <b>¡Desbloqueaste la UI y Música de Navidad!</b>';
  }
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

const faviconLink = document.createElement('link');
faviconLink.rel = 'icon';
faviconLink.type = 'image/svg+xml';
faviconLink.href = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://w3.org" viewBox="0 0 100 100"><circle cx="50" cy="55" r="38" fill="#1e2436" stroke="#00f0ff" stroke-width="5"/><polygon points="18,38 14,10 42,24" fill="#1e2436" stroke="#00f0ff" stroke-width="4"/><polygon points="82,38 86,10 58,24" fill="#1e2436" stroke="#00f0ff" stroke-width="4"/><circle cx="36" cy="52" r="6" fill="#00f0ff"/><circle cx="64" cy="52" r="6" fill="#00f0ff"/><polygon points="45,62 55,62 50,68" fill="#ff007f"/><path d="M40,73 Q50,82 60,73" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/></svg>');
document.head.appendChild(faviconLink);

renderButtons();
// Actualización de pistas completas, largas y variadas con acordes
Object.assign(lobbyTracks, {
  bossa: {
    tempo: 260,
    melody: [
      392.0,0,329.6,329.6,293.7,0,392.0,0, 329.6,0,329.6,293.7,392.0,0,329.6,0,
      349.2,0,329.6,329.6,293.7,293.7,261.6,0, 293.7,0,261.6,261.6,246.9,0,261.6,0,
      440.0,0,392.0,349.2,329.6,0,392.0,0, 493.9,0,440.0,392.0,349.2,0,329.6,0,
      293.7,0,329.6,349.2,392.0,0,329.6,0, 293.7,0,246.9,0,261.6,0,0,0
    ],
    bass: [
      130.8,0,196.0,130.8, 130.8,0,196.0,0, 146.8,0,220.0,146.8, 146.8,0,220.0,0,
      174.6,0,261.6,174.6, 164.8,0,246.9,0, 146.8,0,196.0,0, 130.8,0,196.0,0,
      174.6,0,261.6,0, 164.8,0,246.9,0, 146.8,0,220.0,0, 196.0,0,293.7,0,
      146.8,0,220.0,0, 196.0,0,246.9,0, 130.8,0,196.0,0, 130.8,0,0,0
    ],
    chord: [
      261.6,0,0,0, 261.6,0,0,0, 293.7,0,0,0, 293.7,0,0,0,
      349.2,0,0,0, 329.6,0,0,0, 293.7,0,0,0, 261.6,0,0,0,
      349.2,0,0,0, 329.6,0,0,0, 293.7,0,0,0, 392.0,0,0,0,
      293.7,0,0,0, 392.0,0,0,0, 261.6,0,0,0, 261.6,0,0,0
    ]
  },
  jazz: {
    tempo: 220,
    melody: [
      370.0,0,440.0,0,554.4,0,440.0,0, 370.0,293.7,293.7,293.7,0,0,0,0,
      277.2,293.7,370.0,440.0,554.4,0,440.0,0, 370.0,0,659.3,0,622.3,587.3,0,0,
      493.9,0,392.0,0,329.6,0,554.4,0, 440.0,0,370.0,0,293.7,0,493.9,0,
      440.0,392.0,370.0,329.6,293.7,0,329.6,0, 370.0,0,0,0,293.7,0,0,0
    ],
    bass: [
      146.8,0,220.0,0, 146.8,0,220.0,0, 146.8,0,146.8,146.8, 0,0,185.0,0,
      196.0,0,246.9,0, 185.0,0,220.0,0, 164.8,0,246.9,0, 220.0,0,277.2,0,
      196.0,0,293.7,0, 164.8,0,246.9,0, 146.8,0,220.0,0, 123.5,0,185.0,0,
      164.8,0,220.0,0, 146.8,0,220.0,0, 146.8,0,0,0,146.8,0,0,0
    ],
    chord: [
      293.7,0,0,0, 293.7,0,0,0, 293.7,0,0,0, 0,0,0,0,
      392.0,0,0,0, 370.0,0,0,0, 329.6,0,0,0, 440.0,0,0,0,
      392.0,0,0,0, 329.6,0,0,0, 293.7,0,0,0, 246.9,0,0,0,
      329.6,0,0,0, 293.7,0,0,0, 293.7,0,0,0, 0,0,0,0
    ]
  },
  chill: {
    tempo: 320,
    melody: [
      659.3,0,587.3,523.3, 493.9,0,523.3,0, 440.0,0,392.0,0, 329.6,0,0,0,
      349.2,0,440.0,523.3, 659.3,0,587.3,0, 493.9,0,392.0,440.0, 493.9,0,0,0,
      523.3,0,659.3,784.0, 698.5,0,659.3,0, 587.3,0,523.3,493.9, 440.0,0,0,0,
      392.0,0,493.9,587.3, 523.3,0,493.9,0, 440.0,0,0,0, 0,0,0,0
    ],
    bass: [
      110.0,0,164.8,0, 110.0,0,164.8,0, 98.0,0,146.8,0, 98.0,0,146.8,0,
      87.3,0,130.8,0, 87.3,0,130.8,0, 98.0,0,146.8,0, 98.0,0,146.8,0,
      130.8,0,196.0,0, 110.0,0,164.8,0, 146.8,0,220.0,0, 110.0,0,164.8,0,
      98.0,0,146.8,0, 130.8,0,196.0,0, 110.0,0,0,0, 110.0,0,0,0
    ],
    chord: [
      220.0,0,0,0, 220.0,0,0,0, 196.0,0,0,0, 196.0,0,0,0,
      174.6,0,0,0, 174.6,0,0,0, 196.0,0,0,0, 196.0,0,0,0,
      261.6,0,0,0, 220.0,0,0,0, 293.7,0,0,0, 220.0,0,0,0,
      196.0,0,0,0, 261.6,0,0,0, 220.0,0,0,0, 0,0,0,0
    ]
  },
  xmas: {
    tempo: 220,
    melody: [
      // Jingle Bells estribillo completo
      329.6,0,329.6,0,329.6,0,0,0, 329.6,0,329.6,0,329.6,0,0,0,
      329.6,0,392.0,0,261.6,0,293.7,0, 329.6,0,0,0,0,0,0,0,
      349.2,0,349.2,0,349.2,0,349.2,0, 349.2,0,329.6,0,329.6,0,329.6,329.6,
      329.6,0,293.7,0,293.7,0,329.6,0, 293.7,0,0,0,392.0,0,0,0,
      329.6,0,329.6,0,329.6,0,0,0, 329.6,0,329.6,0,329.6,0,0,0,
      329.6,0,392.0,0,261.6,0,293.7,0, 329.6,0,0,0,0,0,0,0,
      349.2,0,349.2,0,349.2,0,349.2,0, 349.2,0,329.6,0,329.6,0,329.6,329.6,
      392.0,0,392.0,0,349.2,0,293.7,0, 261.6,0,0,0,0,0,0,0,
      // Puente a We Wish You a Merry Christmas
      196.0,0,261.6,0,261.6,293.7,261.6,246.9, 220.0,0,220.0,0,220.0,0,0,0,
      293.7,0,293.7,329.6,293.7,261.6,246.9,0, 196.0,0,196.0,0,329.6,0,329.6,349.2,
      329.6,293.7,261.6,0,220.0,0,196.0,196.0, 220.0,0,293.7,0,246.9,0,261.6,0
    ],
    bass: [
      130.8,0,196.0,0,130.8,0,196.0,0, 130.8,0,196.0,0,130.8,0,196.0,0,
      130.8,0,196.0,0,130.8,0,196.0,0, 130.8,0,196.0,0,130.8,0,196.0,0,
      174.6,0,261.6,0,174.6,0,261.6,0, 130.8,0,196.0,0,130.8,0,196.0,0,
      146.8,0,220.0,0,146.8,0,220.0,0, 196.0,0,293.7,0,196.0,0,293.7,0,
      130.8,0,196.0,0,130.8,0,196.0,0, 130.8,0,196.0,0,130.8,0,196.0,0,
      130.8,0,196.0,0,130.8,0,196.0,0, 130.8,0,196.0,0,130.8,0,196.0,0,
      174.6,0,261.6,0,174.6,0,261.6,0, 130.8,0,196.0,0,130.8,0,196.0,0,
      196.0,0,293.7,0,196.0,0,293.7,0, 130.8,0,196.0,0,130.8,0,0,0,
      130.8,0,130.8,0,196.0,0,130.8,0, 174.6,0,174.6,0,261.6,0,174.6,0,
      196.0,0,196.0,0,293.7,0,196.0,0, 130.8,0,130.8,0,164.8,0,164.8,0,
      174.6,0,174.6,0,130.8,0,130.8,0, 174.6,0,196.0,0,196.0,0,130.8,0
    ],
    chord: [
      261.6,0,0,0,0,0,0,0, 261.6,0,0,0,0,0,0,0,
      261.6,0,0,0,0,0,0,0, 261.6,0,0,0,0,0,0,0,
      349.2,0,0,0,0,0,0,0, 261.6,0,0,0,0,0,0,0,
      293.7,0,0,0,0,0,0,0, 392.0,0,0,0,0,0,0,0,
      261.6,0,0,0,0,0,0,0, 261.6,0,0,0,0,0,0,0,
      261.6,0,0,0,0,0,0,0, 261.6,0,0,0,0,0,0,0,
      349.2,0,0,0,0,0,0,0, 261.6,0,0,0,0,0,0,0,
      392.0,0,0,0,0,0,0,0, 261.6,0,0,0,0,0,0,0,
      261.6,0,0,0,0,0,0,0, 349.2,0,0,0,0,0,0,0,
      392.0,0,0,0,0,0,0,0, 261.6,0,0,0,329.6,0,0,0,
      349.2,0,0,0,261.6,0,0,0, 349.2,0,392.0,0,261.6,0,0,0
    ]
  }
});

// Mejorar el motor de reproducción para que suenen melodía + bajo + acordes suaves
startLobbyLoop = function() {
  if (lobbyTimer) { clearInterval(lobbyTimer); lobbyTimer = null; }
  const mode = lobbySelect.value; if (mode === 'off') return;
  bgPlayer.pause(); btnPlayPause.style.display = 'none';
  if (playingKick) { clearInterval(beatInt); playingKick = false; }
  lobbyStep = 0;
  const track = lobbyTracks[mode];
  const tick = () => {
    const idx = lobbyStep % track.melody.length;
    if (track.melody[idx] > 0) playLobbyNote(track.melody[idx], 0.38, mode === 'xmas' ? 'triangle' : 'sine', 0.085);
    if (track.bass[idx] > 0) playLobbyNote(track.bass[idx], 0.35, 'triangle', 0.065);
    if (track.chord && track.chord[idx] > 0) playLobbyNote(track.chord[idx] * 1.25, 0.7, 'sine', 0.03);
    lobbyStep++;
  };
  tick();
  lobbyTimer = setInterval(tick, track.tempo);
};
Object.assign(lobbyTracks, {
  bossa: {
    tempo: 210, wave: 'sine',
    melody: [
      523.3,0,493.9,440.0, 392.0,0,329.6,0, 349.2,0,440.0,523.3, 493.9,0,392.0,0,
      329.6,0,293.7,261.6, 293.7,0,349.2,0, 392.0,0,493.9,587.3, 523.3,0,0,0,
      659.3,0,587.3,523.3, 493.9,0,440.0,0, 392.0,0,349.2,329.6, 293.7,0,349.2,0,
      440.0,0,392.0,349.2, 329.6,0,293.7,0, 261.6,0,392.0,0, 261.6,0,0,0
    ],
    bass: [
      130.8,0,196.0,130.8, 164.8,0,246.9,0, 174.6,0,261.6,174.6, 196.0,0,293.7,0,
      146.8,0,220.0,146.8, 196.0,0,293.7,0, 130.8,0,196.0,0, 130.8,0,196.0,0,
      174.6,0,261.6,0, 164.8,0,246.9,0, 146.8,0,220.0,0, 196.0,0,293.7,0,
      146.8,0,220.0,0, 196.0,0,246.9,0, 130.8,0,196.0,0, 130.8,0,0,0
    ]
  },
  jazz: {
    tempo: 185, wave: 'triangle',
    melody: [
      220.0,0,261.6,293.7, 311.1,329.6,0,392.0, 440.0,0,392.0,329.6, 293.7,261.6,220.0,0,
      196.0,0,220.0,261.6, 293.7,0,329.6,0, 392.0,329.6,293.7,261.6, 220.0,0,0,0,
      329.6,0,392.0,440.0, 466.2,523.3,0,587.3, 659.3,0,587.3,523.3, 466.2,440.0,392.0,0,
      440.0,0,392.0,329.6, 311.1,293.7,261.6,220.0, 196.0,0,220.0,0, 220.0,0,0,0
    ],
    bass: [
      110.0,110.0,0,130.8, 146.8,0,164.8,0, 110.0,0,164.8,0, 146.8,0,130.8,0,
      98.0,98.0,0,123.5, 146.8,0,174.6,0, 164.8,0,196.0,0, 110.0,0,164.8,0,
      164.8,164.8,0,196.0, 220.0,0,246.9,0, 164.8,0,246.9,0, 220.0,0,196.0,0,
      146.8,0,130.8,0, 110.0,0,98.0,0, 110.0,0,164.8,0, 110.0,0,0,0
    ]
  },
  chill: {
    tempo: 380, wave: 'sine',
    melody: [
      784.0,0,0,659.3, 587.3,0,523.3,0, 659.3,0,0,0, 493.9,0,523.3,0,
      587.3,0,0,493.9, 440.0,0,392.0,0, 440.0,0,0,0, 0,0,523.3,0,
      880.0,0,784.0,0, 698.5,0,659.3,0, 587.3,0,659.3,0, 784.0,0,0,0,
      659.3,0,587.3,0, 523.3,0,493.9,0, 523.3,0,0,0, 0,0,0,0
    ],
    bass: [
      130.8,0,0,0, 196.0,0,0,0, 110.0,0,0,0, 164.8,0,0,0,
      87.3,0,0,0, 130.8,0,0,0, 98.0,0,0,0, 146.8,0,0,0,
      174.6,0,0,0, 261.6,0,0,0, 164.8,0,0,0, 246.9,0,0,0,
      146.8,0,0,0, 196.0,0,0,0, 130.8,0,0,0, 130.8,0,0,0
    ]
  }
});
lobbyTracks.xmas = {
  tempo: 195, wave: 'triangle',
  melody: [
    // Verso 1: Dashing through the snow...
    196.0,0,329.6,0,293.7,0,261.6,0, 196.0,0,0,0,0,0,196.0,196.0,
    196.0,0,329.6,0,293.7,0,261.6,0, 220.0,0,0,0,0,0,0,0,
    220.0,0,349.2,0,329.6,0,293.7,0, 246.9,0,0,0,0,0,0,0,
    392.0,0,392.0,0,349.2,0,293.7,0, 329.6,0,0,0,0,0,0,0,
    // Verso 2: O'er the fields we go...
    196.0,0,329.6,0,293.7,0,261.6,0, 196.0,0,0,0,0,0,0,0,
    196.0,0,329.6,0,293.7,0,261.6,0, 220.0,0,0,0,0,0,220.0,0,
    220.0,0,349.2,0,329.6,0,293.7,0, 392.0,0,392.0,0,392.0,0,392.0,0,
    440.0,0,392.0,0,349.2,0,293.7,0, 261.6,0,0,0,392.0,0,0,0,
    // Estribillo: Jingle bells, jingle bells...
    329.6,0,329.6,0,329.6,0,0,0, 329.6,0,329.6,0,329.6,0,0,0,
    329.6,0,392.0,0,261.6,0,293.7,0, 329.6,0,0,0,0,0,0,0,
    349.2,0,349.2,0,349.2,0,349.2,0, 349.2,0,329.6,0,329.6,0,329.6,329.6,
    329.6,0,293.7,0,293.7,0,329.6,0, 293.7,0,0,0,392.0,0,0,0,
    329.6,0,329.6,0,329.6,0,0,0, 329.6,0,329.6,0,329.6,0,0,0,
    329.6,0,392.0,0,261.6,0,293.7,0, 329.6,0,0,0,0,0,0,0,
    349.2,0,349.2,0,349.2,0,349.2,0, 349.2,0,329.6,0,329.6,0,329.6,329.6,
    392.0,0,392.0,0,349.2,0,293.7,0, 261.6,0,0,0,0,0,0,0,
    // Final: We Wish You a Merry Christmas
    196.0,0,261.6,0,261.6,293.7,261.6,246.9, 220.0,0,220.0,0,220.0,0,0,0,
    293.7,0,293.7,329.6,293.7,261.6,246.9,0, 196.0,0,196.0,0,329.6,0,329.6,349.2,
    329.6,293.7,261.6,0,220.0,0,196.0,196.0, 220.0,0,293.7,0,246.9,0,261.6,0
  ],
  bass: [
    130.8,0,196.0,0,130.8,0,196.0,0, 130.8,0,196.0,0,130.8,0,196.0,0,
    130.8,0,196.0,0,130.8,0,196.0,0, 174.6,0,261.6,0,174.6,0,261.6,0,
    174.6,0,261.6,0,174.6,0,261.6,0, 196.0,0,293.7,0,196.0,0,293.7,0,
    196.0,0,293.7,0,196.0,0,293.7,0, 130.8,0,196.0,0,130.8,0,196.0,0,
    130.8,0,196.0,0,130.8,0,196.0,0, 130.8,0,196.0,0,130.8,0,196.0,0,
    130.8,0,196.0,0,130.8,0,196.0,0, 174.6,0,261.6,0,174.6,0,261.6,0,
    174.6,0,261.6,0,174.6,0,261.6,0, 196.0,0,293.7,0,196.0,0,293.7,0,
    196.0,0,293.7,0,196.0,0,293.7,0, 130.8,0,196.0,0,130.8,0,196.0,0,
    130.8,0,196.0,0,130.8,0,196.0,0, 130.8,0,196.0,0,130.8,0,196.0,0,
    130.8,0,196.0,0,130.8,0,196.0,0, 130.8,0,196.0,0,130.8,0,196.0,0,
    174.6,0,261.6,0,174.6,0,261.6,0, 130.8,0,196.0,0,130.8,0,196.0,0,
    146.8,0,220.0,0,146.8,0,220.0,0, 196.0,0,293.7,0,196.0,0,293.7,0,
    130.8,0,196.0,0,130.8,0,196.0,0, 130.8,0,196.0,0,130.8,0,196.0,0,
    130.8,0,196.0,0,130.8,0,196.0,0, 130.8,0,196.0,0,130.8,0,196.0,0,
    174.6,0,261.6,0,174.6,0,261.6,0, 130.8,0,196.0,0,130.8,0,196.0,0,
    196.0,0,293.7,0,196.0,0,293.7,0, 130.8,0,196.0,0,130.8,0,0,0,
    130.8,0,130.8,0,196.0,0,130.8,0, 174.6,0,174.6,0,261.6,0,174.6,0,
    196.0,0,196.0,0,293.7,0,196.0,0, 130.8,0,130.8,0,164.8,0,164.8,0,
    174.6,0,174.6,0,130.8,0,130.8,0, 174.6,0,196.0,0,196.0,0,130.8,0
  ]
};

startLobbyLoop = function() {
  if (lobbyTimer) { clearInterval(lobbyTimer); lobbyTimer = null; }
  const mode = lobbySelect.value; if (mode === 'off') return;
  bgPlayer.pause(); btnPlayPause.style.display = 'none';
  if (playingKick) { clearInterval(beatInt); playingKick = false; }
  lobbyStep = 0;
  const track = lobbyTracks[mode];
  const tick = () => {
    const idx = lobbyStep % track.melody.length;
    if (track.melody[idx] > 0) playLobbyNote(track.melody[idx], 0.35, track.wave || 'sine', 0.09);
    if (track.bass[idx] > 0) playLobbyNote(track.bass[idx], 0.32, 'triangle', 0.07);
    lobbyStep++;
  };
  tick();
  lobbyTimer = setInterval(tick, track.tempo);
};
// Generar ícono PNG real de cabeza de gato para pestaña y acceso directo
(function() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const x = c.getContext('2d');

  // Orejas
  x.fillStyle = '#1e2436'; x.strokeStyle = '#00f0ff'; x.lineWidth = 6; x.lineJoin = 'round';
  x.beginPath(); x.moveTo(24, 52); x.lineTo(18, 14); x.lineTo(54, 32); x.closePath(); x.fill(); x.stroke();
  x.beginPath(); x.moveTo(104, 52); x.lineTo(110, 14); x.lineTo(74, 32); x.closePath(); x.fill(); x.stroke();

  // Cabeza
  x.beginPath(); x.arc(64, 70, 46, 0, Math.PI * 2); x.fill(); x.stroke();

  // Ojos neón
  x.fillStyle = '#00f0ff';
  x.beginPath(); x.arc(46, 66, 7, 0, Math.PI * 2); x.fill();
  x.beginPath(); x.arc(82, 66, 7, 0, Math.PI * 2); x.fill();

  // Nariz rosa
  x.fillStyle = '#ff007f';
  x.beginPath(); x.moveTo(57, 78); x.lineTo(71, 78); x.lineTo(64, 86); x.closePath(); x.fill();

  // Boca
  x.strokeStyle = '#ffffff'; x.lineWidth = 4; x.lineCap = 'round';
  x.beginPath(); x.moveTo(52, 93); x.quadraticCurveTo(64, 103, 76, 93); x.stroke();

  const pngUrl = c.toDataURL('image/png');
  let link = document.getElementById('catIcon') || document.querySelector("link[rel*='icon']");
  if (!link) { link = document.createElement('link'); link.rel = 'icon'; document.head.appendChild(link); }
  link.type = 'image/png';
  link.href = pngUrl;
})();
// Soporte táctil completo (Touch) para arrastrar piezas con el dedo en celular y tablet
document.querySelectorAll('.piece').forEach(el => {
  let tDrag = false, tox = 0, toy = 0;

  el.addEventListener('touchstart', (e) => {
    const t = e.touches.item(0);
    if (!t) return;
    tDrag = true;
    tox = t.clientX - el.offsetLeft;
    toy = t.clientY - el.offsetTop;
    e.preventDefault();
  }, { passive: false });

  window.addEventListener('touchmove', (e) => {
    if (!tDrag) return;
    const t = e.touches.item(0);
    if (!t) return;
    el.style.left = (t.clientX - tox) + 'px';
    el.style.top = (t.clientY - toy) + 'px';
    trashBin.classList.toggle('hover', isOverTrash(t.clientX, t.clientY));
    e.preventDefault();
  }, { passive: false });

  window.addEventListener('touchend', (e) => {
    if (!tDrag) return;
    tDrag = false;
    const t = e.changedTouches.item(0);
    trashBin.classList.remove('hover');
    if (t && isOverTrash(t.clientX, t.clientY)) {
      const id = el.getAttribute('data-part');
      document.getElementById('p-' + id).removeAttribute('src');
      document.getElementById('btn-' + id)?.classList.remove('done');
      el.style.top = defPos[id].top;
      el.style.left = defPos[id].left;
    }
  });
});
// Adaptar dinámicamente la altura del lienzo según la altura de la imagen subida
const origPrepare = prepareImage;
prepareImage = function() {
  if (!sourceImg) return;
  const ratio = sourceImg.height / sourceImg.width;
  const baseW = 395;
  const dynamicH = ratio > 1 ? Math.min(720, Math.round(baseW * ratio)) : 290;

  canvas.width = baseW;
  canvas.height = dynamicH;
  cleanLayer.width = baseW;
  cleanLayer.height = dynamicH;

  origPrepare();
};

// Restaurar la altura original al tocar "Limpiar todo"
document.getElementById('btnReset').addEventListener('click', () => {
  if (!sourceImg) return;
  sourceImg = null;
  canvas.width = 395;
  canvas.height = 290;
  cleanLayer.width = 395;
  cleanLayer.height = 290;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
});
// Renderizar el lienzo de recorte en Alta Definición (800px) para no perder nitidez
prepareImage = function() {
  if (!sourceImg) return;
  const ratio = sourceImg.height / sourceImg.width;
  const hdW = 800;
  const hdH = ratio > 1 ? Math.min(1450, Math.round(hdW * ratio)) : 580;

  canvas.width = hdW;
  canvas.height = hdH;
  cleanLayer.width = hdW;
  cleanLayer.height = hdH;

  const cCtx = cleanLayer.getContext('2d');
  cCtx.imageSmoothingEnabled = true;
  cCtx.imageSmoothingQuality = 'high';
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
};
// Ajustar proporción exacta (1:1 si es cuadrada, y alargada solo un poco si es alta, siempre en HD)
prepareImage = function() {
  if (!sourceImg) return;
  const ratio = sourceImg.height / sourceImg.width;
  const hdW = 800;
  // Si es cuadrada (ratio ~1) queda 800x800; si es alta se alarga solo un poco (tope 1060)
  const clampedRatio = Math.max(0.85, Math.min(1.32, ratio));
  const hdH = Math.round(hdW * clampedRatio);

  canvas.width = hdW;
  canvas.height = hdH;
  cleanLayer.width = hdW;
  cleanLayer.height = hdH;

  const cCtx = cleanLayer.getContext('2d');
  cCtx.imageSmoothingEnabled = true;
  cCtx.imageSmoothingQuality = 'high';
  cCtx.clearRect(0, 0, hdW, hdH);

  // Encajar la imagen manteniendo su proporción original exacta sin estirarla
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
};
// Arrancar directamente en "Cabeza y Cuerpo" en lugar de 5 Partes
setRigMode('simple');
// Eliminar por completo el botón "5 Partes" y activar "Cabeza y Cuerpo"
document.getElementById('modeFull')?.remove();
setRigMode('simple');
// Música de Elevador + Pausa
const lobbyWrap = document.createElement('div');
lobbyWrap.style.cssText = 'display:flex; align-items:center; gap:4px;';
const lobbySelect = document.createElement('select');
lobbySelect.innerHTML = '<option value="off">🔇 Elevador: Off</option><option value="bossa">🎹 Lobby Bossa</option><option value="jazz">🎷 Ascensor Jazz</option><option value="chill">☁️ Sala Chill</option>';
const btnLobbyPause = document.createElement('button');
btnLobbyPause.className = 'btn-mini'; btnLobbyPause.textContent = '⏸'; btnLobbyPause.style.display = 'none';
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
    if (track.melody[idx] > 0) playLobbyNote(track.melody[idx], 0.35, track.wave || 'sine', 0.09);
    if (track.bass[idx] > 0) playLobbyNote(track.bass[idx], 0.32, 'triangle', 0.07);
    lobbyStep++;
  };
  tick(); lobbyTimer = setInterval(tick, track.tempo);
}

lobbySelect.onchange = () => { isLobbyPaused = false; btnLobbyPause.textContent = '⏸'; btnLobbyPause.style.display = lobbySelect.value === 'off' ? 'none' : 'inline-block'; startLobbyLoop(); };
btnLobbyPause.onclick = () => { if (lobbySelect.value === 'off') return; if (!isLobbyPaused) { isLobbyPaused = true; clearInterval(lobbyTimer); lobbyTimer = null; btnLobbyPause.textContent = '▶'; } else { isLobbyPaused = false; btnLobbyPause.textContent = '⏸'; startLobbyLoop(); } };
document.getElementById('musicInput').addEventListener('click', stopLobbyMusic);
document.getElementById('beatBtn').addEventListener('click', stopLobbyMusic);
// Navidad + Botón Descargar Headbop + Guardado automático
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

const themeSel = document.getElementById('themeSelect');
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
