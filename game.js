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

  // ---------- Riverside Village Layout ----------
  // Mother's small hut (will upgrade to a big pucca house at level end!)
  const HOME_X = -52;
  const HOME_Z = 10;
  const smallHome = placeHouse('hut', HOME_X, HOME_Z, Math.PI * 0.5, { wall: 0xc89564, roof: 0xd0a84e }, 2.7);
  const bigHome = placeHouse('puccaHouse', HOME_X, HOME_Z, Math.PI * 0.5, { wall: 0xffe5b4, roof: 0xc44536, scale: 1.05 }, 0);
  bigHome.group.visible = false;
  let houseBuildingAnim = false;
  let houseBuildT = 0;

  // Brother's Shop (दुकान)
  const SHOP_X = -38;
  const SHOP_Z = -10;
  const shop = placeHouse('puccaHouse', SHOP_X, SHOP_Z, 0, { wall: 0xf4c96b, roof: 0xc44536, scale: 1.05 }, 3.8);
  const awning = addProp(new THREE.BoxGeometry(5.8, 0.2, 1.8), mat(0xe8583d, 0.6), shop.group, 0, 2.75, 2.9);
  awning.rotation.x = 0.22;
  const signBoard = addProp(new THREE.BoxGeometry(3.4, 0.75, 0.16), mat(0x17324a, 0.5), shop.group, 0, 3.65, 2.35);
  addProp(new THREE.BoxGeometry(3.1, 0.5, 0.05), mat(0xffd166, 0.4), signBoard, 0, 0, 0.08);

  // Additional village houses to make it feel like a lively village
  placeHouse('kutchaHouse', -57, -8, Math.PI * 0.15, { wall: 0xc28a58, roof: 0xa9482c }, 3.2);
  placeHouse('kutchaHouse', -38, 17, Math.PI, { wall: 0xb9814f, roof: 0x9e4228 }, 3.2);
  placeHouse('puccaHouse', -70, -6, Math.PI * 0.45, { wall: 0xe6ccb2, roof: 0x6d597a, scale: 0.9 }, 3.5);
  placeHouse('hut', -68, 14, Math.PI * 0.75, { wall: 0xbc8a5f, roof: 0xc9a227 }, 2.6);
  placeHouse('kutchaHouse', -24, -22, -Math.PI * 0.2, { wall: 0xc28a58, roof: 0xa9482c }, 3.2);

  // Vehicles
  placeVehicle('autoRickshaw', -45, -1, Math.PI * 0.45, {}, 1.6);
  placeVehicle('tractor', -63, 7, Math.PI * 0.1, {}, 2.0);
  placeVehicle('car', -48, 22, Math.PI * 0.5, { color: 0x2e86ab }, 2.0);

  // ---------- Key Family NPCs ----------
  // Mother (माँ) standing outside the small hut
  const mom = placeChar('woman', HOME_X + 3.6, HOME_Z + 0.5, Math.PI * 0.5, { shirt: 0xd65db1, pants: 0xd65db1, scale: 0.95 });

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

  // Sister (बहन) working in the farm field
  const FARM_X = -58;
  const FARM_Z = 21;
  const farmGroup = new THREE.Group();
  farmGroup.position.set(FARM_X, land.heightAt(FARM_X, FARM_Z), FARM_Z);
  scene.add(farmGroup);
  addProp(new THREE.BoxGeometry(11, 0.14, 8.5), mat(0x8a5d38, 0.95), farmGroup, 0, 0.06, 0);
  const cropMat = mat(0x4f9d3a, 0.85);
  for (let r = -3; r <= 3; r += 1.5) {
    for (let c = -4.2; c <= 4.2; c += 1.15) {
      addProp(new THREE.ConeGeometry(0.28, 0.85, 6), cropMat, farmGroup, c, 0.48, r);
    }
  }
  const sister = placeChar('woman', FARM_X + 0.5, FARM_Z - 0.5, Math.PI * 0.25, { shirt: 0x3b8ea5, pants: 0x3b8ea5, scale: 0.95 });

  // Father (पापा) chopping wood near the forest edge
  const PAPA_X = -27.5;
  const PAPA_Z = -13.5;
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

  // ---------- Walking Villagers (go to & from the shop, stop if player blocks them) ----------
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
    { x: -38, z: -2.0 },
    { x: -38, z: 12.0 },
    { x: -50, z: 12.0 },
    { x: -50, z: 0.0 }
  ], 2.2, 0xe09f3e); // carrying parcel from shop

  createWalker('child', { shirt: 0xffc83d, pants: 0x3c8d7a }, [
    { x: -55, z: -2.0 },
    { x: -38, z: -2.0 },
    { x: -34, z: 5.0 },
    { x: -45, z: 5.0 }
  ], 2.5, null);

  createWalker('policeman', { scale: 0.94 }, [
    { x: -32, z: -8.0 },
    { x: -32, z: 10.0 },
    { x: -43, z: 10.0 },
    { x: -43, z: -4.0 }
  ], 1.8, null);

  // Animals
  placeChar('cow', -51, 3.5, Math.PI * 0.75);
  placeChar('dog', -33, -5.5, Math.PI * 0.2);
  placeChar('hen', -46, 13, 0);
  placeChar('hen', -44.2, 14.2, Math.PI * 0.6);

  // ---------- Player Character ----------
  const player = ToonCharacters.create(THREE, 'man', { scale: 1.05 });
  scene.add(player.group);
  const START_X = -35;
  const START_Z = 6;
  player.group.position.set(START_X, land.heightAt(START_X, START_Z), START_Z);
  player.group.rotation.y = Math.PI * 1.1;

  // Direction Arrow floating above Player's head
  const arrowGroup = new THREE.Group();
  arrowGroup.position.set(0, 3.1, 0);
  player.group.add(arrowGroup);
  const arrowMat = new THREE.MeshStandardMaterial({ color: toLinear(0xffb703), emissive: toLinear(0xfb8500), emissiveIntensity: 0.45, roughness: 0.3 });
  const arrowShaft = addProp(new THREE.BoxGeometry(0.18, 0.14, 0.75), arrowMat, arrowGroup, 0, 0, 0);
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

  function setTask(step) {
    currentStep = step;
    taskTextEl.textContent = STEP_LABELS[step] || 'गाँव में घूमें';
  }
  setTask(currentStep);

  function addCoins(amount) {
    coins += amount;
    coinCountEl.textContent = coins;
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
          setCarriedItem('wood');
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
          setCarriedItem('fish');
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
          setCarriedItem('crop');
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
          addCoins(earned);
          setCarriedItem(null);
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
        smallHome.group.visible = false;
        bigHome.group.visible = true;
        bigHome.group.scale.set(0.1, 0.1, 0.1);
        finalCoinsEl.textContent = coins;
        setTimeout(() => {
          levelDoneEl.hidden = false;
        }, 1600);
      });
    }
  }

  replayBtn.onclick = () => location.reload();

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

    if (!inDialogue && !levelFinished) {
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

        if (!land.isWater(nextX, nextZ) && !hitsCollider(nextX, nextZ)) {
          g.position.x = nextX;
          g.position.z = nextZ;
        } else if (!land.isWater(nextX, g.position.z) && !hitsCollider(nextX, g.position.z)) {
          g.position.x = nextX;
        } else if (!land.isWater(g.position.x, nextZ) && !hitsCollider(g.position.x, nextZ)) {
          g.position.z = nextZ;
        }
      }
    }

    g.position.y = land.heightAt(g.position.x, g.position.z);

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
    if (!inDialogue && !levelFinished) {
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

    // House building animation at level end
    if (houseBuildingAnim && houseBuildT < 1) {
      houseBuildT = Math.min(1, houseBuildT + dt * 0.75);
      const ease = 1 - Math.pow(1 - houseBuildT, 3);
      bigHome.group.scale.set(ease, ease, ease);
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
