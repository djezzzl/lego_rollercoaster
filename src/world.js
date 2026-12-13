import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CARS, compileTrack } from './physics.js';

const palette = { grass: '#c4d5ad', green: '#8fae73', cream: '#fff3d3', ink: '#355150', tire: '#354244', blue: '#5eafc4' };
const unitBox = new THREE.BoxGeometry(1, 1, 1);
const studGeometry = new THREE.CylinderGeometry(0.13, 0.13, 0.10, 10);
const wheelGeometry = new THREE.CylinderGeometry(0.29, 0.29, 0.23, 16);
const hubGeometry = new THREE.CylinderGeometry(0.13, 0.13, 0.245, 12);
const materialCache = new Map();
const shared = new Set([unitBox, studGeometry, wheelGeometry, hubGeometry]);

function material(color, opacity = 1) {
  const key = `${color}:${opacity}`;
  if (!materialCache.has(key)) materialCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.57, metalness: 0.02, transparent: opacity < 1, opacity, depthWrite: opacity === 1 }));
  return materialCache.get(key);
}

function box(parent, size, pos, color, opacity = 1) {
  const mesh = new THREE.Mesh(unitBox, material(color, opacity));
  mesh.scale.set(...size);
  mesh.position.set(...pos);
  mesh.castShadow = opacity === 1;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function cylinder(parent, radius, height, pos, color, sides = 12) {
  const geom = new THREE.CylinderGeometry(radius, radius, height, sides);
  const mesh = new THREE.Mesh(geom, material(color));
  mesh.position.set(...pos);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function stud(parent, pos, color, opacity = 1) {
  const mesh = new THREE.Mesh(studGeometry, material(color, opacity));
  mesh.position.set(...pos);
  mesh.castShadow = false;
  parent.add(mesh);
  return mesh;
}

function disposeGroup(group) {
  group.traverse(object => {
    if (object.geometry && !shared.has(object.geometry)) object.geometry.dispose();
    if (object.isSprite) {
      object.material.map?.dispose();
      object.material.dispose();
    }
  });
  group.clear();
}

function label(parent, text, pos, color = '#365747', width = 3.2) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff9e8';
  ctx.beginPath();
  ctx.roundRect(2, 2, 508, 124, 22);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.font = 'bold 47px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 68);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false }));
  sprite.scale.set(width, width / 4, 1);
  sprite.position.set(...pos);
  parent.add(sprite);
  return sprite;
}

export function makeCar(id) {
  const group = new THREE.Group();
  const car = CARS[id];
  const big = id === 'rover';
  const wheelScale = big ? 1.4 : 1;
  const lift = big ? 0.17 : 0;
  box(group, [1.65, 0.3, 0.97], [0, 0.45 + lift, 0], car.color);
  box(group, [0.7, 0.16, 0.85], [0.57, 0.64 + lift, 0], car.color);
  box(group, [0.42, 0.12, 0.83], [-0.62, 0.64 + lift, 0], car.color);
  box(group, [0.14, 0.13, 1.05], [0.86, 0.36 + lift, 0], '#f3edda');
  for (const x of [-0.55, 0.57]) for (const z of [-0.57, 0.57]) {
    const tire = new THREE.Mesh(wheelGeometry, material(palette.tire));
    tire.rotation.x = Math.PI / 2;
    tire.position.set(x, 0.29 * wheelScale, z * (big ? 1.1 : 1));
    tire.scale.setScalar(wheelScale);
    tire.castShadow = true;
    tire.userData.wheel = true;
    group.add(tire);
    const hub = new THREE.Mesh(hubGeometry, material('#f4e3b4'));
    hub.rotation.x = Math.PI / 2;
    hub.position.copy(tire.position);
    hub.scale.setScalar(wheelScale);
    group.add(hub);
  }
  box(group, [0.18, 0.3, 0.8], [0.27, 0.83 + lift, 0], '#b6e3e1', 0.83);
  box(group, [0.4, 0.3, 0.45], [-0.24, 0.79 + lift, 0], '#3b7180');
  cylinder(group, 0.17, 0.24, [-0.24, 1.06 + lift, 0], '#f6d05d');
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), material('#faf4dc'));
  helmet.position.set(-0.24, 1.14 + lift, 0);
  group.add(helmet);
  for (const z of [-0.29, 0.29]) stud(group, [0.6, 0.77 + lift, z], car.color);
  for (const z of [-0.32, 0.32]) box(group, [0.09, 0.12, 0.19], [0.93, 0.61 + lift, z], '#fff0bd');
  if (id === 'bolt') {
    box(group, [0.1, 0.4, 0.12], [-0.79, 0.83, -0.4], palette.ink);
    box(group, [0.1, 0.4, 0.12], [-0.79, 0.83, 0.4], palette.ink);
    box(group, [0.3, 0.1, 1.25], [-0.79, 1.03, 0], car.color);
    box(group, [1.1, 0.025, 0.14], [0.15, 0.74, 0], '#faf4db');
  }
  if (big) {
    box(group, [0.16, 0.65, 1.05], [-0.63, 1.02, 0], car.color);
    box(group, [1.15, 0.1, 0.09], [-0.06, 1.36, -0.49], car.color);
    box(group, [1.15, 0.1, 0.09], [-0.06, 1.36, 0.49], car.color);
  }
  if (id === 'rocket') for (const z of [-0.4, 0.4]) {
    const rocket = cylinder(group, 0.18, 0.85, [-0.5, 0.83, z], '#e8e4e6');
    rocket.rotation.z = Math.PI / 2;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 8), material('#f1b643'));
    flame.rotation.z = Math.PI / 2;
    flame.position.set(-1.1, 0.83, z);
    group.add(flame);
  }
  return group;
}

function deckGeometry(points, width, thickness) {
  const vertices = [], indices = [];
  for (const p of points) {
    const dx = -Math.sin(p.heading) * width / 2, dz = Math.cos(p.heading) * width / 2;
    vertices.push(p.x + dx, p.y, p.z + dz, p.x - dx, p.y, p.z - dz,
      p.x + dx, p.y - thickness, p.z + dz, p.x - dx, p.y - thickness, p.z - dz);
  }
  for (let i = 0; i < points.length - 1; i++) {
    const a = i * 4, b = a + 4;
    indices.push(a, b, a + 1, a + 1, b, b + 1, a + 2, a + 3, b + 2, a + 3, b + 3, b + 2,
      a, a + 2, b, a + 2, b + 2, b, a + 1, b + 1, a + 3, a + 3, b + 1, b + 3);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

export class ToyWorld {
  constructor(container, onAdd) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#e6ece2');
    this.scene.fog = new THREE.Fog('#e6ece2', 100, 230);
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor('#e6ece2');
    this.renderer.domElement.setAttribute('aria-label', 'Interactive 3D brick rollercoaster. Drag to rotate; pinch or scroll to zoom.');
    container.prepend(this.renderer.domElement);
    this.camera = new THREE.OrthographicCamera(-25, 25, 20, -20, 0.1, 400);
    this.camera.position.set(33, 40, 48);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.09;
    this.controls.minPolarAngle = 0.2;
    this.controls.maxPolarAngle = Math.PI / 2.3;
    this.controls.minZoom = 0.25;
    this.controls.maxZoom = 4;
    this.controls.enablePan = true;
    this.controls.target.set(0, 0, -2);
    this.controls.update();
    this.scene.add(new THREE.HemisphereLight('#fffef3', '#a7bc98', 2.3));
    const sun = new THREE.DirectionalLight('#fff4d8', 3.1);
    sun.position.set(-20, 42, 20);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 100 });
    sun.shadow.bias = -0.0007;
    sun.shadow.normalBias = 0.025;
    sun.shadow.radius = 3;
    this.scene.add(sun);
    this.trackGroup = new THREE.Group();
    this.previewGroup = new THREE.Group();
    this.decorationGroup = new THREE.Group();
    this.effects = new THREE.Group();
    this.scene.add(this.trackGroup, this.previewGroup, this.decorationGroup, this.effects);
    this.follow = false;
    this.activeRide = false;
    this.track = null;
    this.particles = [];
    this.buildGarden();
    this.setCar('comet');
    const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2();
    let down = null;
    this.renderer.domElement.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
    this.renderer.domElement.addEventListener('pointerup', e => {
      if (!down || down.id !== e.pointerId || this.activeRide || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) return;
      const rect = this.renderer.domElement.getBoundingClientRect();
      pointer.set((e.clientX - rect.left) / rect.width * 2 - 1, -(e.clientY - rect.top) / rect.height * 2 + 1);
      raycaster.setFromCamera(pointer, this.camera);
      if (raycaster.intersectObjects(this.previewGroup.children, true).length) onAdd();
      down = null;
    });
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();
  }

  buildGarden() {
    const garden = this.decorationGroup;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), material('#e6ece2'));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.6;
    floor.receiveShadow = true;
    garden.add(floor);
    this.base = box(garden, [44, 0.55, 37], [0, -0.32, -1.5], '#b4c797');
    this.base.receiveShadow = true;
    const studs = new THREE.InstancedMesh(studGeometry, material('#c0cfa6'), 44 * 37);
    const matrix = new THREE.Matrix4();
    let index = 0;
    for (let x = -21.5; x < 22; x++) for (let z = -19.5; z < 17; z++) {
      matrix.makeTranslation(x, 0.02, z);
      studs.setMatrixAt(index++, matrix);
    }
    studs.count = index;
    garden.add(studs);
    const trees = [[-18, -14, 1.2], [-19, -10, 0.8], [16, -16, 1.3], [18, -12, 0.9], [17, 11, 1], [-17, 12, 0.8], [12, 14, 0.7]];
    trees.forEach(([x, z, scale], i) => {
      const tree = new THREE.Group();
      tree.position.set(x, 0, z);
      tree.scale.setScalar(scale);
      box(tree, [0.5, 1.5, 0.5], [0, 0.75, 0], '#a38b67');
      for (let j = 0; j < 3; j++) {
        const crown = new THREE.Mesh(new THREE.ConeGeometry(1.3 - j * 0.23, 1.55, 4), material(i % 2 ? '#6d9773' : '#81a27b'));
        crown.rotation.y = Math.PI / 4;
        crown.position.y = 1.7 + j * 0.7;
        crown.castShadow = true;
        tree.add(crown);
        stud(tree, [0, 3.95, 0], '#81a27b');
      }
      garden.add(tree);
    });
    // A little brick workshop, a picnic spot, and scattered spare bricks.
    const house = new THREE.Group();
    house.position.set(14, 0, -4);
    box(house, [2.4, 2.1, 2.5], [0, 1.05, 0], '#eee3b9');
    box(house, [2.8, 0.35, 2.9], [0, 2.27, 0], '#dd8970');
    box(house, [0.65, 1.35, 0.07], [0.45, 0.7, 1.27], '#68958e');
    box(house, [0.65, 0.65, 0.08], [-0.65, 1.35, 1.28], '#add3ce');
    for (const x of [-0.85, 0, 0.85]) for (const z of [-0.9, 0, 0.9]) stud(house, [x, 2.5, z], '#dd8970');
    garden.add(house);
    [[-16, 8, '#d7ab62'], [12, 10, '#7daac0'], [11, -16, '#db8e78']].forEach(([x, z, color], i) => {
      const brick = new THREE.Group();
      brick.position.set(x, 0.22, z);
      brick.rotation.y = i * 0.65 + 0.15;
      box(brick, [1.6, 0.4, 0.8], [0, 0, 0], color);
      for (const dx of [-0.5, 0, 0.5]) for (const dz of [-0.23, 0.23]) stud(brick, [dx, 0.25, dz], color);
      garden.add(brick);
    });
    const sign = new THREE.Group();
    sign.position.set(-16, 0, -3);
    box(sign, [0.2, 2.8, 0.2], [0, 1.4, 0], '#e8d8ae');
    label(sign, 'DREAM BIG', [0, 3.2, 0], '#779477', 3.5);
    garden.add(sign);
  }

  setCar(id) {
    if (this.car) { this.scene.remove(this.car); disposeGroup(this.car); }
    this.car = makeCar(id);
    this.scene.add(this.car);
    this.placeAtStart();
  }

  placeAtStart() {
    const p = this.track?.samples[0] || { x: -12, y: 1.2, z: 6, heading: 0 };
    this.car.position.set(p.x + 0.8 * Math.cos(p.heading), p.y + 0.04, p.z + 0.8 * Math.sin(p.heading));
    this.car.rotation.set(0, -p.heading, Math.atan(p.slope || 0));
  }

  renderSection(section, group, ghost = false) {
    const opacity = ghost ? 0.3 : 1;
    const color = ghost ? '#f3c45d' : section.color;
    if (section.gap) {
      const points = [section.start, section.end].map(p => new THREE.Vector3(p.x, p.y + 0.05, p.z));
      const geometry = new THREE.BufferGeometry().setFromPoints(points);
      const lineMat = new THREE.LineDashedMaterial({ color: '#b7964c', dashSize: 0.25, gapSize: 0.22, transparent: true, opacity: ghost ? 0.5 : 0.8 });
      const line = new THREE.Line(geometry, lineMat);
      line.computeLineDistances();
      group.add(line);
      // Reuse cached materials on rebuild; dispose the unique dashed-line material here.
      line.userData.disposableMaterial = true;
      for (const p of [section.start, section.end]) {
        const flag = box(group, [0.15, 0.7, 0.15], [p.x, p.y + 0.3, p.z + 1], '#eed49a', opacity);
        flag.rotation.y = -p.heading;
      }
      return;
    }
    const deck = new THREE.Mesh(deckGeometry(section.points, 1.9, 0.28), material(color, opacity));
    deck.castShadow = !ghost;
    deck.receiveShadow = !ghost;
    group.add(deck);
    for (const side of [-1, 1]) {
      const points = section.points.map(p => new THREE.Vector3(p.x - Math.sin(p.heading) * 0.77 * side, p.y + 0.14, p.z + Math.cos(p.heading) * 0.77 * side));
      const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), Math.max(12, points.length), 0.085, 5, false), material(ghost ? color : '#fff1c8', opacity));
      rail.castShadow = !ghost;
      group.add(rail);
    }
    const studPositions = [];
    for (let i = 2; i < section.points.length - 1; i += 5) {
      const p = section.points[i];
      for (const side of [-1, 1]) studPositions.push([p.x - Math.sin(p.heading) * 0.91 * side, p.y + 0.05, p.z + Math.cos(p.heading) * 0.91 * side]);
    }
    const studs = new THREE.InstancedMesh(studGeometry, material(color, opacity), studPositions.length);
    const matrix = new THREE.Matrix4();
    studPositions.forEach((position, index) => {
      matrix.makeTranslation(...position);
      studs.setMatrixAt(index, matrix);
    });
    group.add(studs);
    if (!ghost) {
      for (const t of [0.15, 0.83]) {
        const p = section.points[Math.floor(t * (section.points.length - 1))];
        const height = p.y - 0.3;
        for (const side of [-1, 1]) {
          const support = box(group, [0.36, height, 0.36], [p.x - Math.sin(p.heading) * side * 0.64, height / 2, p.z + Math.cos(p.heading) * side * 0.64], '#e9c66d');
          support.rotation.y = -p.heading;
        }
        const brace = box(group, [0.46, 0.2, 1.75], [p.x, height - 0.05, p.z], '#e9c66d');
        brace.rotation.y = -p.heading;
      }
      if (section.type === 'boost') {
        for (let i = 4; i < section.points.length - 2; i += 7) {
          const p = section.points[i];
          for (const sign of [-1, 1]) {
            const arrow = box(group, [0.13, 0.035, 0.5], [p.x, p.y + 0.03, p.z + sign * 0.16], '#fff4bd');
            arrow.rotation.y = -p.heading + sign * 0.8;
          }
        }
      }
    }
  }

  setTrack(track, fit = false) {
    this.trackGroup.traverse(o => { if (o.userData.disposableMaterial) o.material.dispose(); });
    disposeGroup(this.trackGroup);
    this.track = track;
    track.sections.forEach(section => this.renderSection(section, this.trackGroup));
    if (track.sections.length) {
      const start = track.samples[0], end = track.end;
      this.gate(start, false);
      this.gate(end, true);
    }
    this.placeAtStart();
    if (fit) this.fit();
  }

  gate(p, finish) {
    const group = new THREE.Group();
    group.position.set(p.x, p.y, p.z);
    group.rotation.y = -p.heading;
    for (const side of [-1, 1]) box(group, [0.16, 2.35, 0.16], [0, 1.05, side * 1.15], finish ? '#f2e7c9' : '#789b82');
    box(group, [0.17, 0.4, 2.48], [0, 2.16, 0], finish ? '#f6edce' : '#71917d');
    for (let i = 0; i < 10; i++) if (i % 2 === 0) {
      box(group, [0.19, 0.19, 0.23], [0, 2.25, -1.04 + i * 0.23], finish ? '#526c63' : '#fff0c8');
      box(group, [0.19, 0.19, 0.23], [0, 2.06, -0.81 + i * 0.23], finish ? '#526c63' : '#fff0c8');
    }
    this.trackGroup.add(group);
    label(this.trackGroup, finish ? 'FINISH' : 'START', [p.x, p.y + 2.95, p.z], finish ? '#bd8852' : '#547864', 2.4);
  }

  preview(pieces, type, color, visible = true) {
    this.previewGroup.traverse(o => { if (o.userData.disposableMaterial) o.material.dispose(); });
    disposeGroup(this.previewGroup);
    this.previewGroup.visible = visible;
    if (!visible) return;
    const track = compileTrack([...pieces, { type, color }]);
    this.renderSection(track.sections.at(-1), this.previewGroup, true);
    const p = track.end;
    const plus = label(this.previewGroup, '+', [p.x, p.y + 1.1, p.z], '#8f9b5b', 1.7);
    plus.material.opacity = 0.8;
  }

  resize() {
    const { width, height } = this.container.getBoundingClientRect();
    if (!width || !height) return;
    this.renderer.setSize(width, height);
    this.camera.left = -this.frustum * width / height / 2 || -25;
    this.camera.right = this.frustum * width / height / 2 || 25;
    this.camera.top = this.frustum / 2 || 20;
    this.camera.bottom = -this.frustum / 2 || -20;
    this.camera.updateProjectionMatrix();
    if (this.track && !this.activeRide) this.fit();
  }

  fit() {
    if (!this.track) return;
    this.follow = false;
    const bounds = new THREE.Box3();
    this.track.samples.forEach(p => bounds.expandByPoint(new THREE.Vector3(p.x, p.y, p.z)));
    if (bounds.isEmpty()) bounds.set(new THREE.Vector3(-15, 0, 2), new THREE.Vector3(-3, 4, 10));
    const center = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    const ratio = this.container.clientWidth / this.container.clientHeight;
    const extent = Math.max(size.x, size.z);
    this.frustum = Math.max(25, extent * 0.85 + size.y + 11, (extent * 1.25 + 13) / ratio);
    this.camera.left = -this.frustum * ratio / 2;
    this.camera.right = this.frustum * ratio / 2;
    this.camera.top = this.frustum / 2;
    this.camera.bottom = -this.frustum / 2;
    this.camera.zoom = 1;
    const target = center.clone().add(new THREE.Vector3(0, this.frustum * 0.10, 0));
    const diagonal = size.length();
    const distance = Math.max(66.3, diagonal * 0.7 + 40);
    this.controls.target.copy(target);
    this.camera.position.copy(target).add(new THREE.Vector3(32, 39, 43).normalize().multiplyScalar(distance));
    this.camera.far = Math.max(400, distance + diagonal + 100);
    this.scene.fog.near = Math.max(100, distance - diagonal * 0.7);
    this.scene.fog.far = Math.max(230, distance + diagonal + 100);
    this.camera.updateProjectionMatrix();
    this.controls.update();
  }

  zoom(factor) {
    this.camera.zoom = THREE.MathUtils.clamp(this.camera.zoom * factor, 0.25, 4);
    this.camera.updateProjectionMatrix();
  }

  rotate() {
    const offset = this.camera.position.clone().sub(this.controls.target);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 4);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
  }

  updateCar(ride) {
    this.car.position.set(ride.x, ride.y + 0.04, ride.z);
    const pitch = ride.flying ? ride.slope : Math.atan(ride.slope);
    this.car.rotation.set(0, -ride.heading, pitch);
    if (ride.status === 'crashed') this.car.rotation.z += 0.7;
    this.car.traverse(mesh => { if (mesh.userData.wheel) mesh.rotation.y = -ride.distance * 2; });
  }

  burst(won) {
    for (let i = 0; i < 55; i++) {
      const colors = won ? ['#ef6548', '#e9ba44', '#81ad91', '#69a9bf', '#a68bc6'] : ['#dcb756', '#f0ce84', '#e8ddbb'];
      const mesh = new THREE.Mesh(unitBox, material(colors[i % colors.length]));
      mesh.scale.set(won ? 0.16 : 0.12, won ? 0.07 : 0.12, 0.16);
      mesh.position.copy(this.car.position).add(new THREE.Vector3(0, 0.8, 0));
      this.effects.add(mesh);
      this.particles.push({ mesh, velocity: new THREE.Vector3((Math.random() - 0.5) * 8, 3 + Math.random() * 7, (Math.random() - 0.5) * 8), life: 2.6 });
    }
  }

  draw(dt) {
    if (this.follow && this.activeRide) {
      const target = this.car.position.clone().add(new THREE.Vector3(1, 2.2, 0));
      const offset = this.camera.position.clone().sub(this.controls.target);
      this.controls.target.lerp(target, 1 - Math.exp(-dt * 4));
      this.camera.position.copy(this.controls.target).add(offset);
    }
    for (const particle of this.particles) {
      particle.life -= dt;
      particle.velocity.y -= dt * 10;
      particle.mesh.position.addScaledVector(particle.velocity, dt);
      particle.mesh.rotation.x += dt * 3;
      particle.mesh.rotation.z += dt * 2;
      if (particle.mesh.position.y < 0.1) { particle.mesh.position.y = 0.1; particle.velocity.multiplyScalar(0.6); particle.velocity.y = Math.abs(particle.velocity.y); }
      particle.mesh.visible = particle.life > 0;
    }
    this.particles = this.particles.filter(p => {
      if (p.life > 0) return true;
      this.effects.remove(p.mesh);
      return false;
    });
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
