import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const $ = (s) => document.querySelector(s);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const GAP = 60;                       // distance between islands
const clickable = [];
const floaters = [];

// Article list comes from the live articles page, so new posts show up by themselves.
async function loadPosts() {
  try {
    const html = await (await fetch('/articles/')).text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return [...doc.querySelectorAll('a.post')].map((a) => ({
      url: a.getAttribute('href'), title: a.querySelector('h3').textContent, img: a.querySelector('img').getAttribute('src'),
    }));
  } catch { return []; }
}
const posts = await loadPosts();
for (const p of posts) {
  const li = document.createElement('li'), a = document.createElement('a');
  a.href = p.url; a.textContent = p.title; li.append(a); $('#posts').append(li);
}

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true, alpha: true }); }
catch { $('#c').remove(); }   // no WebGL: the panels and links still work
if (renderer) start();

function start() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 760 ? 1.5 : 2));
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xf4a47a, 35, 85);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);

  const hemi = new THREE.HemisphereLight(0xfff1d6, 0x7d2f42, 1.6);
  const sunLight = new THREE.DirectionalLight(0xffc48a, 2);
  sunLight.position.set(-6, 10, 8);
  scene.add(hemi, sunLight);

  const flat = (color) => new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.9 });
  const loader = new THREE.TextureLoader();
  const picture = (url, w, h) => {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    mat.map = loader.load(url, (t) => {      // crop to fill the frame, without stretching
      const r = (t.image.width / t.image.height) / (w / h);
      if (r > 1) { t.repeat.x = 1 / r; t.offset.x = (1 - 1 / r) / 2; } else { t.repeat.y = r; t.offset.y = 1 - r; }
    });
    mat.map.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  };

  // sea
  const seaGeo = new THREE.PlaneGeometry(260, GAP * 6, 60, 90);
  const pos = seaGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(i * 12.9898) * 0.6);
  seaGeo.computeVertexNormals();
  const sea = new THREE.Mesh(seaGeo, flat(0xc96a5e));
  sea.rotation.x = -Math.PI / 2; sea.position.set(0, -11, -GAP * 1.5);
  scene.add(sea);

  function island(x, y, z, r) {
    const g = new THREE.Group();
    const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.92, 0.6, 9), flat(0x5b9a62));
    const rock = new THREE.Mesh(new THREE.ConeGeometry(r * 0.92, r * 1.1, 9), flat(0x7d2f42));
    rock.rotation.x = Math.PI; rock.position.y = -0.3 - r * 0.55;
    g.add(top, rock);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, d = r * (0.55 + 0.35 * ((i * 7) % 5) / 5);
      const tree = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.2, 6), flat(i % 2 ? 0x2b6b4f : 0x1fa463));
      tree.position.set(Math.cos(a) * d, 0.9, -Math.abs(Math.sin(a) * d));
      g.add(tree);
    }
    g.position.set(x, y, z); scene.add(g);
    return g;
  }
  const float = (obj, phase) => { floaters.push({ obj, y: obj.position.y, phase }); return obj; };
  const link = (obj, url) => { obj.traverse((o) => { o.userData = { url, root: obj }; }); clickable.push(obj); };

  function phone(url, shot) {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new RoundedBoxGeometry(2, 4.1, 0.24, 4, 0.11), flat(0x1a1210)));
    const screen = picture(`/img/${shot}.png`, 1.8, 3.88);
    screen.position.z = 0.125; g.add(screen);
    link(g, url); scene.add(g);
    return g;
  }

  // station 0: one big phone over the home island
  island(0, -4.2, 0, 4.5);
  const hero = phone('https://learn.pulkit.club', 'learn-shot');
  hero.position.set(0, 0.2, 0); hero.scale.setScalar(1.25); hero.rotation.y = -0.35; float(hero, 0);

  // station 1: the works, four above and three below
  island(0, -8, -GAP - 3, 6);
  document.querySelectorAll('#works a').forEach((a, i) => {
    const top = i < 4, col = top ? i - 1.5 : i - 5;
    const p = phone(a.href, a.dataset.img);
    p.position.set(col * 2.7, top ? 2.3 : -2.3, -GAP - Math.abs(col) * 0.35);
    p.rotation.y = -col * 0.13; float(p, i);
  });

  // station 2: a curved wall of article thumbnails
  island(0, -9, -GAP * 2 - 4, 6);
  const cols = 3, rows = Math.ceil(posts.length / cols);
  posts.forEach((p, i) => {
    const col = (i % cols) - 1, row = Math.floor(i / cols);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.95, 0.12), flat(0x1a1210)));
    const face = picture(p.img, 3.45, 1.81); face.position.z = 0.07; g.add(face);
    g.position.set(col * 3.85, ((rows - 1) / 2 - row) * 2.15, -GAP * 2 - Math.abs(col) * 0.7);
    g.rotation.y = -col * 0.3;
    link(g, p.url); scene.add(g); float(g, i);
  });

  // station 3: a lighthouse
  const home = island(0, -3.5, -GAP * 3, 4.5);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 4.4, 10), flat(0xfff4e6));
  tower.position.y = 2.5;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.82, 0.8, 10), flat(0xff5a1f));
  band.position.y = 2.3;
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff0b8 }));
  lamp.position.y = 5.1;
  const glow = new THREE.PointLight(0xffd78a, 30, 30); glow.position.y = 5.1;
  home.add(tower, band, lamp, glow);

  // sun, clouds, stars
  const sun = new THREE.Mesh(new THREE.CircleGeometry(9, 48), new THREE.MeshBasicMaterial({ color: 0xfff0b8, fog: false }));
  scene.add(sun);
  const puff = new THREE.IcosahedronGeometry(1, 0);
  const cloudMat = flat(0xffffff);
  for (let i = 0; i < 18; i++) {
    const c = new THREE.Group();
    for (let j = 0; j < 4; j++) {
      const m = new THREE.Mesh(puff, cloudMat);
      m.position.set(j * 1.3, (j % 2) * 0.5, 0); m.scale.set(1.3, 0.8, 1);
      c.add(m);
    }
    c.position.set((i % 2 ? 1 : -1) * (16 + (i * 5) % 17), 3 + (i * 3) % 9, 6 - i * 12);
    scene.add(c); float(c, i);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 600 }, (_, i) =>
    i % 3 === 0 ? (Math.random() - 0.5) * 200 : i % 3 === 1 ? Math.random() * 70 : -230 - Math.random() * 60), 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.6, fog: false }));
  stars.visible = false; scene.add(stars);

  $('#night').addEventListener('click', (e) => {
    const night = document.body.classList.toggle('night');
    e.target.setAttribute('aria-pressed', night);
    e.target.textContent = night ? '🌇 sunset' : '🌙 night';
    scene.fog.color.set(night ? 0x1b2d66 : 0xf4a47a);
    hemi.color.set(night ? 0x6c86d8 : 0xfff1d6); hemi.groundColor.set(night ? 0x0a1030 : 0x7d2f42);
    sunLight.color.set(night ? 0x9db8ff : 0xffc48a); sunLight.intensity = night ? 0.9 : 2;
    sea.material.color.set(night ? 0x14224f : 0xc96a5e);
    cloudMat.color.set(night ? 0x40558f : 0xffffff);
    sun.material.color.set(night ? 0xf3f1e4 : 0xfff0b8);
    stars.visible = night;
  });

  // Camera: each station is a box to fit on screen (half width, half height, y)
  const stations = [[3.2, 4.4, -0.6], [5.8, 5, 0], [6, Math.max(rows, 1) * 1.15 + 0.5, 0], [4.5, 5, 0.3]];
  const goal = new THREE.Vector3(), now = new THREE.Vector3();
  let mobile = false;
  function frameFor(i) {
    const [w, h, y] = stations[i];
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const areaW = mobile ? 1 : 0.6, areaH = mobile ? 0.55 : 0.9;   // part of the screen left free by the panel
    const d = Math.max(h / (t * areaH), w / (t * camera.aspect * areaW));
    return new THREE.Vector3(0, y, -GAP * i + d);
  }
  const sections = [...document.querySelectorAll('section')];
  function aim() {
    let i = 0;
    while (i < 3 && scrollY >= sections[i + 1].offsetTop) i++;
    // hold at a station for most of its section, then fly to the next one
    const into = (scrollY - sections[i].offsetTop) / sections[i].offsetHeight;
    const f = i < 3 ? THREE.MathUtils.smoothstep(into, 0.35, 1) : 0;
    goal.lerpVectors(frameFor(i), frameFor(Math.min(i + 1, 3)), f);
    goal.y += Math.sin(f * Math.PI) * 5;   // arc up over the gap
  }
  function resize() {
    const w = innerWidth, h = innerHeight;
    mobile = w < 760;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.setViewOffset(w, h, mobile ? 0 : -w * 0.19, mobile ? h * 0.2 : 0, w, h);
    aim();
  }
  addEventListener('resize', resize);
  addEventListener('scroll', aim, { passive: true });
  resize(); now.copy(goal);

  const ray = new THREE.Raycaster(), pointer = new THREE.Vector2(9, 9);
  const pick = (e) => {
    pointer.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    return ray.intersectObjects(clickable, true)[0]?.object.userData;
  };
  let hovered;
  addEventListener('pointermove', (e) => {
    const hit = e.target.closest('a,button,.panel>*') ? null : pick(e);
    hovered?.scale.divideScalar(1.08);
    hovered = hit?.root;
    hovered?.scale.multiplyScalar(1.08);
    document.body.style.cursor = hit ? 'pointer' : '';
  });
  addEventListener('click', (e) => {
    if (e.target.closest('a,button,.panel>*')) return;
    const hit = pick(e);
    if (hit) location.href = hit.url;
  });

  renderer.setAnimationLoop((ms) => {
    now.lerp(goal, still ? 1 : 0.08);
    camera.position.copy(now);
    sun.position.set(-14, 9, now.z - 110);
    if (!still) for (const f of floaters) f.obj.position.y = f.y + Math.sin(ms / 900 + f.phase) * 0.12;
    renderer.render(scene, camera);
  });
}
