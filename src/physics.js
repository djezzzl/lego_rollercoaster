export const MAX_PIECES = 80;
export const COLORS = ['#ef6548', '#f4bc39', '#339bc6', '#52ae86', '#9c82c6', '#f4eee0'];
export const PARTS = {
  straight: { name: 'Straight', hint: 'Keep it cruising', length: 4, icon: 'straight' },
  left: { name: 'Turn left', hint: 'A sweeping 90° turn', length: Math.PI * 2, turn: -Math.PI / 2, icon: 'left' },
  right: { name: 'Turn right', hint: 'A sweeping 90° turn', length: Math.PI * 2, turn: Math.PI / 2, icon: 'right' },
  up: { name: 'Climb', hint: 'Build up some height', length: 4, rise: 2, icon: 'up' },
  down: { name: 'Dive', hint: 'Let gravity do its thing', length: 4, rise: -2, icon: 'down' },
  gap: { name: 'Jump gap', hint: 'No track! Put a climb before it', length: 3.2, gap: true, icon: 'gap' },
  boost: { name: 'Booster', hint: 'A little extra whoosh', length: 4, boost: true, icon: 'boost' },
  long: { name: 'Long straight', hint: 'More room to land', length: 8, icon: 'long' },
};

export const CARS = {
  comet: { name: 'Comet', description: 'The all-round adventurer', color: '#ef6548', speed: 9.5, drag: 0.04, landing: 12, label: 'BALANCED' },
  bolt: { name: 'Lightning', description: 'Low, light & very speedy', color: '#e8b62f', speed: 11.6, drag: 0.025, landing: 9, label: 'SPEEDSTER' },
  rover: { name: 'Bigfoot', description: 'Big wheels. Softer landings.', color: '#52ae86', speed: 8.6, drag: 0.07, landing: 16, label: 'TOUGH LANDER' },
  rocket: { name: 'Moon buggy', description: 'Made for a little more airtime', color: '#8f80c9', speed: 10, drag: 0.02, landing: 11, label: 'AIRTIME' },
};

const makePieces = types => types.map((type, i) => ({ type, color: COLORS[i % 4] }));
export const PRESETS = {
  playground: {
    name: 'The little explorer', tag: 'A lovely first ride',
    pieces: makePieces(['straight', 'up', 'straight', 'left', 'straight', 'down', 'left', 'straight', 'left', 'straight']),
  },
  flight: {
    name: 'First flight', tag: 'Ready, set, jump!',
    pieces: makePieces(['straight', 'boost', 'up', 'gap', 'straight', 'straight', 'down', 'left', 'straight', 'left', 'long']),
  },
  skyline: {
    name: 'Sky-high express', tag: 'Climbs, curves & big views',
    pieces: makePieces(['boost', 'up', 'up', 'left', 'straight', 'down', 'right', 'straight', 'down', 'right', 'long']),
  },
  empty: { name: 'Your big idea', tag: 'A fresh building table', pieces: [] },
};

export function validSave(value) {
  return value !== null && typeof value === 'object' &&
    Object.hasOwn(CARS, value.car) && Array.isArray(value.pieces) &&
    value.pieces.length <= MAX_PIECES &&
    value.pieces.every(p => p !== null && typeof p === 'object' &&
      Object.hasOwn(PARTS, p.type) && typeof p.color === 'string' && /^#[\da-f]{6}$/i.test(p.color));
}

export function compileTrack(pieces) {
  const sections = [];
  const samples = [];
  let end = { x: -12, y: 1.2, z: 6, heading: 0 };
  let length = 0;
  for (const [index, piece] of pieces.entries()) {
    const def = PARTS[piece.type];
    if (!def) throw new Error(`Unknown track piece: ${piece.type}`);
    const start = { ...end };
    const rise = def.rise ? Math.max(def.rise, 0.55 - start.y) : 0;
    const size = Math.hypot(def.length, rise);
    const section = { ...piece, index, start, from: length, to: length + size, size, rise, gap: !!def.gap };
    const point = t => {
      const heading = start.heading + (def.turn || 0) * t;
      const x = def.turn
        ? start.x + def.length / def.turn * (Math.sin(heading) - Math.sin(start.heading))
        : start.x + Math.cos(start.heading) * def.length * t;
      const z = def.turn
        ? start.z - def.length / def.turn * (Math.cos(heading) - Math.cos(start.heading))
        : start.z + Math.sin(start.heading) * def.length * t;
      return { x, y: start.y + rise * t, z, heading, slope: rise / def.length, s: length + size * t, index, gap: !!def.gap };
    };
    const count = Math.ceil(size / 0.15);
    section.points = Array.from({ length: count + 1 }, (_, i) => point(i / count));
    sections.push(section);
    end = { ...point(1) };
    delete end.s;
    delete end.index;
    delete end.gap;
    delete end.slope;
    section.end = { ...end };
    samples.push(...section.points);
    length += size;
  }
  return { sections, samples, length, end };
}

export function pointAt(track, distance) {
  const section = track.sections.find(s => distance < s.to) || track.sections.at(-1);
  if (!section) return { ...track.end, slope: 0, index: -1, gap: false, s: 0 };
  const t = Math.max(0, Math.min(1, (distance - section.from) / section.size));
  const p = t * (section.points.length - 1);
  const a = section.points[Math.floor(p)];
  const b = section.points[Math.min(Math.floor(p) + 1, section.points.length - 1)];
  const f = p % 1;
  return { ...a, x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: a.z + (b.z - a.z) * f, heading: a.heading + (b.heading - a.heading) * f, s: distance };
}

export function createRide(track, car = 'comet', launch = 1) {
  if (!Object.hasOwn(CARS, car)) throw new Error('Choose a valid car.');
  return {
    ...pointAt(track, 0), car, speed: CARS[car].speed * launch, distance: 0,
    status: track.length ? 'riding' : 'empty', flying: false, time: 0,
    airTime: 0, jumps: 0, maxSpeed: 0, longestJump: 0, flightDistance: 0,
    vx: 0, vy: 0, vz: 0, reason: '', event: '',
  };
}

function crash(state, reason) {
  state.status = 'crashed';
  state.reason = reason;
  state.event = 'crash';
}

function launch(state, point) {
  const horizontal = state.speed / Math.hypot(1, point.slope);
  state.flying = true;
  state.vx = Math.cos(point.heading) * horizontal;
  state.vz = Math.sin(point.heading) * horizontal;
  state.vy = point.slope * horizontal;
  state.flightDistance = 0;
  state.event = 'jump';
}

export function stepRide(state, track, dt) {
  if (state.status !== 'riding') return;
  state.event = '';
  state.time += dt;
  const car = CARS[state.car];
  if (state.time > 90) return crash(state, 'Adventure timed out. Try a shorter track!');
  if (!state.flying) {
    const current = pointAt(track, state.distance);
    const section = track.sections[current.index];
    if (current.gap) {
      launch(state, state);
    } else {
      const gravity = -9.8 * current.slope / Math.hypot(1, current.slope);
      state.speed = Math.max(0, Math.min(23, state.speed + (gravity - car.drag * state.speed + (section.type === 'boost' ? 8 : 0)) * dt));
      if (state.speed < 0.4) return crash(state, 'Not enough oomph! Add a booster before that climb.');
      const nextDistance = state.distance + state.speed * dt;
      const next = pointAt(track, nextDistance);
      if (next.gap) {
        const edge = pointAt(track, section.to - 0.00001);
        Object.assign(state, edge);
        state.distance = section.to;
        launch(state, edge);
      } else {
        state.distance = nextDistance;
        Object.assign(state, next);
        if (state.distance >= track.length) {
          state.status = 'finished';
          state.event = 'finish';
          state.reason = 'All the way to the finish. What will you build next?';
        }
      }
    }
  } else {
    const oldY = state.y;
    const gravity = state.car === 'rocket' ? 7.8 : 9.8;
    state.vy -= gravity * dt;
    state.x += state.vx * dt;
    state.y += state.vy * dt;
    state.z += state.vz * dt;
    state.airTime += dt;
    state.flightDistance += Math.hypot(state.vx, state.vz) * dt;
    state.slope = Math.atan2(state.vy, Math.hypot(state.vx, state.vz));
    for (const p of track.samples) {
      if (p.gap || p.s < state.distance + 0.3 || Math.hypot(p.x - state.x, p.z - state.z) > 0.72) continue;
      const relativeFall = state.vy - Math.hypot(state.vx, state.vz) * p.slope;
      if (relativeFall >= 0 || oldY < p.y - 0.2 || state.y > p.y + 0.08) continue;
      if (Math.cos(p.heading - state.heading) < 0.65) return crash(state, 'Sideways landing! Line up the landing track.');
      if (-relativeFall > car.landing) return crash(state, 'A bumpy landing! Try Bigfoot or a lower jump.');
      state.flying = false;
      state.distance = p.s;
      state.speed = Math.hypot(state.vx, state.vz) * 0.94;
      state.jumps++;
      state.longestJump = Math.max(state.longestJump, state.flightDistance);
      Object.assign(state, p);
      state.event = 'land';
      break;
    }
    if (state.y <= 0.25) {
      state.y = 0.25;
      crash(state, 'Whoops! Add a climb before a gap, or more landing track.');
    }
  }
  state.maxSpeed = Math.max(state.maxSpeed, state.speed);
}
