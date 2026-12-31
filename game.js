(function () {
  'use strict';

  const err = document.getElementById('err');
  function fail(msg) {
    err.textContent = msg;
    err.hidden = false;
  }

  if (!window.THREE || !window.ToonLand || !window.ToonCharacters || !window.ToonWorld) {
    return fail('3D लाइब्रेरी लोड नहीं हो पाई। कृपया अपना इंटरनेट कनेक्शन जाँचें और पेज रीलोड करें।');
  }

  // UI elements
  const taskTextEl = document.getElementById('taskText');
  const coinCountEl = document.getElementById('coinCount');
  const carryBadgeEl = document.getElementById('carryBadge');
  const joystickWrap = document.getElementById('joystickWrap');
  const speechCloud = document.getElementById('speechCloud');
  const speechSpeakerEl = document.getElementById('speechSpeaker');
  const speechTextEl = document.getElementById('speechText');
  const speechOptionsEl = document.getElementById('speechOptions');
  const speechFeedbackEl = document.getElementById('speechFeedback');
  const levelDoneEl = document.getElementById('levelDone');
  const finalCoinsEl = document.getElementById('finalCoins');
  const replayBtn = document.getElementById('replayBtn');
  const homeScreenEl = document.getElementById('homeScreen');
  const homeLevelEl = document.getElementById('homeLevel');
  const homeCoinsEl = document.getElementById('homeCoins');
  const homeSaveHintEl = document.getElementById('homeSaveHint');
  const playBtn = document.getElementById('playBtn');
  const homeBtn = document.getElementById('homeBtn');
  const resetProgressBtn = document.getElementById('resetProgressBtn');
  const charPickerEl = document.getElementById('charPicker');
  const worldMapCanvas = document.getElementById('worldMapCanvas');

  // ---------- LocalStorage Save / Resume ----------
  const SAVE_KEY = 'hardik_village_save_v8';
  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }
  function writeSave(data) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (e) {}
  }
  const savedState = loadSave();
  let gameStarted = false;
  let selectedCharType = (savedState && savedState.charType) ? savedState.charType : 'man';

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    return fail('इस ब्राउज़र में 3D ग्राफिक्स (WebGL) उपलब्ध नहीं है।');
  }

  const view = document.getElementById('view');
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputEncoding = THREE.sRGBEncoding;
  view.appendChild(renderer.domElement);

  // ---------- Scene, Camera, Lights ----------
  const scene = new THREE.Scene();
  const toLinear = (hex) => new THREE.Color(hex).convertSRGBToLinear();
  scene.background = toLinear(0xbfe3f5);
  scene.fog = new THREE.Fog(toLinear(0xbfe3f5), 32, 135);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 3000);

  scene.add(new THREE.HemisphereLight(0xffffff, toLinear(0x8a7a66), 0.78));
  const sun = new THREE.DirectionalLight(0xfff1dd, 0.85);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, {
    left: -70,
    right: 70,
    top: 70,
    bottom: -70,
    near: 1,
    far: 240
  });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.3;
  scene.add(sun, sun.target);

  // ---------- Helpers ----------
  const land = ToonLand.create(THREE);
  scene.add(land.group);

  const animActors = [];
  const colliders = [];

  function mat(hex, rough = 0.75) {
    return new THREE.MeshStandardMaterial({ color: toLinear(hex), roughness: rough });
  }

  function addProp(geo, material, parent, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  function placeHouse(name, x, z, rotY, options, colRadius) {
    const h = ToonWorld.create(THREE, name, options || {});
    h.group.position.set(x, land.heightAt(x, z), z);
    h.group.rotation.y = rotY;
    scene.add(h.group);
    if (colRadius) colliders.push({ x, z, r: colRadius });
    return h;
  }

  function placeVehicle(name, x, z, rotY, options, colRadius) {
    const v = ToonWorld.create(THREE, name, options || {});
    v.group.position.set(x, land.heightAt(x, z), z);
    v.group.rotation.y = rotY;
    scene.add(v.group);
    if (colRadius) colliders.push({ x, z, r: colRadius });
    return v;
  }

  function placeChar(name, x, z, rotY, options) {
    const c = ToonCharacters.create(THREE, name, options || {});
    c.group.position.set(x, land.heightAt(x, z), z);
    c.group.rotation.y = rotY;
    scene.add(c.group);
    animActors.push(c);
    return c;
  }

  // ---------- Helper: Remove auto-generated trees inside village/farm clear zones ----------
  function clearTreesInRect(x1, z1, x2, z2) {
    land.group.traverse((obj) => {
      if (obj.isInstancedMesh && obj.count > 0) {
        const m = new THREE.Matrix4();
        const pos = new THREE.Vector3();
        let changed = false;
        for (let i = 0; i < obj.count; i++) {
          obj.getMatrixAt(i, m);
          pos.setFromMatrixPosition(m);
          if (pos.x >= x1 && pos.x <= x2 && pos.z >= z1 && pos.z <= z2) {
            m.makeScale(0, 0, 0);
            obj.setMatrixAt(i, m);
            changed = true;
          }
        }
        if (changed) obj.instanceMatrix.needsUpdate = true;
      }
    });
  }

  // Clear unwanted trees from the Village 1 center & Sister's farm field
  clearTreesInRect(-74, -22, -26, 26);

  // ---------- Village 1 Internal Dirt Road (कच्चा रास्ता — सिर्फ़ गाँव में) ----------
  function addDirtSegment(x1, z1, x2, z2, width = 3.2) {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const steps = Math.max(4, Math.ceil(len / 2.0));
    const roadMat = mat(0xc2a375, 0.96);
    const edgeMat = mat(0xa6875a, 0.98);
    const segLen = len / steps + 0.35;
    const angle = Math.atan2(dx, dz);

    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const sx = x1 + dx * t;
      const sz = z1 + dz * t;
      const sy = land.heightAt(sx, sz);

      const seg = new THREE.Mesh(new THREE.BoxGeometry(width, 0.08, segLen), roadMat);
      seg.position.set(sx, sy + 0.02, sz);
      seg.rotation.y = angle;
      seg.receiveShadow = true;
      scene.add(seg);

      const border = new THREE.Mesh(new THREE.BoxGeometry(width + 0.45, 0.04, segLen), edgeMat);
      border.position.set(sx, sy + 0.005, sz);
      border.rotation.y = angle;
      border.receiveShadow = true;
      scene.add(border);
    }
  }

  // Dirt road ONLY inside the village (Main lane + Shop cross lane)
  // Does NOT go to Papa's forest or Sister's farm field
  addDirtSegment(-66, 2, -32, 2, 3.4);   // East-West village main lane
  addDirtSegment(-42, -11, -42, 16, 3.0); // North-South lane passing Brother's shop & houses

  // ---------- Riverside Village Layout (13 Houses) ----------
  // 1) Mother's small hut (upgrades to a big pucca house at level end!)
  const HOME_X = -52;
  const HOME_Z = 9;
  const smallHome = placeHouse('hut', HOME_X, HOME_Z, Math.PI * 0.5, { wall: 0xc89564, roof: 0xd0a84e }, 2.7);
  const bigHome = placeHouse('puccaHouse', HOME_X, HOME_Z, Math.PI * 0.5, { wall: 0xffe5b4, roof: 0xc44536, scale: 1.05 }, 0);
  bigHome.group.visible = false;
  const houseParts = [];
  let houseBuildingAnim = false;
  let houseBuildT = 0;

  function prepareHouseParts() {
    houseParts.length = 0;
    const raw = [];
    bigHome.group.traverse((obj) => {
      if (obj.isMesh) raw.push(obj);
    });
    // Sort bottom-to-top so foundation/walls appear first, then doors/windows, then roof
    raw.sort((a, b) => a.position.y - b.position.y);
    raw.forEach((m, idx) => {
      houseParts.push({
        mesh: m,
        origPos: m.position.clone(),
        origScale: m.scale.clone(),
        delay: (idx / Math.max(1, raw.length)) * 0.65
      });
      m.scale.set(0.001, 0.001, 0.001);
      m.position.y = m.position.y + 1.4;
    });
  }

  // 2) Brother's Shop (दुकान)
  const SHOP_X = -38;
  const SHOP_Z = -8;
  const shop = placeHouse('puccaHouse', SHOP_X, SHOP_Z, 0, { wall: 0xf4c96b, roof: 0xc44536, scale: 1.05 }, 3.8);
  const awning = addProp(new THREE.BoxGeometry(5.8, 0.2, 1.8), mat(0xe8583d, 0.6), shop.group, 0, 2.75, 2.9);
  awning.rotation.x = 0.22;
  const signBoard = addProp(new THREE.BoxGeometry(3.4, 0.75, 0.16), mat(0x17324a, 0.5), shop.group, 0, 3.65, 2.35);
  addProp(new THREE.BoxGeometry(3.1, 0.5, 0.05), mat(0xffd166, 0.4), signBoard, 0, 0, 0.08);

  // 3–13) 11 Additional Village Houses (Total 13 houses in Village 1)
  placeHouse('kutchaHouse', -50, -7, 0, { wall: 0xc28a58, roof: 0xa9482c }, 3.1);
  placeHouse('puccaHouse', -60, -7, 0, { wall: 0xe6ccb2, roof: 0x6d597a, scale: 0.88 }, 3.4);
  placeHouse('hut', -68, -6, Math.PI * 0.15, { wall: 0xbc8a5f, roof: 0xc9a227 }, 2.6);
  placeHouse('kutchaHouse', -32, -8, -Math.PI * 0.1, { wall: 0xb9814f, roof: 0x9e4228 }, 3.0);

  placeHouse('kutchaHouse', -36, 9, Math.PI, { wall: 0xb9814f, roof: 0x9e4228 }, 3.1);
  placeHouse('hut', -46, 14, Math.PI * 0.9, { wall: 0xc89564, roof: 0xd0a84e }, 2.5);
  placeHouse('puccaHouse', -61, 9, Math.PI * 0.5, { wall: 0xdde5b6, roof: 0xbc4749, scale: 0.85 }, 3.3);
  placeHouse('kutchaHouse', -69, 9, Math.PI * 0.65, { wall: 0xc28a58, roof: 0xa9482c }, 3.0);
  placeHouse('hut', -35, 16, Math.PI * 0.85, { wall: 0xbc8a5f, roof: 0xc9a227 }, 2.5);
  placeHouse('kutchaHouse', -53, -15, 0, { wall: 0xc28a58, roof: 0xa9482c }, 3.0);
  placeHouse('puccaHouse', -64, -15, 0, { wall: 0xf2e9e4, roof: 0x4a4e69, scale: 0.85 }, 3.3);

  // Vehicles neatly parked in front of separate village houses (not blocking the dirt road)
  placeVehicle('autoRickshaw', -32, -4.4, Math.PI * 0.5, {}, 1.5);          // outside house (-32, -8)
  placeVehicle('tractor', -60, -3.0, Math.PI * 0.5, {}, 1.9);               // outside pucca house (-60, -7)
  placeVehicle('car', -61, 12.6, Math.PI * 0.5, { color: 0x2e86ab }, 1.9);  // outside pucca house (-61, 9)

  // ---------- Key Family NPCs ----------
  // Mother (माँ) standing outside the small hut
  const mom = placeChar('woman', HOME_X + 3.4, HOME_Z - 1.2, Math.PI * 0.4, { shirt: 0xd65db1, pants: 0xd65db1, scale: 0.95 });

  // Brother (भाई) — starts inside the shop, walks out when player approaches
  const BRO_IN_POS = new THREE.Vector3(SHOP_X, land.heightAt(SHOP_X, SHOP_Z + 2.2), SHOP_Z + 2.2);
  const BRO_OUT_POS = new THREE.Vector3(SHOP_X, land.heightAt(SHOP_X, SHOP_Z + 4.8), SHOP_Z + 4.8);
  const brother = placeChar('man', BRO_IN_POS.x, BRO_IN_POS.z, 0, { shirt: 0x2e86ab, pants: 0x264653, scale: 0.98 });
  brother.group.position.copy(BRO_IN_POS);
  let broTargetOut = false;

  // Grandpa (दादा) fishing at the riverbank
  const DADA_X = -18.5;
  const DADA_Z = 9.5;
  const dada = placeChar('oldMan', DADA_X, DADA_Z, Math.PI * 0.52, { scale: 0.96 });
  const rodGroup = new THREE.Group();
  rodGroup.position.set(0.32, 1.05, 0.25);
  dada.group.add(rodGroup);
  addProp(new THREE.CylinderGeometry(0.02, 0.04, 4.4, 8), mat(0x6d4a2c, 0.6), rodGroup, 0, 0.5, 2.0).rotation.x = Math.PI * 0.42;
  const lineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 1.05, 4.08),
    new THREE.Vector3(0, -1.35, 4.35)
  ]);
  rodGroup.add(new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xffffff })));
  const bobber = addProp(new THREE.SphereGeometry(0.14, 12, 10), mat(0xe63946, 0.3), rodGroup, 0, -1.35, 4.35);
  addProp(new THREE.CylinderGeometry(0.32, 0.26, 0.45, 14), mat(0x3a86ff, 0.45), scene, DADA_X - 0.8, land.heightAt(DADA_X - 0.8, DADA_Z + 0.6) + 0.22, DADA_Z + 0.6);

  // Sister (बहन) working in the ground-conforming farm field (NO tree inside, NO road)
  const FARM_X = -60;
  const FARM_Z = 21;
  const farmMatSoil = mat(0x8a5d38, 0.95);
  const cropMat = mat(0x4f9d3a, 0.85);
  // Build farm bed from terrain-aligned tiles so it sits flush with the playground
  for (let fx = -4.5; fx <= 4.5; fx += 1.5) {
    for (let fz = -3.0; fz <= 3.0; fz += 1.5) {
      const tx = FARM_X + fx;
      const tz = FARM_Z + fz;
      const ty = land.heightAt(tx, tz);
      addProp(new THREE.BoxGeometry(1.56, 0.14, 1.56), farmMatSoil, scene, tx, ty + 0.03, tz);
      if (Math.abs(fx) <= 3.8 && Math.abs(fz) <= 2.4) {
        addProp(new THREE.ConeGeometry(0.28, 0.82, 6), cropMat, scene, tx, ty + 0.45, tz);
      }
    }
  }
  const sister = placeChar('woman', FARM_X + 0.5, FARM_Z - 0.5, Math.PI * 0.25, { shirt: 0x3b8ea5, pants: 0x3b8ea5, scale: 0.95 });

  // Father (पापा) chopping wood in the FOREST zone away from the river (NO road goes here)
  const PAPA_X = -46;
  const PAPA_Z = -34;
  // Add a small cluster of dense forest trees around Papa so it clearly looks like a forest
  function addForestTree(tx, tz, s = 1.0) {
    const ty = land.heightAt(tx, tz);
    const tg = new THREE.Group();
    tg.position.set(tx, ty, tz);
    addProp(new THREE.CylinderGeometry(0.28 * s, 0.36 * s, 2.2 * s, 8), mat(0x6d4a2c, 0.9), tg, 0, 1.1 * s, 0);
    addProp(new THREE.ConeGeometry(1.6 * s, 3.2 * s, 8), mat(0x2d6a4f, 0.85), tg, 0, 3.0 * s, 0);
    addProp(new THREE.ConeGeometry(1.2 * s, 2.5 * s, 8), mat(0x40916c, 0.85), tg, 0, 4.3 * s, 0);
    scene.add(tg);
    colliders.push({ x: tx, z: tz, r: 0.65 * s });
  }
  addForestTree(PAPA_X - 4.5, PAPA_Z - 2.0, 1.2);
  addForestTree(PAPA_X + 4.8, PAPA_Z - 3.2, 1.1);
  addForestTree(PAPA_X - 2.2, PAPA_Z - 5.5, 1.35);
  addForestTree(PAPA_X + 3.2, PAPA_Z - 6.0, 1.0);
  addForestTree(PAPA_X - 6.0, PAPA_Z + 2.5, 1.05);
  addForestTree(PAPA_X + 6.5, PAPA_Z + 1.8, 1.15);

  const papa = placeChar('man', PAPA_X, PAPA_Z, Math.PI * 0.5, { shirt: 0x4a7c59, pants: 0x5c4033, scale: 0.98 });
  const stumpY = land.heightAt(PAPA_X + 1.1, PAPA_Z);
  addProp(new THREE.CylinderGeometry(0.45, 0.55, 0.7, 12), mat(0x6d4a2c, 0.9), scene, PAPA_X + 1.1, stumpY + 0.35, PAPA_Z);
  for (let i = 0; i < 4; i++) {
    const log = addProp(new THREE.CylinderGeometry(0.2, 0.2, 1.8, 10), mat(0x7f5539, 0.85), scene, PAPA_X + 1.2 + (i % 2) * 0.45, stumpY + 0.2 + Math.floor(i / 2) * 0.35, PAPA_Z - 1.4);
    log.rotation.z = Math.PI / 2;
  }
  const axePivot = new THREE.Group();
  axePivot.position.set(0.32, 1.28, 0.15);
  papa.group.add(axePivot);
  addProp(new THREE.CylinderGeometry(0.035, 0.04, 1.15, 8), mat(0x8d5524, 0.65), axePivot, 0, 0.45, 0.25).rotation.x = 0.5;
  addProp(new THREE.BoxGeometry(0.08, 0.32, 0.28), mat(0xb8c0c8, 0.35), axePivot, 0, 0.92, 0.55);

  // ---------- Walking Villagers (walk along the village dirt road) ----------
  const villagers = [];
  function createWalker(charName, opts, waypoints, speed, carryColor) {
    const c = placeChar(charName, waypoints[0].x, waypoints[0].z, 0, opts);
    if (carryColor) {
      addProp(new THREE.BoxGeometry(0.42, 0.36, 0.36), mat(carryColor, 0.6), c.group, 0, 1.2, 0.42);
    }
    villagers.push({
      char: c,
      pts: waypoints,
      idx: 1,
      speed: speed || 2.1,
      paused: false
    });
  }

  createWalker('man', { shirt: 0x9b5de5, pants: 0x3a3a52, scale: 0.92 }, [
    { x: -42, z: -3.5 },
    { x: -42, z: 2.0 },
    { x: -58, z: 2.0 },
    { x: -42, z: 2.0 }
  ], 2.2, 0xe09f3e); // carrying parcel from shop along dirt road

  createWalker('child', { shirt: 0xffc83d, pants: 0x3c8d7a }, [
    { x: -64, z: 2.0 },
    { x: -34, z: 2.0 }
  ], 2.5, null);

  createWalker('policeman', { scale: 0.94 }, [
    { x: -42, z: 14.0 },
    { x: -42, z: -3.0 }
  ], 1.8, null);

  // Animals
  placeChar('cow', -55, 5.5, Math.PI * 0.75);
  placeChar('dog', -36, 1.5, Math.PI * 0.2);
  placeChar('hen', -46, 10.5, 0);
  placeChar('hen', -44.2, 11.4, Math.PI * 0.6);

  // ---------- 7 Villages, Curved Paved Road Network & Concrete Bridge ----------
  const EXTRA_VILLAGES = [
    { name: 'गाँव 1 (मुख्य)', x: -50, z: 2, primary: true },
    { name: 'गाँव 2 (उत्तर)', x: -125, z: -115 },
    { name: 'गाँव 3 (पश्चिम)', x: -165, z: 25 },
    { name: 'गाँव 4 (दक्षिण)', x: -115, z: 145 },
    { name: 'गाँव 5 (पूर्वी घाट)', x: 85, z: 8 },
    { name: 'गाँव 6 (पूर्व-उत्तर)', x: 140, z: -125 },
    { name: 'गाँव 7 (पूर्व-दक्षिण)', x: 130, z: 140 }
  ];

  // Clear trees & place houses for villages 2–7 (Village 1 is already built above)
  for (let vIdx = 1; vIdx < EXTRA_VILLAGES.length; vIdx++) {
    const v = EXTRA_VILLAGES[vIdx];
    clearTreesInRect(v.x - 18, v.z - 16, v.x + 18, v.z + 16);
    placeHouse('puccaHouse', v.x - 8, v.z - 6, 0, { wall: 0xf4c96b, roof: 0xc44536, scale: 0.92 }, 3.3);
    placeHouse('kutchaHouse', v.x + 8, v.z - 5, Math.PI * 0.1, { wall: 0xc28a58, roof: 0xa9482c }, 3.0);
    placeHouse('hut', v.x - 9, v.z + 7, Math.PI * 0.8, { wall: 0xc89564, roof: 0xd0a84e }, 2.5);
    placeHouse('puccaHouse', v.x + 7, v.z + 7, Math.PI, { wall: 0xe6ccb2, roof: 0x6d597a, scale: 0.88 }, 3.2);
  }

  // Concrete Bridge across the river (wide enough for cars & tractors!)
  const BRIDGE_Z = 0;
  const BRIDGE_X1 = -26;
  const BRIDGE_X2 = 26;
  const BRIDGE_W = 8.4;
  const bridgeGroup = new THREE.Group();
  const concreteMat = mat(0xb8c0c8, 0.82);
  const railMat = mat(0xe5e9ec, 0.7);
  const asphaltMat = mat(0x4a4e54, 0.9);
  const stripeMat = mat(0xffd166, 0.5);

  const bLen = BRIDGE_X2 - BRIDGE_X1;
  const bBaseY = Math.max(land.heightAt(BRIDGE_X1, BRIDGE_Z), land.heightAt(BRIDGE_X2, BRIDGE_Z)) + 0.55;
  const bSteps = 18;
  for (let i = 0; i < bSteps; i++) {
    const t0 = i / bSteps;
    const t1 = (i + 1) / bSteps;
    const tm = (t0 + t1) * 0.5;
    const bx = BRIDGE_X1 + bLen * tm;
    const arch = Math.sin(tm * Math.PI) * 1.35;
    const by = bBaseY + arch;
    const segLen = bLen / bSteps + 0.35;

    // Concrete deck
    addProp(new THREE.BoxGeometry(segLen, 0.65, BRIDGE_W), concreteMat, bridgeGroup, bx, by - 0.3, BRIDGE_Z);
    // Asphalt road surface
    addProp(new THREE.BoxGeometry(segLen, 0.08, BRIDGE_W - 1.2), asphaltMat, bridgeGroup, bx, by + 0.06, BRIDGE_Z);
    // Center dashed yellow line
    if (i % 2 === 0) {
      addProp(new THREE.BoxGeometry(segLen * 0.55, 0.09, 0.24), stripeMat, bridgeGroup, bx, by + 0.07, BRIDGE_Z);
    }
    // Left & right concrete side walls / railings
    addProp(new THREE.BoxGeometry(segLen, 0.95, 0.48), railMat, bridgeGroup, bx, by + 0.5, BRIDGE_Z - BRIDGE_W / 2 + 0.24);
    addProp(new THREE.BoxGeometry(segLen, 0.95, 0.48), railMat, bridgeGroup, bx, by + 0.5, BRIDGE_Z + BRIDGE_W / 2 - 0.24);

    // Bridge concrete pillars down into riverbed
    if (i === 4 || i === 9 || i === 13) {
      addProp(new THREE.BoxGeometry(1.1, 6.5, BRIDGE_W - 0.8), concreteMat, bridgeGroup, bx, by - 3.5, BRIDGE_Z);
    }
  }
  scene.add(bridgeGroup);

  function bridgeDeckY(x, z) {
    if (x >= BRIDGE_X1 && x <= BRIDGE_X2 && Math.abs(z - BRIDGE_Z) <= BRIDGE_W / 2) {
      const tm = (x - BRIDGE_X1) / bLen;
      return bBaseY + Math.sin(tm * Math.PI) * 1.35 + 0.1;
    }
    return null;
  }

  // Helper: Draw a curved, terrain-following paved road (पक्की सड़क) using Catmull-Rom spline
  const PAVED_PATHS = [
    // West main curved road -> Concrete bridge -> East main curved road
    [[-165, 25], [-115, 18], [-72, 2], [-32, 0], [-26, 0]],
    [[26, 0], [52, 4], [85, 8], [125, -35], [140, -125]],
    // West branches to Village 2 & Village 4
    [[-72, 2], [-96, -52], [-125, -115]],
    [[-72, 2], [-88, 72], [-115, 145]],
    // East branch to Village 7
    [[85, 8], [108, 68], [130, 140]]
  ];

  function addCurvedPavedRoad(pts, width = 4.6) {
    const curvePts = pts.map((p) => new THREE.Vector3(p[0], 0, p[1]));
    const curve = new THREE.CatmullRomCurve3(curvePts);
    const len = curve.getLength();
    const steps = Math.max(10, Math.ceil(len / 3.2));
    const sampled = curve.getPoints(steps);

    for (let i = 0; i < sampled.length - 1; i++) {
      const a = sampled[i];
      const b = sampled[i + 1];
      const mx = (a.x + b.x) * 0.5;
      const mz = (a.z + b.z) * 0.5;
      const ay = land.heightAt(a.x, a.z);
      const by = land.heightAt(b.x, b.z);
      const my = (ay + by) * 0.5;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const dy = by - ay;
      const horiz = Math.hypot(dx, dz);
      const segLen = Math.hypot(horiz, dy) + 0.45;
      const yaw = Math.atan2(dx, dz);
      const pitch = Math.atan2(dy, horiz);

      const seg = new THREE.Mesh(new THREE.BoxGeometry(width, 0.14, segLen), asphaltMat);
      seg.position.set(mx, my + 0.04, mz);
      seg.rotation.order = 'YXZ';
      seg.rotation.y = yaw;
      seg.rotation.x = -pitch;
      seg.receiveShadow = true;
      scene.add(seg);

      // Side shoulders (pavement border)
      const edge = new THREE.Mesh(new THREE.BoxGeometry(width + 0.85, 0.07, segLen), concreteMat);
      edge.position.set(mx, my + 0.015, mz);
      edge.rotation.order = 'YXZ';
      edge.rotation.y = yaw;
      edge.rotation.x = -pitch;
      edge.receiveShadow = true;
      scene.add(edge);

      // Dashed yellow center stripe
      if (i % 2 === 0) {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, segLen * 0.55), stripeMat);
        line.position.set(mx, my + 0.05, mz);
        line.rotation.order = 'YXZ';
        line.rotation.y = yaw;
        line.rotation.x = -pitch;
        scene.add(line);
      }
    }
  }

  PAVED_PATHS.forEach((p) => addCurvedPavedRoad(p, 4.6));

  // ---------- Player Character ----------
  let player = ToonCharacters.create(THREE, selectedCharType, { scale: 1.05 });
  scene.add(player.group);
  const START_X = -42;
  const START_Z = 5;
  player.group.position.set(START_X, land.heightAt(START_X, START_Z), START_Z);
  player.group.rotation.y = Math.PI * 1.1;

  // Direction Arrow floating above Player's head
  const arrowGroup = new THREE.Group();
  arrowGroup.position.set(0, 3.1, 0);
  player.group.add(arrowGroup);
  const arrowMat = new THREE.MeshStandardMaterial({ color: toLinear(0xffb703), emissive: toLinear(0xfb8500), emissiveIntensity: 0.45, roughness: 0.3 });
  addProp(new THREE.BoxGeometry(0.18, 0.14, 0.75), arrowMat, arrowGroup, 0, 0, 0);
  const arrowHead = addProp(new THREE.ConeGeometry(0.32, 0.6, 8), arrowMat, arrowGroup, 0, 0, 0.6);
  arrowHead.rotation.x = Math.PI / 2;

  // Backpack item mesh (appears on player's back when carrying item to brother)
  const backpackSlot = new THREE.Group();
  backpackSlot.position.set(0, 1.35, -0.35);
  player.group.add(backpackSlot);
  let carriedItem = null; // 'wood' | 'fish' | 'crop' | null
  let itemLiftAnim = 0;

  function setCarriedItem(kind) {
    carriedItem = kind;
    while (backpackSlot.children.length) backpackSlot.remove(backpackSlot.children[0]);
    if (!kind) {
      carryBadgeEl.hidden = true;
      return;
    }
    itemLiftAnim = 1.0;
    if (kind === 'wood') {
      const m = mat(0x7f5539, 0.8);
      for (let i = 0; i < 3; i++) {
        const l = addProp(new THREE.CylinderGeometry(0.11, 0.11, 0.85, 8), m, backpackSlot, (i - 1) * 0.18, i === 1 ? 0.12 : 0, 0);
        l.rotation.z = Math.PI / 2;
      }
      carryBadgeEl.textContent = '🪵 लकड़ी ले जा रहे हैं';
    } else if (kind === 'fish') {
      const body = addProp(new THREE.SphereGeometry(0.24, 10, 8), mat(0x2a9d8f, 0.35), backpackSlot, 0, 0, 0);
      body.scale.set(1.5, 0.7, 0.45);
      addProp(new THREE.ConeGeometry(0.16, 0.28, 6), mat(0x264653, 0.5), backpackSlot, -0.4, 0, 0).rotation.z = -Math.PI / 2;
      carryBadgeEl.textContent = '🐟 मछली ले जा रहे हैं';
    } else if (kind === 'crop') {
      addProp(new THREE.CylinderGeometry(0.22, 0.26, 0.55, 10), mat(0xd4a373, 0.9), backpackSlot, 0, 0, 0);
      addProp(new THREE.ConeGeometry(0.28, 0.38, 8), mat(0x4f9d3a, 0.8), backpackSlot, 0, 0.38, 0);
      carryBadgeEl.textContent = '🌾 अनाज ले जा रहे हैं';
    }
    carryBadgeEl.hidden = false;
  }

  // ---------- Sound Effects (Web Audio API) ----------
  let audioCtx = null;
  function getAudio() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playCoinSound() {
    const ctx = getAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.12);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  function playItemSound() {
    const ctx = getAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.16);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  function playBuildSound() {
    const ctx = getAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    [330, 440, 554, 660].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.18);
      gain.gain.setValueAtTime(0.14, now + idx * 0.18);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.18 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.18);
      osc.stop(now + idx * 0.18 + 0.3);
    });
  }

  // ---------- Flying Coin / Item Transfer Animations ----------
  const flyingFX = [];
  const coinGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.05, 14);
  const coinMat = new THREE.MeshStandardMaterial({
    color: toLinear(0xffd166),
    emissive: toLinear(0xf5b700),
    emissiveIntensity: 0.75,
    roughness: 0.25,
    metalness: 0.5
  });

  function spawnCoinBurst(fromObj, toObj, count = 5) {
    playCoinSound();
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(coinGeo, coinMat);
      m.rotation.z = Math.PI / 2;
      m.position.set(fromObj.position.x, fromObj.position.y + 1.8, fromObj.position.z);
      scene.add(m);
      flyingFX.push({
        mesh: m,
        from: fromObj.position.clone().add(new THREE.Vector3(0, 1.8, 0)),
        to: toObj.position.clone().add(new THREE.Vector3(0, 1.6, 0)),
        t: -i * 0.12,
        dur: 0.65,
        arc: 1.6 + (i % 3) * 0.35,
        spin: true
      });
    }
  }

  function makeMiniItemMesh(kind) {
    const grp = new THREE.Group();
    if (kind === 'wood') {
      const lm = mat(0x7f5539, 0.8);
      const l = addProp(new THREE.CylinderGeometry(0.11, 0.11, 0.75, 8), lm, grp, 0, 0, 0);
      l.rotation.z = Math.PI / 2;
    } else if (kind === 'fish') {
      const body = addProp(new THREE.SphereGeometry(0.2, 10, 8), mat(0x2a9d8f, 0.35), grp, 0, 0, 0);
      body.scale.set(1.5, 0.7, 0.45);
    } else {
      addProp(new THREE.CylinderGeometry(0.18, 0.22, 0.45, 10), mat(0xd4a373, 0.9), grp, 0, 0, 0);
      addProp(new THREE.ConeGeometry(0.24, 0.32, 8), mat(0x4f9d3a, 0.8), grp, 0, 0.32, 0);
    }
    return grp;
  }

  function spawnItemTransfer(fromObj, toObj, kind, onArrive) {
    playItemSound();
    const m = makeMiniItemMesh(kind);
    m.position.set(fromObj.position.x, fromObj.position.y + 1.5, fromObj.position.z);
    scene.add(m);
    flyingFX.push({
      mesh: m,
      from: fromObj.position.clone().add(new THREE.Vector3(0, 1.5, 0)),
      to: toObj.position.clone().add(new THREE.Vector3(0, 1.5, 0)),
      t: 0,
      dur: 0.7,
      arc: 1.9,
      spin: false,
      onArrive
    });
  }

  // ---------- Story & Question Bank ----------
  const QUESTIONS = {
    papa: [
      { ask: 'मेरे पास 5 लकड़ी है और 3 और काटी। कुल कितनी हुई?', short: '5 + 3 = ?', opts: ['7', '8', '9', '6'], ans: '8' },
      { ask: 'अगर 10 लकड़ी में से 4 बेच दी तो कितनी बची?', short: '10 - 4 = ?', opts: ['5', '6', '7', '4'], ans: '6' },
      { ask: '"जंगल" शब्द का पहला अक्षर क्या है?', short: '"जंगल" का पहला अक्षर?', opts: ['ज', 'ग', 'ल', 'क'], ans: 'ज' }
    ],
    dada: [
      { ask: 'मैंने 5 और 4 मछली पकड़ी है, बताओ कितनी मछली हुई?', short: '5 + 4 = ?', opts: ['7', '9', '6', '10'], ans: '9' },
      { ask: 'मेरे पास 8 मछलियाँ हैं, 3 तालाब में छोड़ दी। कितनी बची?', short: '8 - 3 = ?', opts: ['4', '5', '6', '7'], ans: '5' },
      { ask: 'पानी में रहने वाली जीव कौन सी है?', short: 'पानी में कौन रहती है?', opts: ['मछली', 'बकरी', 'कुत्ता', 'मुर्गी'], ans: 'मछली' }
    ],
    sister: [
      { ask: 'खेत में 4 क्यारी गेहूँ और 4 क्यारी धान हैं। कुल कितनी?', short: '4 + 4 = ?', opts: ['6', '7', '8', '9'], ans: '8' },
      { ask: '6 में 3 जोड़ने पर कितना होगा?', short: '6 + 3 = ?', opts: ['8', '9', '10', '7'], ans: '9' },
      { ask: '"खेत" शब्द में कितने अक्षर हैं?', short: '"खेत" में कितने अक्षर?', opts: ['1', '2', '3', '4'], ans: '2' }
    ],
    brother: [
      { ask: 'मेरे पास पहले 5 सामान थे, तुम 2 लाए। अब कितने हुए?', short: '5 + 2 = ?', opts: ['6', '7', '8', '5'], ans: '7' },
      { ask: 'दुकान में 9 खिलौने थे, 2 बिक गए। कितने बचे?', short: '9 - 2 = ?', opts: ['6', '7', '8', '5'], ans: '7' },
      { ask: '3 के बाद कौन सी संख्या आती है?', short: '3 के बाद क्या?', opts: ['2', '4', '5', '6'], ans: '4' }
    ]
  };
  const qCursor = { papa: 0, dada: 0, sister: 0, brother: 0 };

  function nextQuestion(key) {
    const list = QUESTIONS[key];
    const q = list[qCursor[key] % list.length];
    qCursor[key]++;
    return q;
  }

  // Story progression queue (2 rounds = 4x2 NPC visits, 80 coins target)
  const STEP_LABELS = {
    mom_start: 'माँ के पास जाओ',
    papa: 'पापा से लकड़ी लो',
    dada: 'दादा जी से मछली लो',
    sister: 'बहन से अनाज लो',
    brother: 'भाई की दुकान पर सामान दो',
    mom_end: 'माँ को सिक्के दो!'
  };

  let coins = 0;
  const TARGET_COINS = 80;
  let extraRoundsLeft = 2; // max 2 extra NPC questions if wrong answers reduced coins
  let queue = ['mom_start', 'papa', 'brother', 'dada', 'brother', 'sister', 'brother', 'papa', 'brother', 'dada', 'brother', 'sister', 'brother'];
  let currentStep = queue[0];
  let inDialogue = false;
  let dialoguePartner = null;
  let levelFinished = false;
  let speechObj = null;

  function persistGame() {
    writeSave({
      coins,
      queue,
      currentStep,
      carriedItem,
      extraRoundsLeft,
      charType: selectedCharType,
      level: 1,
      levelFinished,
      px: player.group.position.x,
      pz: player.group.position.z
    });
  }

  function setTask(step) {
    currentStep = step;
    taskTextEl.textContent = STEP_LABELS[step] || 'गाँव में घूमें';
  }

  // Restore saved progress from localStorage if available
  if (savedState && Array.isArray(savedState.queue) && savedState.queue.length > 0 && !savedState.levelFinished) {
    coins = savedState.coins || 0;
    coinCountEl.textContent = coins;
    queue = savedState.queue;
    extraRoundsLeft = typeof savedState.extraRoundsLeft === 'number' ? savedState.extraRoundsLeft : 2;
    if (typeof savedState.px === 'number' && typeof savedState.pz === 'number') {
      player.group.position.set(savedState.px, land.heightAt(savedState.px, savedState.pz), savedState.pz);
    }
    if (savedState.carriedItem) setCarriedItem(savedState.carriedItem);
    currentStep = queue[0];
    playBtn.textContent = '▶ जहाँ छोड़ा था वहीं से खेलें';
    homeSaveHintEl.textContent = `सेव मिला: लेवल 1 • ${coins} सिक्के`;
  }
  setTask(currentStep);
  homeCoinsEl.textContent = coins;
  homeLevelEl.textContent = 'लेवल 1';

  // Character Picker logic
  function swapPlayerCharacter(newType) {
    if (newType === selectedCharType) return;
    const pos = player.group.position.clone();
    const rotY = player.group.rotation.y;
    player.group.remove(arrowGroup);
    player.group.remove(backpackSlot);
    scene.remove(player.group);

    selectedCharType = newType;
    player = ToonCharacters.create(THREE, selectedCharType, { scale: 1.05 });
    player.group.position.copy(pos);
    player.group.rotation.y = rotY;
    player.group.add(arrowGroup);
    player.group.add(backpackSlot);
    scene.add(player.group);
    persistGame();
  }

  Array.from(charPickerEl.querySelectorAll('.char-btn')).forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.char === selectedCharType);
    btn.addEventListener('click', () => {
      Array.from(charPickerEl.querySelectorAll('.char-btn')).forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      swapPlayerCharacter(btn.dataset.char);
    });
  });

  // Top-down Playground Map Renderer
  function drawWorldMap() {
    if (!worldMapCanvas) return;
    const ctx = worldMapCanvas.getContext('2d');
    const W = worldMapCanvas.width;
    const H = worldMapCanvas.height;
    const toMX = (x) => ((x + 220) / 440) * W;
    const toMY = (z) => ((z + 200) / 400) * H;

    // Terrain background
    ctx.fillStyle = '#9fd37f';
    ctx.fillRect(0, 0, W, H);

    // Subtle contour hills
    ctx.fillStyle = '#8bc46b';
    ctx.beginPath(); ctx.ellipse(toMX(-130), toMY(-110), 60, 40, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(toMX(135), toMY(120), 65, 45, -0.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(toMX(-46), toMY(-38), 34, 24, 0, 0, Math.PI * 2); ctx.fill();

    // River winding north to south
    ctx.strokeStyle = '#5bb5e0';
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(toMX(0), 0);
    ctx.bezierCurveTo(toMX(14), H * 0.32, toMX(-14), H * 0.68, toMX(0), H);
    ctx.stroke();

    // Paved curved roads
    ctx.strokeStyle = '#4a4e54';
    ctx.lineWidth = 5;
    PAVED_PATHS.forEach((pts) => {
      ctx.beginPath();
      pts.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(toMX(p[0]), toMY(p[1]));
        else ctx.lineTo(toMX(p[0]), toMY(p[1]));
      });
      ctx.stroke();
    });

    // Concrete Bridge
    ctx.fillStyle = '#e5e9ec';
    ctx.strokeStyle = '#17324a';
    ctx.lineWidth = 1.5;
    ctx.fillRect(toMX(BRIDGE_X1), toMY(BRIDGE_Z) - 5, toMX(BRIDGE_X2) - toMX(BRIDGE_X1), 10);
    ctx.strokeRect(toMX(BRIDGE_X1), toMY(BRIDGE_Z) - 5, toMX(BRIDGE_X2) - toMX(BRIDGE_X1), 10);

    // 7 Villages markers
    EXTRA_VILLAGES.forEach((v) => {
      const mx = toMX(v.x);
      const my = toMY(v.z);
      ctx.fillStyle = v.primary ? '#e8583d' : '#ffd166';
      ctx.strokeStyle = '#17324a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, my, v.primary ? 8 : 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#17324a';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(v.name, mx, my - 10);
    });

    // Player live marker
    const pmx = toMX(player.group.position.x);
    const pmy = toMY(player.group.position.z);
    ctx.fillStyle = '#2e86ab';
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pmx, pmy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  drawWorldMap();

  playBtn.addEventListener('click', () => {
    gameStarted = true;
    homeScreenEl.hidden = true;
    joystickWrap.classList.remove('locked');
  });

  homeBtn.addEventListener('click', () => {
    if (inDialogue) return;
    persistGame();
    homeCoinsEl.textContent = coins;
    drawWorldMap();
    gameStarted = false;
    homeScreenEl.hidden = false;
    joystickWrap.classList.add('locked');
  });

  resetProgressBtn.addEventListener('click', () => {
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    location.reload();
  });

  // Start locked behind home screen until Play is clicked
  joystickWrap.classList.add('locked');

  function addCoins(amount) {
    coins += amount;
    coinCountEl.textContent = coins;
    homeCoinsEl.textContent = coins;
    persistGame();
  }

  function advanceStep() {
    queue.shift();
    if (queue.length === 0) {
      if (coins < TARGET_COINS && extraRoundsLeft > 0) {
        extraRoundsLeft--;
        const pick = ['papa', 'dada', 'sister'][extraRoundsLeft % 3];
        queue.push(pick, 'brother');
      } else {
        queue.push('mom_end');
      }
    }
    setTask(queue[0]);
    persistGame();
  }

  function getNpcRef(step) {
    if (step === 'mom_start' || step === 'mom_end') return mom;
    if (step === 'papa') return papa;
    if (step === 'dada') return dada;
    if (step === 'sister') return sister;
    if (step === 'brother') return brother;
    return null;
  }

  // ---------- Hindi Voice (Speech Synthesis) ----------
  function speakHindi(text, onDone) {
    let called = false;
    const finish = () => {
      if (!called) {
        called = true;
        if (onDone) onDone();
      }
    };
    const fallbackMs = Math.min(5500, Math.max(1800, text.length * 75));
    const timer = setTimeout(finish, fallbackMs);

    try {
      if ('speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'hi-IN';
        u.rate = 0.96;
        u.onend = () => {
          clearTimeout(timer);
          finish();
        };
        u.onerror = () => {
          clearTimeout(timer);
          finish();
        };
        window.speechSynthesis.speak(u);
      }
    } catch (e) {
      // Fallback timer will handle it
    }
  }

  // ---------- 3D -> 2D Speech Cloud Positioning ----------
  const projVec = new THREE.Vector3();
  function positionCloudOver(targetObj) {
    if (!targetObj || speechCloud.hidden) return;
    projVec.set(targetObj.position.x, targetObj.position.y + 2.85, targetObj.position.z);
    projVec.project(camera);
    const x = (projVec.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-projVec.y * 0.5 + 0.5) * window.innerHeight;
    const clampedX = Math.max(110, Math.min(window.innerWidth - 110, x));
    const clampedY = Math.max(110, Math.min(window.innerHeight - 90, y));
    speechCloud.style.left = clampedX + 'px';
    speechCloud.style.top = clampedY + 'px';
  }

  function showBubble(speakerName, text, targetObj) {
    speechSpeakerEl.textContent = speakerName;
    speechTextEl.textContent = text;
    speechOptionsEl.hidden = true;
    speechOptionsEl.innerHTML = '';
    speechFeedbackEl.hidden = true;
    speechCloud.classList.remove('is-question');
    speechCloud.hidden = false;
    speechObj = targetObj;
    positionCloudOver(targetObj);
  }

  function showQuestionBubble(speakerName, q, targetObj, onSolved) {
    let wrongOnce = false;
    speechSpeakerEl.textContent = speakerName;
    speechTextEl.textContent = q.short;
    speechFeedbackEl.hidden = true;
    speechOptionsEl.innerHTML = '';
    speechOptionsEl.hidden = false;
    speechCloud.classList.add('is-question');
    speechCloud.hidden = false;
    speechObj = targetObj;
    positionCloudOver(targetObj);

    speakHindi(q.ask);

    q.opts.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'opt-btn';
      btn.textContent = opt;
      btn.onclick = () => {
        if (opt === q.ans) {
          btn.classList.add('correct');
          const earned = wrongOnce ? 5 : 10;
          speechFeedbackEl.textContent = wrongOnce ? 'शाबाश! सही जवाब (+5 सिक्के)' : 'बहुत बढ़िया! (+10 सिक्के)';
          speechFeedbackEl.style.color = '#1b998b';
          speechFeedbackEl.hidden = false;
          speakHindi(wrongOnce ? 'सही जवाब! शाबाश।' : 'बहुत बढ़िया! बिल्कुल सही।', () => {
            onSolved(earned);
          });
        } else {
          wrongOnce = true;
          btn.classList.add('wrong');
          btn.disabled = true;
          speechFeedbackEl.textContent = 'फिर से कोशिश करो!';
          speechFeedbackEl.style.color = '#d62828';
          speechFeedbackEl.hidden = false;
          speakHindi('यह गलत है, फिर से कोशिश करो।');
        }
      };
      speechOptionsEl.appendChild(btn);
    });
  }

  function startDialogue(step) {
    const npc = getNpcRef(step);
    if (!npc) return;
    inDialogue = true;
    dialoguePartner = npc;
    joystickWrap.classList.add('locked');

    // Face each other
    const dx = npc.group.position.x - player.group.position.x;
    const dz = npc.group.position.z - player.group.position.z;
    player.group.rotation.y = Math.atan2(dx, dz);
    npc.group.rotation.y = Math.atan2(-dx, -dz);

    const endDialogue = () => {
      speechCloud.hidden = true;
      inDialogue = false;
      dialoguePartner = null;
      joystickWrap.classList.remove('locked');
    };

    if (step === 'mom_start') {
      const msg = 'हमारा घर छोटा है, हमें उसे बड़ा बनाना है। तुम काम करो!';
      showBubble('माँ', msg, mom.group);
      speakHindi(msg, () => {
        endDialogue();
        advanceStep();
      });
    } else if (step === 'papa') {
      const pMsg = 'पापा मुझे लकड़ी चाहिए।';
      showBubble('आप', pMsg, player.group);
      speakHindi(pMsg, () => {
        const q = nextQuestion('papa');
        showQuestionBubble('पापा', q, papa.group, (earned) => {
          addCoins(earned);
          spawnCoinBurst(papa.group, player.group, earned === 10 ? 5 : 3);
          spawnItemTransfer(papa.group, player.group, 'wood', () => setCarriedItem('wood'));
          endDialogue();
          advanceStep();
        });
      });
    } else if (step === 'dada') {
      const pMsg = 'दादा जी आप क्या कर रहे हो?';
      showBubble('आप', pMsg, player.group);
      speakHindi(pMsg, () => {
        const q = nextQuestion('dada');
        showQuestionBubble('दादा जी', q, dada.group, (earned) => {
          addCoins(earned);
          spawnCoinBurst(dada.group, player.group, earned === 10 ? 5 : 3);
          spawnItemTransfer(dada.group, player.group, 'fish', () => setCarriedItem('fish'));
          endDialogue();
          advanceStep();
        });
      });
    } else if (step === 'sister') {
      const pMsg = 'दीदी मुझे खेत से अनाज चाहिए।';
      showBubble('आप', pMsg, player.group);
      speakHindi(pMsg, () => {
        const q = nextQuestion('sister');
        showQuestionBubble('बहन', q, sister.group, (earned) => {
          addCoins(earned);
          spawnCoinBurst(sister.group, player.group, earned === 10 ? 5 : 3);
          spawnItemTransfer(sister.group, player.group, 'crop', () => setCarriedItem('crop'));
          endDialogue();
          advanceStep();
        });
      });
    } else if (step === 'brother') {
      const itemLabel = carriedItem === 'wood' ? 'लकड़ी' : carriedItem === 'fish' ? 'मछली' : 'अनाज';
      const pMsg = 'भैया मैं ' + itemLabel + ' लाया हूँ।';
      showBubble('आप', pMsg, player.group);
      speakHindi(pMsg, () => {
        const q = nextQuestion('brother');
        showQuestionBubble('भाई', q, brother.group, (earned) => {
          const prevItem = carriedItem || 'wood';
          setCarriedItem(null);
          spawnItemTransfer(player.group, brother.group, prevItem);
          addCoins(earned);
          spawnCoinBurst(brother.group, player.group, earned === 10 ? 5 : 3);
          endDialogue();
          advanceStep();
        });
      });
    } else if (step === 'mom_end') {
      const msg = 'शाबाश बेटा! अब हमारा घर बड़ा बन रहा है!';
      showBubble('माँ', msg, mom.group);
      speakHindi(msg, () => {
        endDialogue();
        levelFinished = true;
        houseBuildingAnim = true;
        houseBuildT = 0;
        spawnCoinBurst(player.group, mom.group, 8);
        playBuildSound();
        smallHome.group.visible = false;
        bigHome.group.visible = true;
        bigHome.group.scale.set(1, 1, 1);
        prepareHouseParts();
        finalCoinsEl.textContent = coins;
        setTimeout(() => {
          levelDoneEl.hidden = false;
        }, 2400);
      });
    }
  }

  replayBtn.onclick = () => { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} location.reload(); };

  // ---------- Fixed Close Camera ----------
  const CAM_OFFSET = new THREE.Vector3(0, 4.8, 7.2);
  const CAM_TARGET_Y = 1.6;
  const lookAtPos = new THREE.Vector3(player.group.position.x, player.group.position.y + CAM_TARGET_Y, player.group.position.z);
  camera.position.set(lookAtPos.x + CAM_OFFSET.x, lookAtPos.y + CAM_OFFSET.y, lookAtPos.z + CAM_OFFSET.z);
  camera.lookAt(lookAtPos);

  // ---------- Single Virtual Joystick ----------
  function createJoystick(id) {
    const el = document.getElementById(id);
    const knob = el.querySelector('.joystick-knob');
    const state = { x: 0, y: 0 };
    let pointerId = null;

    function updateKnob(x, y) {
      state.x = x;
      state.y = y;
      const maxRadius = Math.max(20, el.clientWidth / 2 - 28);
      knob.style.transform = `translate(${x * maxRadius}px, ${-y * maxRadius}px)`;
    }

    function handleMove(e) {
      const rect = el.getBoundingClientRect();
      const radius = Math.max(1, rect.width / 2 - 18);
      let x = (e.clientX - rect.left - rect.width / 2) / radius;
      let y = -(e.clientY - rect.top - rect.height / 2) / radius;
      const dist = Math.hypot(x, y);
      if (dist > 1) { x /= dist; y /= dist; }
      updateKnob(x, y);
    }

    el.addEventListener('pointerdown', (e) => {
      if (inDialogue) return;
      pointerId = e.pointerId;
      el.setPointerCapture(pointerId);
      handleMove(e);
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId === pointerId) handleMove(e);
    });
    const release = (e) => {
      if (e.pointerId === pointerId) {
        pointerId = null;
        updateKnob(0, 0);
      }
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);
    return state;
  }

  const joystick = createJoystick('joystick');

  const keys = Object.create(null);
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    keys[k] = true;
    if (e.key.startsWith('Arrow')) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  function hitsCollider(x, z) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (Math.hypot(x - c.x, z - c.z) < c.r) return true;
    }
    return false;
  }

  function shortestAngleDiff(current, target) {
    let diff = (target - current) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  // ---------- Main Loop ----------
  const clock = new THREE.Clock();
  const MOVE_SPEED = 11;
  const WORLD_LIMIT = 295;
  const desiredLook = new THREE.Vector3();
  const desiredCam = new THREE.Vector3();
  let elapsed = 0;

  function animate() {
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;

    const g = player.group;
    let moveFactor = 0;

    if (gameStarted && !inDialogue && !levelFinished) {
      let ix = joystick.x + (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
      let iy = joystick.y + (keys['w'] || keys['arrowup'] ? 1 : 0) - (keys['s'] || keys['arrowdown'] ? 1 : 0);
      const inputMag = Math.hypot(ix, iy);
      if (inputMag > 1) { ix /= inputMag; iy /= inputMag; }
      moveFactor = Math.min(1, inputMag);

      if (moveFactor > 0.05) {
        const moveX = ix;
        const moveZ = -iy;
        const targetYaw = Math.atan2(moveX, moveZ);
        g.rotation.y += shortestAngleDiff(g.rotation.y, targetYaw) * (1 - Math.exp(-dt * 12));

        const step = moveFactor * MOVE_SPEED * dt;
        const nextX = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, g.position.x + moveX * step));
        const nextZ = Math.max(-WORLD_LIMIT, Math.min(WORLD_LIMIT, g.position.z + moveZ * step));

        if ((!land.isWater(nextX, nextZ) || bridgeDeckY(nextX, nextZ) !== null) && !hitsCollider(nextX, nextZ)) {
          g.position.x = nextX;
          g.position.z = nextZ;
        } else if (!land.isWater(nextX, g.position.z) && !hitsCollider(nextX, g.position.z)) {
          g.position.x = nextX;
        } else if (!land.isWater(g.position.x, nextZ) && !hitsCollider(g.position.x, nextZ)) {
          g.position.z = nextZ;
        }
      }
    }

    const bY = bridgeDeckY(g.position.x, g.position.z);
    g.position.y = bY !== null ? bY : land.heightAt(g.position.x, g.position.z);

    // Brother walks out of shop when player comes near during 'brother' step
    const distToShop = Math.hypot(g.position.x - SHOP_X, g.position.z - (SHOP_Z + 4.5));
    broTargetOut = (currentStep === 'brother' && distToShop < 9.5);
    const broGoal = broTargetOut ? BRO_OUT_POS : BRO_IN_POS;
    const bdx = broGoal.x - brother.group.position.x;
    const bdz = broGoal.z - brother.group.position.z;
    const bDist = Math.hypot(bdx, bdz);
    let broSpeed = 0;
    if (bDist > 0.15) {
      const bStep = Math.min(bDist, 3.2 * dt);
      brother.group.position.x += (bdx / bDist) * bStep;
      brother.group.position.z += (bdz / bDist) * bStep;
      brother.group.position.y = land.heightAt(brother.group.position.x, brother.group.position.z);
      brother.group.rotation.y = Math.atan2(bdx, bdz);
      broSpeed = brother.walkSpeed;
    }

    // Proximity trigger for active story NPC
    if (gameStarted && !inDialogue && !levelFinished) {
      const targetNpc = getNpcRef(currentStep);
      if (targetNpc) {
        const dNpc = Math.hypot(g.position.x - targetNpc.group.position.x, g.position.z - targetNpc.group.position.z);
        const triggerDist = currentStep === 'brother' ? 3.4 : 3.2;
        if (dNpc < triggerDist && (currentStep !== 'brother' || bDist < 0.6)) {
          startDialogue(currentStep);
        }
      }
    }

    // Point direction arrow toward current target NPC
    const targetNpc = getNpcRef(currentStep);
    if (targetNpc && !levelFinished) {
      arrowGroup.visible = true;
      const adx = targetNpc.group.position.x - g.position.x;
      const adz = targetNpc.group.position.z - g.position.z;
      const worldAngle = Math.atan2(adx, adz);
      arrowGroup.rotation.y = worldAngle - g.rotation.y;
      arrowGroup.position.y = 3.1 + Math.sin(elapsed * 4.5) * 0.14;
    } else {
      arrowGroup.visible = false;
    }

    // Backpack item pop-in animation
    if (itemLiftAnim > 0) {
      itemLiftAnim = Math.max(0, itemLiftAnim - dt * 2.5);
      const s = 1 - itemLiftAnim * 0.5;
      backpackSlot.scale.setScalar(s);
    }

    // Update flying coins / items animations
    for (let i = flyingFX.length - 1; i >= 0; i--) {
      const fx = flyingFX[i];
      fx.t += dt;
      if (fx.t < 0) continue;
      const p = Math.min(1, fx.t / fx.dur);
      const ease = 1 - Math.pow(1 - p, 2);
      fx.mesh.position.lerpVectors(fx.from, fx.to, ease);
      fx.mesh.position.y += Math.sin(p * Math.PI) * fx.arc;
      if (fx.spin) fx.mesh.rotation.y += dt * 12;
      if (p >= 1) {
        scene.remove(fx.mesh);
        if (fx.onArrive) fx.onArrive();
        flyingFX.splice(i, 1);
      }
    }

    // Multi-part house building animation at level end
    if (houseBuildingAnim && houseBuildT < 1.2) {
      houseBuildT += dt * 0.65;
      for (let i = 0; i < houseParts.length; i++) {
        const hp = houseParts[i];
        const localT = Math.max(0, Math.min(1, (houseBuildT - hp.delay) / 0.35));
        const ease = 1 - Math.pow(1 - localT, 3);
        hp.mesh.scale.copy(hp.origScale).multiplyScalar(Math.max(0.001, ease));
        hp.mesh.position.y = hp.origPos.y + (1 - ease) * 1.4;
      }
    }

    // Walking villagers (stop if player stands in front of them)
    for (let i = 0; i < villagers.length; i++) {
      const v = villagers[i];
      const vg = v.char.group;
      const dPlayer = Math.hypot(vg.position.x - g.position.x, vg.position.z - g.position.z);
      if (dPlayer < 2.8) {
        v.char.update(dt, { speed: 0, turn: 0 });
        continue;
      }
      const pt = v.pts[v.idx];
      const dx = pt.x - vg.position.x;
      const dz = pt.z - vg.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.4) {
        v.idx = (v.idx + 1) % v.pts.length;
      } else {
        const s = Math.min(dist, v.speed * dt);
        vg.position.x += (dx / dist) * s;
        vg.position.z += (dz / dist) * s;
        vg.position.y = land.heightAt(vg.position.x, vg.position.z);
        vg.rotation.y = Math.atan2(dx, dz);
      }
      v.char.update(dt, { speed: v.char.walkSpeed * 0.85, turn: 0 });
    }

    // Update player, brother & static NPCs
    player.update(dt, { speed: moveFactor * player.walkSpeed, turn: 0 });
    brother.update(dt, { speed: broSpeed, turn: 0 });
    mom.update(dt, { speed: 0, turn: 0 });
    papa.update(dt, { speed: 0, turn: 0 });
    dada.update(dt, { speed: 0, turn: 0 });
    sister.update(dt, { speed: 0, turn: 0 });

    // Ambient village work animations
    bobber.position.y = -1.35 + Math.sin(elapsed * 2.8) * 0.1;
    rodGroup.rotation.x = Math.sin(elapsed * 1.4) * 0.04;
    axePivot.rotation.x = Math.max(-0.5, Math.sin(elapsed * 4.2) * 0.9);
    if (!inDialogue) {
      sister.group.rotation.y = Math.PI * 0.25 + Math.sin(elapsed * 0.9) * 0.35;
    }

    land.update(dt);

    // Camera framing: either fixed close follow, or framing both Player + NPC during dialogue
    const followSmooth = 1 - Math.exp(-dt * 7);
    if (inDialogue && dialoguePartner) {
      const mx = (g.position.x + dialoguePartner.group.position.x) * 0.5;
      const mz = (g.position.z + dialoguePartner.group.position.z) * 0.5;
      const my = (g.position.y + dialoguePartner.group.position.y) * 0.5 + 1.5;
      desiredLook.set(mx, my, mz);
      desiredCam.set(mx, my + 3.8, mz + 6.8);
    } else {
      desiredLook.set(g.position.x, g.position.y + CAM_TARGET_Y, g.position.z);
      desiredCam.set(
        lookAtPos.x + CAM_OFFSET.x,
        lookAtPos.y + CAM_OFFSET.y,
        lookAtPos.z + CAM_OFFSET.z
      );
    }

    lookAtPos.lerp(desiredLook, followSmooth);
    const minCamY = land.heightAt(desiredCam.x, desiredCam.z) + 2.0;
    if (desiredCam.y < minCamY) desiredCam.y = minCamY;
    camera.position.lerp(desiredCam, followSmooth);
    camera.lookAt(lookAtPos);

    if (!speechCloud.hidden && speechObj) {
      positionCloudOver(speechObj);
    }

    sun.position.set(lookAtPos.x + 40, 80, lookAtPos.z + 50);
    sun.target.position.copy(lookAtPos);

    renderer.render(scene, camera);
    requestAnimationFrame(animate);
  }

  animate();
})();
