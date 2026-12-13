import './style.css';
import { ToyWorld } from './world.js';
import { PARTS, CARS, COLORS, PRESETS, MAX_PIECES, compileTrack, createRide, stepRide, validSave } from './physics.js';

const $ = id => document.getElementById(id);
const SAVE_KEY = 'brick-coaster:build:v1';
const clone = value => structuredClone(value);
let pieces = clone(PRESETS.playground.pieces), car = 'comet', selected = 'straight', color = COLORS[0];
let track, world, ride = null, paused = false, launchPower = 1, resultTimer;
let history = [], future = [], toastTimer, lastFocus;
let storageNotice = '';
let audio = null, soundOn = false;

function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3400);
}

function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ pieces, car, launchPower }));
    $('save-status').innerHTML = '<i></i> Saved on this device';
    $('save-status').classList.remove('save-error');
    $('save-status').title = 'Your track is saved in this browser on this device.';
  } catch (error) {
    console.warn('Could not save your coaster:', error);
    $('save-status').textContent = 'Not saved';
    $('save-status').classList.add('save-error');
    $('save-status').title = 'Device storage is unavailable or full. Keep this tab open to keep your track.';
    toast('Storage is unavailable. Your build stays here until you close this tab.');
  }
}

function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (!validSave(saved)) {
      storageNotice = 'That saved track could not be opened. A starter track is ready instead.';
      return;
    }
    pieces = saved.pieces;
    car = saved.car;
    if (Number.isFinite(saved.launchPower) && saved.launchPower >= 0.75 && saved.launchPower <= 1.35) launchPower = saved.launchPower;
  } catch (error) {
    console.warn('Could not open saved coaster:', error);
    storageNotice = 'Device storage could not be read. You can still build and play.';
  }
}

function partIcon(type) {
  const paths = {
    straight: '<path d="M8 24 43 9M12 29 47 14"/>',
    long: '<path d="M3 26 48 7M7 31 52 12"/><path d="m22 13 5 8" opacity=".3"/>',
    left: '<path d="M9 29V17Q9 5 25 7l19 7M16 31V19q0-7 10-5l15 6"/>',
    right: '<path d="m10 22 17-11q14-8 20 2v13M14 28l17-10q9-4 9 2v9"/>',
    up: '<path d="m7 29 15-6L42 6M13 33l14-6L48 10"/><path d="M24 24V12M42 8v17" opacity=".3"/>',
    down: '<path d="m7 8 21 16 15 3M12 4l21 15 15 3"/><path d="M10 8v18M31 22v8" opacity=".3"/>',
    gap: '<path d="m5 25 12-6m19-8 12-6M10 31l12-6m19-8 12-6"/><path d="M21 19q8-15 17-5" stroke-dasharray="2 3" stroke-width="2"/>',
    boost: '<path d="M7 26 43 9M12 31 48 14"/><path d="m22 16 5 3-5 7m10-15 5 3-5 7" stroke-width="2.5"/>',
  };
  return `<svg viewBox="0 0 56 36" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[type]}</svg>`;
}

function carIcon(id) {
  const body = CARS[id].color;
  const wheels = id === 'rover' ? 10 : 8;
  return `<svg viewBox="0 0 140 85" aria-hidden="true">
    <ellipse cx="70" cy="68" rx="49" ry="7" fill="#435c4210"/>
    ${id === 'bolt' ? `<path d="M31 44V24h10v20" fill="#536661"/><path d="m22 27 24-7 10 5-24 7z" fill="${body}"/>` : ''}
    <path d="m24 48 52-17 42 13-51 20z" fill="${body}"/>
    <path d="m24 48 43 14v12L24 60z" fill="${body}" filter="brightness(.88)"/>
    <path d="m67 62 51-18v13L67 74z" fill="${body}"/>
    <path d="m48 42 28-10 20 8-28 11z" fill="#b8dbd2"/>
    <path d="m48 42 20 9v9l-20-8z" fill="#8bbeba"/>
    <path d="m68 51 28-11v8L68 60z" fill="#b8ded6"/>
    <path d="m51 39 15-5 12 4-15 6z" fill="#5b7873"/>
    <ellipse cx="62" cy="33" rx="6" ry="7" fill="#ebc94d"/>
    <path d="M55 32q0-10 9-9 7 0 6 8z" fill="#fcf3d9"/>
    <circle cx="43" cy="65" r="${wheels}" fill="#354447"/><circle cx="43" cy="65" r="4" fill="#ece1ba"/>
    <circle cx="98" cy="62" r="${wheels}" fill="#354447"/><circle cx="98" cy="62" r="4" fill="#ece1ba"/>
    <ellipse cx="94" cy="44" rx="5" ry="3" fill="#ffffff55"/><ellipse cx="106" cy="48" rx="5" ry="3" fill="#ffffff55"/>
    ${id === 'rocket' ? '<path d="m28 47-17 1 11 8z" fill="#e9b748"/><path d="m30 40 14-4v12l-14 5z" fill="#e4dfe2"/>' : ''}
    ${id === 'rover' ? `<path d="M43 40V24l32-9 24 10v19" fill="none" stroke="${body}" stroke-width="5"/>` : ''}
  </svg>`;
}

function renderPalettes() {
  $('parts').innerHTML = Object.entries(PARTS).map(([id, part]) =>
    `<button class="part" data-part="${id}" aria-label="${part.name}" aria-pressed="${selected === id}" title="${part.hint}">${partIcon(id)}<span>${part.name}</span></button>`).join('');
  const names = ['Poppy red', 'Sunshine yellow', 'Ocean blue', 'Meadow green', 'Lilac purple', 'Vanilla cream'];
  $('colors').innerHTML = COLORS.map((c, i) => `<button class="swatch" data-color="${c}" aria-label="${names[i]}" aria-pressed="${c === color}" style="background-color:${c}"></button>`).join('');
  $('part-description').textContent = PARTS[selected].hint;
}

function updateGarage() {
  $('car-name').textContent = CARS[car].name;
  $('car-tag').textContent = CARS[car].description;
  $('car-thumbnail').innerHTML = carIcon(car);
  $('piece-count').textContent = String(pieces.length);
  $('track-length').innerHTML = `${Math.round(track.length)}<small>m</small>`;
  $('track-height').innerHTML = `${Math.max(0, ...track.samples.map(p => p.y)).toFixed(1)}<small>m</small>`;
  $('start').disabled = pieces.length === 0;
  $('add-piece').disabled = pieces.length >= MAX_PIECES;
  $('undo').disabled = history.length === 0;
  $('redo').disabled = future.length === 0;
  $('clear').disabled = pieces.length === 0;
}

function refresh({ fit = false, persist = true } = {}) {
  track = compileTrack(pieces);
  world.setTrack(track, fit);
  world.preview(pieces, selected, color, pieces.length < MAX_PIECES);
  updateGarage();
  if (persist) save();
}

function remember() {
  history.push(clone(pieces));
  if (history.length > 100) history.shift();
  future = [];
}

function addPiece() {
  if (ride || pieces.length >= MAX_PIECES) return;
  remember();
  pieces.push({ type: selected, color });
  refresh();
  tone(460, 0.07, 700);
  if (pieces.length === MAX_PIECES) toast('80 pieces! Your big adventure is ready to ride.');
  else if (selected === 'gap') toast('A real jump! Use a climb before it and landing track after it.');
}

function undo() {
  if (ride || !history.length) return;
  future.push(clone(pieces));
  pieces = history.pop();
  refresh();
  tone(350, 0.06, 260);
}

function redo() {
  if (ride || !future.length) return;
  history.push(clone(pieces));
  pieces = future.pop();
  refresh();
  tone(350, 0.06, 500);
}

function openModal(eyebrow, title, content) {
  lastFocus = document.activeElement;
  $('modal-eyebrow').textContent = eyebrow;
  $('modal-title').textContent = title;
  $('modal-content').innerHTML = content;
  $('modal-backdrop').hidden = false;
  $('modal').focus();
}

function closeModal() {
  $('modal-backdrop').hidden = true;
  lastFocus?.focus();
}

function showPresets() {
  openModal('A LITTLE INSPIRATION', 'Every adventure starts somewhere.', `<p class="modal-copy">Try a ready-to-ride creation, then make it yours. Undo brings your previous build back.</p><div class="modal-grid">${Object.entries(PRESETS).map(([id, preset], i) =>
    `<button class="preset-card" data-preset="${id}"><span class="preset-art"><svg viewBox="0 0 170 70" fill="none" aria-hidden="true"><path d="${['M20 53V28Q20 9 45 9H113Q148 9 148 34T120 59H58V37', 'M10 55H35L62 22H78M102 22H119L148 53H163', 'M10 54H32L58 34H77L98 11H125Q154 11 154 35V55', 'M42 49l42-24 42 24-42 23z'][i]}" stroke="${COLORS[i]}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>${i === 1 ? '<path d="M81 22Q91 0 102 22" stroke="#bea45f" stroke-width="2" stroke-dasharray="3 4"/>' : ''}</svg></span>${preset.name}<small>${preset.tag} · ${preset.pieces.length} pieces</small></button>`).join('')}</div>`);
}

function showCars() {
  openModal('SMALL CARS. BIG PERSONALITIES.', 'Pick your adventure buddy.', `<div class="modal-grid">${Object.entries(CARS).map(([id, model]) =>
    `<button class="vehicle-card" data-car="${id}" aria-pressed="${car === id}">${carIcon(id)}<span class="vehicle-label">${model.label}</span>${model.name}<small>${model.description}</small></button>`).join('')}</div><p class="modal-copy">Each car handles differently. A tricky jump? Try another car or adjust the launch power.</p>`);
}

function showHelp() {
  openModal('WELCOME TO BRICK COASTER', 'A little imagination.<br>A lot of whoosh.', `<div class="modal-copy"><ol><li><strong>Pick a piece and a color.</strong> Tap “Snap it on” or the glowing + on the table. Every piece connects to the end of your track.</li><li><strong>Build something a little wild.</strong> Try turns, tall climbs, dives and boosters. Put a climb before a jump gap, then add a long, straight landing.</li><li><strong>Choose your car and let it ride.</strong> Adjust launch power to experiment. A crash is just an excuse to try a new idea!</li></ol><p>Drag the table to look around. Pinch to zoom. Two fingers move the view. The target button fits your whole creation.</p><p><strong>Keyboard:</strong> Enter adds a piece; Space starts or stops; Ctrl/Cmd+Z undoes; Shift+Ctrl/Cmd+Z redoes; Esc pauses. Builds save automatically on this device.</p><p>Made for curious builders. An independent brick-inspired toy, not affiliated with the LEGO Group.</p><button class="add-button" data-close>Let’s build</button></div>`);
  // Titles normally use textContent; this fixed heading intentionally uses a line break.
  $('modal-title').innerHTML = 'A little imagination.<br>A lot of whoosh.';
}

function tone(frequency, duration = 0.1, end = frequency) {
  if (!soundOn || !audio || audio.state !== 'running') return;
  const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime;
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(frequency, t);
  osc.frequency.exponentialRampToValueAtTime(end, t + duration);
  gain.gain.setValueAtTime(0.055, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t + duration);
}

async function toggleSound() {
  if (!soundOn) {
    try {
      audio ??= new (window.AudioContext || window.webkitAudioContext)();
      await audio.resume();
      if (audio.state !== 'running') throw new Error('Audio playback was not enabled by the browser.');
    } catch (error) {
      console.warn('Sound unavailable:', error);
      toast('This browser could not enable sound. You can still play without it.');
      return;
    }
  }
  soundOn = !soundOn;
  $('sound').setAttribute('aria-label', soundOn ? 'Turn sound off' : 'Turn sound on');
  $('sound').style.color = soundOn ? '#ef6548' : '';
  tone(660, 0.12, 880);
}

function startRide() {
  if (!pieces.length) return;
  closeModal();
  clearTimeout(resultTimer);
  $('result').hidden = true;
  ride = createRide(track, car, launchPower);
  paused = false;
  world.activeRide = true;
  world.previewGroup.visible = false;
  document.body.classList.add('riding');
  $('ride-hud').hidden = false;
  $('mode-label').textContent = 'ADVENTURE IN PROGRESS';
  $('ride-event').textContent = 'Let’s roll!';
  updatePause();
  $('pause').focus();
  tone(400, 0.2, 900);
}

function stopRide() {
  clearTimeout(resultTimer);
  ride = null;
  paused = false;
  $('result').hidden = true;
  $('ride-hud').hidden = true;
  $('mode-label').textContent = 'BUILD MODE';
  document.body.classList.remove('riding');
  world.activeRide = false;
  world.follow = false;
  $('follow').setAttribute('aria-pressed', 'false');
  $('follow').textContent = 'Follow car';
  world.previewGroup.visible = pieces.length < MAX_PIECES;
  world.placeAtStart();
  world.fit();
  $('start').focus();
}

function updatePause() {
  $('pause').textContent = paused ? 'Resume' : 'Pause';
  $('pause').setAttribute('aria-label', paused ? 'Resume ride' : 'Pause ride');
  $('mode-label').textContent = paused ? 'TAKING A LITTLE BREAK' : 'ADVENTURE IN PROGRESS';
}

function pauseRide() {
  if (!ride || ride.status !== 'riding') return;
  paused = !paused;
  updatePause();
}

function finishRide() {
  const won = ride.status === 'finished';
  world.burst(won);
  tone(won ? 600 : 190, won ? 0.4 : 0.3, won ? 1200 : 70);
  $('result-title').textContent = won ? 'What a ride!' : 'That was a wild one!';
  $('result-reason').textContent = ride.reason;
  $('result-icon').textContent = won ? '✦' : '↝';
  $('result-eyebrow').textContent = won ? 'LITTLE CAR. BIG ADVENTURE.' : 'EVERY GREAT BUILDER EXPERIMENTS.';
  $('result-time').textContent = `${ride.time.toFixed(1)}s`;
  $('result-jumps').textContent = String(ride.jumps);
  $('result-air').textContent = `${ride.airTime.toFixed(1)}s`;
  resultTimer = setTimeout(() => {
    $('result').hidden = false;
    $('ride-again').focus();
  }, 1150);
}

function bindControls() {
  $('parts').addEventListener('click', event => {
    const button = event.target.closest('[data-part]');
    if (!button || ride) return;
    selected = button.dataset.part;
    renderPalettes();
    world.preview(pieces, selected, color, pieces.length < MAX_PIECES);
  });
  $('colors').addEventListener('click', event => {
    const button = event.target.closest('[data-color]');
    if (!button || ride) return;
    color = button.dataset.color;
    renderPalettes();
    world.preview(pieces, selected, color, pieces.length < MAX_PIECES);
  });
  $('add-piece').onclick = addPiece;
  $('undo').onclick = undo;
  $('redo').onclick = redo;
  $('presets').onclick = () => { if (!ride) showPresets(); };
  $('choose-car').onclick = () => { if (!ride) showCars(); };
  $('help').onclick = () => { if (ride && !paused) { paused = true; updatePause(); } showHelp(); };
  $('sound').onclick = toggleSound;
  $('clear').onclick = () => {
    if (ride) return;
    openModal('ROOM FOR ANOTHER BIG IDEA', 'A fresh building table?', '<p class="modal-copy">Clear this track and start dreaming again. You can always undo it.</p><div class="confirm-buttons"><button class="soft-button" data-close>Keep building</button><button class="soft-button" id="confirm-clear">Clear track</button></div>');
    $('confirm-clear').onclick = () => {
      remember();
      pieces = [];
      closeModal();
      refresh({ fit: true });
    };
  };
  $('close-modal').onclick = closeModal;
  $('modal-backdrop').onclick = event => { if (event.target === $('modal-backdrop')) closeModal(); };
  $('modal-content').onclick = event => {
    const presetButton = event.target.closest('[data-preset]');
    const carButton = event.target.closest('[data-car]');
    if (presetButton) {
      remember();
      const preset = PRESETS[presetButton.dataset.preset];
      pieces = clone(preset.pieces);
      closeModal();
      refresh({ fit: true });
      toast(`${preset.name}. Make it yours!`);
    } else if (carButton) {
      car = carButton.dataset.car;
      world.setCar(car);
      updateGarage();
      save();
      closeModal();
      tone(600, 0.08, 800);
    } else if (event.target.closest('[data-close]')) closeModal();
  };
  $('start').onclick = startRide;
  $('stop').onclick = stopRide;
  $('pause').onclick = pauseRide;
  $('ride-again').onclick = startRide;
  $('back-build').onclick = stopRide;
  $('follow').onclick = () => {
    world.follow = !world.follow;
    $('follow').setAttribute('aria-pressed', String(world.follow));
    $('follow').textContent = world.follow ? 'Whole track' : 'Follow car';
    if (world.follow) { world.camera.zoom = 1.8; world.camera.updateProjectionMatrix(); }
    else world.fit();
  };
  $('zoom-in').onclick = () => world.zoom(1.2);
  $('zoom-out').onclick = () => world.zoom(1 / 1.2);
  $('rotate').onclick = () => world.rotate();
  $('fit').onclick = () => {
    world.fit();
    $('follow').setAttribute('aria-pressed', 'false');
    $('follow').textContent = 'Follow car';
  };
  $('launch').value = launchPower;
  const updateLaunchLabel = () => {
    $('launch-label').textContent = launchPower < 0.9 ? 'Nice & easy' : launchPower > 1.15 ? 'Extra whoosh!' : 'Just right';
  };
  updateLaunchLabel();
  $('launch').oninput = () => {
    launchPower = Number($('launch').value);
    updateLaunchLabel();
    save();
  };
  document.addEventListener('keydown', event => {
    const dialog = !$('modal-backdrop').hidden ? $('modal') : !$('result').hidden ? document.querySelector('.result-card') : null;
    if (dialog && event.key === 'Tab') {
      const focusable = [...dialog.querySelectorAll('button:not(:disabled),[href],input')];
      const first = focusable[0], last = focusable.at(-1);
      if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) { event.preventDefault(); last.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      return;
    }
    if (event.key === 'Escape') {
      if (!$('modal-backdrop').hidden) closeModal();
      else if (ride) pauseRide();
      return;
    }
    if (dialog || event.target.matches('input,button,a') || event.repeat) return;
    if ((event.ctrlKey || event.metaKey) && event.code === 'KeyZ') {
      event.preventDefault();
      if (event.shiftKey) redo(); else undo();
    } else if (event.code === 'Enter') { event.preventDefault(); addPiece(); }
    else if (event.code === 'Space') { event.preventDefault(); if (ride) stopRide(); else startRide(); }
    else if (event.code === 'KeyP') pauseRide();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && ride?.status === 'riding') { paused = true; updatePause(); }
  });
}

function animate() {
  let last = performance.now(), accumulator = 0, engineTime = 0;
  const frame = now => {
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    if (ride?.status === 'riding' && !paused) {
      accumulator += dt;
      for (let steps = 0; accumulator >= 1 / 120 && steps < 12 && ride.status === 'riding'; steps++) {
        stepRide(ride, track, 1 / 120);
        accumulator -= 1 / 120;
        if (ride.event === 'jump') { tone(450, 0.18, 850); $('ride-event').textContent = 'We have liftoff!'; }
        if (ride.event === 'land') { tone(240, 0.1, 600); $('ride-event').textContent = 'Nailed the landing!'; }
        if (ride.status !== 'riding') finishRide();
      }
      world.updateCar(ride);
      $('ride-speed').textContent = Math.round(ride.flying ? Math.hypot(ride.vx, ride.vy, ride.vz) : ride.speed);
      $('ride-air').innerHTML = `${ride.airTime.toFixed(1)}<small>s</small>`;
      $('progress').style.width = `${Math.min(100, ride.distance / track.length * 100)}%`;
      engineTime += dt;
      if (engineTime > 0.22) { if (!ride.flying) tone(70 + ride.speed * 5, 0.075); engineTime = 0; }
    } else accumulator = 0;
    world.draw(dt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

load();
try {
  world = new ToyWorld($('viewport'), addPiece);
} catch (error) {
  console.error('Could not start 3D rendering:', error);
  $('loading').textContent = 'The 3D playground could not start. Enable WebGL in your browser and reload this page.';
  $('start').disabled = true;
  $('add-piece').disabled = true;
}
if (world) {
  renderPalettes();
  world.setCar(car);
  refresh({ fit: true, persist: false });
  bindControls();
  $('loading').hidden = true;
  if (storageNotice) {
    $('save-status').textContent = 'Save unavailable';
    $('save-status').classList.add('save-error');
    toast(storageNotice);
  }
  animate();
}
