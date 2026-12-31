/* Toon Characters - reusable Three.js cartoon characters, built from code (no model files).
 * Works with Three.js r128 and newer.
 *
 *   const hero = ToonCharacters.create(THREE, 'dog');   // see ToonCharacters.names
 *   scene.add(hero.group);                              // feet at y = 0, faces +z
 *   hero.update(dt, { speed: 1.5, air: 0, turn: 0 });   // every frame, dt in seconds
 *   hero.group.position.z += 1.5 * dt;                  // your game moves the group
 *   hero.dispose();                                     // when removing it
 *
 * Options: ToonCharacters.create(THREE, 'woman', { shirt: 0x00aa88, scale: 1.2 })
 */
(function (root) {
  'use strict';

  const HUMANS = {
    man:       { shirt: 0xe8583d, pants: 0x2f5d8c, hairStyle: 'short' },
    woman:     { shirt: 0x8e4fb5, pants: 0x8e4fb5, hair: 0x2a1710, shoes: 0xb8325a, hairStyle: 'long', skirt: true, scale: .95 },
    child:     { shirt: 0xffc83d, pants: 0x3c8d7a, hair: 0x5a3418, hairStyle: 'short', scale: .64, headScale: 1.28 },
    oldMan:    { shirt: 0x7a8f6a, pants: 0x6b5d52, hair: 0xe8e6e0, shoes: 0x4a3426, hairStyle: 'side', glasses: true, moustache: true, cane: true, stoop: .25, scale: .94 },
    king:      { shirt: 0x6b2c91, pants: 0x3a2456, hair: 0x6b3f1d, shoes: 0x2b1a12, hairStyle: 'short', crown: true, beard: true, moustache: true, cape: true, robe: true, scale: 1.05 },
    policeman: { shirt: 0x9cc0e8, pants: 0x1c2a4a, hair: 0x1d1410, shoes: 0x15151a, hairStyle: 'short', police: true }
  };
  const ANIMALS = {
    dog: { coat: 0xc98a4b, patch: 0x6e4324, leg: .4,  rx: .2,  ry: .2,  rz: .38, head: .19, speed: 1.8 },
    cat: { coat: 0x8d8f99, patch: 0xf1eee8, leg: .25, rx: .13, ry: .13, rz: .27, head: .15, speed: 1.3 },
    cow: { coat: 0xf6f3ec, patch: 0x2b2624, leg: .62, rx: .4,  ry: .4,  rz: .68, head: .27, speed: 1.1 },
    hen: { coat: 0xfbf4e4, patch: 0xd9402f, speed: .9 }
  };

  function toolkit(THREE) {
    const mats = new Map(), geos = [];
    const mat = (hex, rough = .72) => {
      const key = hex + ':' + rough;
      if (!mats.has(key)) {
        const c = new THREE.Color(hex);
        if (!THREE.SRGBColorSpace) c.convertSRGBToLinear(); // older Three.js only
        mats.set(key, new THREE.MeshStandardMaterial({ color: c, roughness: rough, side: THREE.DoubleSide }));
      }
      return mats.get(key);
    };
    const mesh = (geo, m, p, x = 0, y = 0, z = 0) => {
      geos.push(geo);
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.castShadow = o.receiveShadow = true;
      p.add(o);
      return o;
    };
    const ball = (r, m, p, x, y, z, sx = 1, sy = 1, sz = 1) => {
      const o = mesh(new THREE.SphereGeometry(r, 28, 20), m, p, x, y, z);
      o.scale.set(sx, sy, sz);
      return o;
    };
    const group = (p, x = 0, y = 0, z = 0) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      p.add(g);
      return g;
    };
    const lathe = (list, m, p, depth = 1, start = 0, length = Math.PI * 2) => {
      const o = mesh(new THREE.LatheGeometry(list.map(a => new THREE.Vector2(a[0], a[1])), 32, start, length), m, p);
      o.scale.z = depth;
      return o;
    };
    // tapered limb with rounded ends, hanging down from its joint
    const limb = (r1, r2, len, m, p) => {
      const pts = [];
      for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + i / 8 * Math.PI / 2; pts.push([Math.cos(a) * r2, -len + Math.sin(a) * r2]); }
      for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push([Math.cos(a) * r1, Math.sin(a) * r1]); }
      return lathe(pts, m, p);
    };
    const tube = (points, r, m, p) => mesh(new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(points.map(a => new THREE.Vector3(a[0], a[1], a[2]))), 20, r, 8), m, p);
    const cone = (r, h, m, p, x, y, z) => mesh(new THREE.ConeGeometry(r, h, 16), m, p, x, y, z);
    const cyl = (r1, r2, h, m, p, x, y, z) => mesh(new THREE.CylinderGeometry(r1, r2, h, 24), m, p, x, y, z);
    const ring = (r, t, m, p, x, y, z) => mesh(new THREE.TorusGeometry(r, t, 10, 28), m, p, x, y, z);
    const eye = (p, x, y, z, s) => {
      const e = group(p, x, y, z);
      ball(.05 * s, mat(0xffffff, .25), e, 0, 0, 0, 1.1, 1, .65);
      ball(.028 * s, mat(0x5a3a22, .2), e, 0, 0, .027 * s, 1, 1, .45);
      ball(.015 * s, mat(0x120c0a, .2), e, 0, 0, .037 * s, 1, 1, .4);
      ball(.007 * s, mat(0xffffff, .2), e, .01 * s, .011 * s, .044 * s);
      return e;
    };
    const dispose = () => { geos.forEach(g => g.dispose()); mats.forEach(m => m.dispose()); };
    return { THREE, mat, mesh, ball, group, lathe, limb, tube, cone, cyl, ring, eye, dispose };
  }

  function human(k, body, o) {
    const { THREE, mat, mesh, ball, group, lathe, limb, tube, cone, cyl, ring, eye } = k;
    const skin = mat(o.skin || 0xf0b48c, .6), hair = mat(o.hair || 0x3d2418, .55), shirt = mat(o.shirt), pants = mat(o.pants),
      shoe = mat(o.shoes || 0xf5f3ee, .5), gold = mat(0xf2b824, .3), dark = mat(0x241a18), white = mat(0xf7f5ee);

    const hips = group(body, 0, 1.02, 0);
    lathe([[0, -.13], [.17, -.1], [.215, 0], [.2, .1], [0, .11]], pants, hips, .72);
    const torso = group(hips, 0, .06, 0);
    lathe([[0, 0], [.2, 0], [.19, .12], [.215, .3], [.265, .46], [.255, .56], [.17, .64], [.075, .67], [0, .67]], shirt, torso, .68);
    lathe([[.202, 0], [.208, .025], [.202, .05]], o.robe ? gold : dark, torso, .7);
    ring(.085, .018, o.robe ? white : shirt, torso, 0, .665, 0).rotation.x = Math.PI / 2;
    cyl(.067, .075, .14, skin, torso, 0, .7, 0);
    if (o.skirt) lathe([[.215, .08], [.24, -.08], [.33, -.46]], shirt, hips, .9);
    if (o.robe) {
      lathe([[.215, .08], [.245, -.1], [.3, -.48]], shirt, hips, .85);
      lathe([[.3, -.48], [.31, -.43]], gold, hips, .86);
    }
    if (o.cape) {
      lathe([[.45, -.82], [.37, -.2], [.31, .4], [.27, .6], [.12, .66]], mat(0xb3202c), torso, .8, Math.PI * .6, Math.PI * .8);
      ring(.17, .05, white, torso, 0, .61, 0).rotation.x = Math.PI / 2;
    }
    if (o.police) {
      cyl(.045, .045, .015, gold, torso, .11, .46, .172).rotation.x = Math.PI / 2;
      tube([[0, .62, .12], [0, .48, .182], [0, .24, .158]], .022, mat(0x1c2a4a), torso);
      ball(.03, gold, torso, 0, .025, .148, 1.3, 1, .5);
    }

    const head = group(torso, 0, .99, 0);
    head.scale.setScalar(o.headScale || 1);
    ball(.255, skin, head, 0, 0, 0, .96, 1.04, .95);
    ball(.19, skin, head, 0, -.09, .045, 1, .82, .98);
    [-1, 1].forEach(s => ball(.058, skin, head, s * .245, -.02, 0, .55, 1, .8));
    const eyes = [-1, 1].map(s => {
      tube([[s * .035, .075, .235], [s * .09, .1, .238], [s * .15, .08, .212]], .013, hair, head);
      return eye(head, s * .088, .012, .212, 1);
    });
    ball(.032, skin, head, 0, -.055, .248, 1, .9, 1);
    tube([[0, .025, .232], [0, -.04, .255]], .016, skin, head);
    tube([[-.07, -.125, .215], [-.03, -.148, .232], [.03, -.148, .232], [.07, -.125, .215]], .012, mat(0xb85a52, .5), head);

    if (o.hairStyle === 'side') {
      [-1, 1].forEach(s => ball(.1, hair, head, s * .2, .02, -.06, .8, 1.1, 1.2));
      ball(.16, hair, head, 0, -.02, -.12, 1.3, .9, .9);
    } else {
      mesh(new THREE.SphereGeometry(.272, 32, 20, 0, Math.PI * 2, 0, Math.PI * .47), hair, head, 0, .012, -.012).rotation.x = -.38;
      ball(.235, hair, head, 0, .005, -.065, 1.08, 1.06, .92);
      if (!o.police && !o.crown) [[-.14, .205, .14, .085], [-.05, .235, .165, .1], [.06, .24, .16, .095], [.15, .2, .12, .08]]
        .forEach(a => ball(a[3], hair, head, a[0], a[1], a[2], 1.15, .72, 1));
    }
    if (o.hairStyle === 'long') {
      ball(.24, hair, head, 0, -.17, -.12, 1.15, 1.45, .6);
      [-1, 1].forEach(s => ball(.09, hair, head, s * .23, -.15, .01, .7, 2.1, .9));
      ball(.035, mat(0xff5c8a), head, .19, .18, .13);
    }
    if (o.moustache) [-1, 1].forEach(s => tube([[0, -.092, .255], [s * .055, -.098, .248], [s * .11, -.125, .215]], .022, hair, head));
    if (o.beard) [[0, -.235, .16, .09], [-.08, -.21, .15, .075], [.08, -.21, .15, .075], [-.15, -.155, .12, .065], [.15, -.155, .12, .065], [0, -.3, .13, .065]]
      .forEach(a => ball(a[3], hair, head, a[0], a[1], a[2]));
    if (o.glasses) {
      [-1, 1].forEach(s => {
        ring(.066, .008, dark, head, s * .09, .012, .265);
        tube([[s * .155, .012, .262], [s * .25, .02, .12], [s * .262, 0, 0]], .007, dark, head);
      });
      tube([[-.025, .025, .267], [0, .04, .275], [.025, .025, .267]], .007, dark, head);
    }
    if (o.crown) {
      cyl(.17, .16, .09, gold, head, 0, .28, 0);
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2, x = Math.sin(a) * .163, z = Math.cos(a) * .163;
        cone(.04, .12, gold, head, x, .38, z);
        ball(.022, mat(i % 2 ? 0x2a7fd4 : 0xd4213d, .2), head, x * 1.04, .28, z * 1.04);
      }
    }
    if (o.police) {
      const cap = mat(0x1c2a4a);
      cyl(.29, .265, .12, cap, head, 0, .24, -.01);
      cyl(.272, .272, .04, dark, head, 0, .185, -.01);
      cyl(.17, .17, .022, dark, head, 0, .17, .2).scale.z = .8;
      ball(.04, gold, head, 0, .24, .27, 1, 1.2, .5);
    }

    const arms = [-1, 1].map(s => {
      const sh = group(torso, s * .265, .53, 0);
      ball(.082, shirt, sh, 0, 0, 0);
      limb(.078, .06, .27, shirt, sh);
      const el = group(sh, 0, -.28, 0);
      limb(.054, .038, .26, o.robe || o.police ? shirt : skin, el);
      const hand = group(el, 0, -.3, 0);
      ball(.052, skin, hand, 0, -.035, 0, .65, 1.1, .95);
      [-.033, -.011, .011, .033].forEach(z => { const f = group(hand, 0, -.075, z); limb(.013, .011, .052, skin, f); f.rotation.z = -s * .18; });
      const th = group(hand, -s * .015, -.02, .045);
      limb(.017, .013, .05, skin, th);
      th.rotation.x = -.7;
      return { sh, el, s };
    });
    const bare = o.skirt ? skin : pants;
    const legs = [-1, 1].map(s => {
      const hp = group(hips, s * .108, -.04, 0);
      limb(.108, .082, .43, bare, hp);
      const kn = group(hp, 0, -.44, 0);
      limb(.083, .062, .42, bare, kn);
      const ft = group(kn, 0, -.45, 0);
      ball(.09, shoe, ft, 0, -.01, .055, 1, .78, 1.6);
      ball(.09, dark, ft, 0, -.058, .055, 1.06, .3, 1.66);
      return { hp, kn, ft };
    });

    let cane = null;
    if (o.cane) {
      cane = group(body, -.33, 0, .39);
      const wood = mat(0x7a4a22, .5);
      cyl(.022, .018, 1.08, wood, cane, 0, .54, 0);
      tube([[0, 1.06, 0], [0, 1.13, .02], [0, 1.12, .09], [0, 1.07, .11]], .026, wood, cane);
    }

    const stoop = o.stoop || 0, stride = o.skirt || o.robe ? .36 : o.cane ? .34 : .52;
    return { height: 2.36, pose(s) {
      const { phase, w, air, t, turn, dir } = s;
      legs.forEach((l, i) => {
        const p = phase + i * Math.PI;
        const hx = -Math.sin(p) * stride * w - air * (i ? .45 : .1);
        const kx = Math.max(0, Math.cos(p)) * stride * 1.7 * w + air * (i ? .9 : .35);
        l.hp.rotation.x = hx; l.kn.rotation.x = kx; l.ft.rotation.x = -(hx + kx) * w + air * .25;
      });
      arms.forEach((a, i) => {
        const p = phase + i * Math.PI;
        const holding = cane && a.s < 0;
        a.sh.rotation.x = holding ? -.45 + Math.sin(p) * .06 * w : Math.sin(p) * .5 * w;
        a.sh.rotation.z = a.s * (.11 + (holding ? 0 : air * (1 + Math.sin(t * 3) * .08)));
        a.el.rotation.x = holding ? -.5 : -.18 - w * .35 - air * .25;
      });
      hips.position.y = 1.02 + Math.abs(Math.cos(phase)) * .045 * w - .025 * w;
      torso.rotation.x = stoop + .07 * dir * (1 - air);
      torso.scale.y = 1 + Math.sin(t * 2) * .005;
      head.rotation.x = -stoop * .8;
      head.rotation.y = Math.sin(t * .6) * .1 * (1 - w) - turn * .25;
      eyes.forEach(e => e.scale.y = (t % 3.6) < .13 ? .12 : 1);
      if (cane) cane.position.z = .39 + Math.sin(phase) * .08 * w;
    } };
  }

  function quadruped(k, body, o, type) {
    const { mat, ball, group, limb, tube, cone, ring, eye } = k;
    const coat = mat(o.coat), patch = mat(o.patch), dark = mat(0x1b1412, .35), pink = mat(0xee9a9a, .5);
    const { leg, rx, ry, rz, head: hr } = o;
    const trunk = group(body);
    const cy = leg + ry * .55;
    ball(1, coat, trunk, 0, cy, 0, rx, ry, rz);

    if (type === 'cow') {
      [[.9, .3, .3, .2], [-.8, .5, -.35, .24], [.4, .85, -.4, .2], [-.9, -.1, .45, .16], [.85, -.1, -.55, .17]].forEach(a => {
        const len = Math.hypot(a[0], a[1], a[2]), x = a[0] / len, y = a[1] / len, z = a[2] / len;
        const spot = ball(a[3], patch, trunk, x * rx * .97, cy + y * ry * .97, z * rz * .97, 1, 1, .22);
        const n = spot.position.clone().set(x / rx, y / ry, z / rz).normalize();
        spot.quaternion.setFromUnitVectors(n.clone().set(0, 0, 1), n);
      });
      ball(.15, pink, trunk, 0, cy - ry * .95, -rz * .35, 1, .75, 1);
      [-1, 1].forEach(s => [-1, 1].forEach(q => ball(.03, pink, trunk, s * .06, cy - ry * 1.23, -rz * .35 + q * .06, 1, 1.6, 1)));
    } else {
      ball(1, patch, trunk, 0, cy - ry * .22, rz * .42, rx * .8, ry * .8, rz * .6);
    }

    const legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map((c, i) => {
      const hp = group(body, c[0] * rx * .6, leg, c[1] * rz * .6);
      const r = rx * .3;
      limb(r * 1.15, r * .85, leg * .48, coat, hp);
      const kn = group(hp, 0, -leg * .5, 0);
      limb(r * .85, r * .72, leg * .4, coat, kn);
      ball(r, type === 'cow' ? dark : patch, kn, 0, -leg * .5 + r * .6, r * .3, 1, .6, type === 'cow' ? 1 : 1.35);
      return { hp, kn, offset: (i === 1 || i === 2) ? Math.PI : 0 };
    });

    const neck = group(body, 0, cy + ry * .35, rz * .72);
    const head = group(neck, 0, ry * .65, rz * .28);
    const nl = group(neck);
    nl.rotation.x = Math.atan2(rz * .28, ry * .65) - Math.PI;
    limb(rx * .55, rx * .62, Math.hypot(rz * .28, ry * .65), coat, nl);
    ball(hr, coat, head, 0, 0, 0, 1, .95, .95);
    const eyes = [-1, 1].map(s => eye(head, s * hr * .42, hr * .18, hr * .85, hr * 5.2));

    if (type === 'cow') {
      ball(hr * .7, pink, head, 0, -hr * .48, hr * .75, 1.15, .8, .85);
      [-1, 1].forEach(s => {
        ball(hr * .09, dark, head, s * hr * .3, -hr * .4, hr * 1.34);
        ball(hr * .34, patch, head, s * hr * 1.15, hr * .3, -hr * .1, 1.5, .6, .5).rotation.z = -s * .25;
        tube([[s * hr * .45, hr * .75, 0], [s * hr * .8, hr * 1.15, 0], [s * hr * .72, hr * 1.5, hr * .05]], hr * .12, mat(0xe8d9b0, .4), head);
      });
      ball(hr * .5, patch, head, hr * .55, hr * .4, hr * .45, .8, 1, .65);
    } else {
      const dog = type === 'dog';
      ball(hr * .55, mat(dog ? 0xe8c79a : 0xf1eee8), head, 0, -hr * .3, hr * (dog ? .9 : .75), 1.1, .75, dog ? 1.2 : .7);
      ball(hr * .17, dog ? dark : pink, head, 0, -hr * .14, hr * (dog ? 1.55 : 1.18), 1.2, .9, .8);
      [-1, 1].forEach(s => {
        if (dog) {
          ball(hr * .45, patch, head, s * hr * .95, hr * .05, -hr * .1, .5, 1.6, .85).rotation.z = s * .3;
        } else {
          cone(hr * .42, hr * .85, coat, head, s * hr * .6, hr * .98, 0).rotation.z = -s * .35;
          cone(hr * .24, hr * .55, pink, head, s * hr * .6, hr * .95, hr * .2).rotation.z = -s * .35;
          [-.08, .08, .24].forEach(d => tube([[s * hr * .35, -hr * .3, hr * 1.1], [s * hr * 1.5, -hr * (.3 + d * 2), hr * .9]], hr * .012, mat(0xffffff), head));
        }
      });
      if (dog) ball(hr * .2, pink, head, 0, -hr * .66, hr * 1.1, 1, .35, 1.4);
      ring(rx * .6, rx * .11, mat(dog ? 0xd4213d : 0x2a7fd4), neck, 0, ry * .2, rz * .09).rotation.x = Math.PI / 2 + .4;
      ball(rx * .15, mat(0xf2b824, .3), neck, 0, ry * .02, rz * .09 + rx * .65);
    }

    // tail: chain of joints so it can wave
    const tail = [];
    let joint = group(trunk, 0, cy + ry * .3, -rz * .92);
    const seg = type === 'cat' ? .11 : type === 'cow' ? .2 : .09;
    const thick = type === 'cow' ? .03 : type === 'cat' ? .032 : .045;
    joint.rotation.x = type === 'cow' ? .25 : type === 'cat' ? 2.3 : 2.1;
    for (let i = 0; i < 4; i++) {
      tail.push(joint);
      limb(thick, thick, seg, coat, joint);
      if (i === 3) ball(thick * (type === 'cow' ? 2.3 : 1.15), patch, joint, 0, -seg, 0, 1, type === 'cow' ? 2 : 1.3, 1);
      else joint = group(joint, 0, -seg, 0);
    }

    return { height: cy + ry * 1.3 + hr * 1.8, pose(s) {
      const { phase, w, air, t, turn } = s;
      legs.forEach(l => {
        const p = phase + l.offset;
        l.hp.rotation.x = -Math.sin(p) * .5 * w - air * .45 * (l.hp.position.z > 0 ? 1 : -1);
        l.kn.rotation.x = Math.max(0, Math.cos(p)) * .8 * w + air * .5;
      });
      body.position.y = Math.abs(Math.cos(phase)) * leg * .05 * w;
      head.rotation.x = Math.sin(t * 1.7) * .05 + Math.sin(phase * 2) * .04 * w;
      head.rotation.y = Math.sin(t * .7) * .18 * (1 - w) - turn * .3;
      const wag = type === 'dog' ? 7 : 2;
      tail.forEach((j, i) => j.rotation.z = Math.sin(t * wag - i * .7) * (type === 'dog' ? .22 : .14));
      eyes.forEach(e => e.scale.y = (t % 4.1) < .13 ? .12 : 1);
    } };
  }

  function hen(k, body, o) {
    const { mat, ball, group, cone, cyl, tube, eye } = k;
    const coat = mat(o.coat), red = mat(o.patch), orange = mat(0xf29a1f, .5);
    const trunk = group(body);
    ball(.24, coat, trunk, 0, .42, -.02, .9, .92, 1.15);
    ball(.15, coat, trunk, 0, .5, .14, 1, 1.2, 1);
    [-.5, -.25, 0, .25, .5].forEach(a => {
      const f = group(trunk, 0, .46, -.23);
      f.rotation.set(-.75, a, 0);
      ball(.07, a ? coat : mat(0xe9dcc0), f, 0, .12, 0, .65, 2.1, .3);
    });
    const wings = [-1, 1].map(s => {
      const j = group(trunk, s * .19, .51, 0);
      ball(.13, mat(0xf0e4c8), j, s * .025, -.07, -.04, .3, .8, 1.3);
      return { j, s };
    });
    const head = group(trunk, 0, .7, .2);
    ball(.12, coat, head, 0, 0, 0);
    const eyes = [-1, 1].map(s => {
      const e = eye(head, s * .082, .025, .083, .7);
      e.rotation.y = s * .65;
      return e;
    });
    cone(.045, .12, orange, head, 0, -.01, .165).rotation.x = Math.PI / 2;
    [[0, .125, .055, .035], [0, .15, 0, .045], [0, .125, -.055, .035]].forEach(a => ball(a[3], red, head, a[0], a[1], a[2], .6, 1.1, 1));
    ball(.03, red, head, 0, -.085, .11, .7, 1.7, .8);
    const legs = [-1, 1].map(s => {
      const hp = group(body, s * .085, .27, 0);
      cyl(.018, .018, .26, orange, hp, 0, -.13, 0);
      [-.55, 0, .55].forEach(a => tube([[0, -.255, 0], [Math.sin(a) * .11, -.258, Math.cos(a) * .11]], .014, orange, hp));
      return hp;
    });
    return { height: .95, pose(s) {
      const { phase, w, air, t, turn } = s;
      legs.forEach((l, i) => l.rotation.x = -Math.sin(phase + i * Math.PI) * .7 * w + air * .5);
      wings.forEach(x => x.j.rotation.z = x.s * (air * (.9 + Math.sin(t * 18) * .65) + Math.abs(Math.sin(phase)) * .08 * w));
      head.position.z = .2 + Math.sin(phase * 2) * .04 * w;
      head.rotation.x = Math.max(0, Math.sin(t * 1.3) - .8) * 2.5 * (1 - w) * (1 - air);
      head.rotation.y = Math.sin(t * .9) * .35 * (1 - w) - turn * .3;
      trunk.position.y = Math.abs(Math.cos(phase)) * .02 * w;
      eyes.forEach(e => e.scale.y = (t % 2.9) < .12 ? .12 : 1);
    } };
  }

  function create(THREE, name, options) {
    const base = HUMANS[name] || ANIMALS[name];
    if (!base) throw new Error('Unknown character "' + name + '". Use one of: ' + names.join(', '));
    const o = Object.assign({}, base, options);
    const k = toolkit(THREE);
    const group = new THREE.Group();   // yours to move and rotate
    const body = new THREE.Group();    // animated by the library
    const rig = new THREE.Group();
    group.add(body);
    body.add(rig);
    const scale = o.scale || 1;
    body.scale.setScalar(scale);
    const made = HUMANS[name] ? human(k, rig, o) : name === 'hen' ? hen(k, rig, o) : quadruped(k, rig, o, name);
    const walkSpeed = o.speed || (name === 'oldMan' ? 1 : name === 'child' ? 1.4 : 1.7);
    const cadence = { dog: 7.5, cat: 9, cow: 4.5, hen: 11, child: 8.5, oldMan: 5 }[name] || 6.2;
    let phase = 0, w = 0, air = 0, dir = 0, t = Math.random() * 10;

    function update(dt, input) {
      const i = input || {};
      const speed = i.speed || 0, k8 = 1 - Math.exp(-dt * 9);
      const amount = Math.max(-1, Math.min(1, speed / walkSpeed));
      t += dt;
      phase += amount * cadence * dt;
      air += (Math.max(0, Math.min(1, i.air || 0)) - air) * k8;
      w += (Math.abs(amount) * (1 - air) - w) * k8;
      dir += (amount - dir) * k8;
      made.pose({ phase, w, air, t, turn: i.turn || 0, dir });
    }
    update(0);
    return { name, group, update, walkSpeed, height: made.height * scale, dispose: k.dispose };
  }

  const names = Object.keys(HUMANS).concat(Object.keys(ANIMALS));
  const api = { create, names };
  root.ToonCharacters = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* Toon World - reusable Three.js cartoon vehicles and houses, built from code (no model files).
 * Works with Three.js r128 and newer.
 *
 *   const truck = ToonWorld.create(THREE, 'fireTruck');   // see ToonWorld.names
 *   scene.add(truck.group);                               // sits on y = 0, front faces +z
 *   truck.update(dt, { speed: 4, steer: 0, action: true }); // every frame
 *   truck.group.position.z += 4 * dt;                     // your game moves the group
 *   truck.dispose();
 *
 * action: ladder, dumper bed, bus door or house door (true = raised/open)
 * Options: color (vehicles), wall and roof (houses), floors (building), scale
 */
(function (root) {
  'use strict';

  const VEHICLES = ['car', 'bus', 'fireTruck', 'dumper', 'autoRickshaw', 'tractor'];
  const HOUSES = ['puccaHouse', 'kutchaHouse', 'hut', 'building'];

  function toolkit(THREE) {
    const owned = [];
    const keep = x => (owned.push(x), x);
    const color = hex => {
      const c = new THREE.Color(hex);
      if (!THREE.SRGBColorSpace) c.convertSRGBToLinear(); // older Three.js only
      return c;
    };
    const cache = new Map();
    const mat = (hex, rough = .7, metal = 0) => {
      const key = [hex, rough, metal].join();
      if (!cache.has(key)) cache.set(key, keep(new THREE.MeshStandardMaterial({ color: color(hex), roughness: rough, metalness: metal, side: THREE.DoubleSide })));
      return cache.get(key);
    };
    const glow = hex => keep(new THREE.MeshStandardMaterial({ color: color(hex), emissive: color(hex), emissiveIntensity: .15, roughness: .25 }));

    // painted textures: 'brick', 'mud', 'straw', 'tile', 'plaster'
    const textured = (kind, hex, rx = 1, ry = 1) => {
      if (typeof document === 'undefined') return mat(hex, .95);
      const cv = document.createElement('canvas');
      cv.width = cv.height = 256;
      const g = cv.getContext('2d');
      g.fillStyle = '#' + hex.toString(16).padStart(6, '0');
      g.fillRect(0, 0, 256, 256);
      let seed = 11;
      const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const shade = a => r() > .5 ? 'rgba(255,255,255,' + a + ')' : 'rgba(0,0,0,' + a + ')';
      for (let i = 0; i < 2200; i++) { g.fillStyle = shade(.07); const s = kind === 'mud' ? 2 + r() * 7 : 1 + r() * 3; g.fillRect(r() * 256, r() * 256, s, s); }
      if (kind === 'brick' || kind === 'tile') {
        for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) {
          const px = x * 64 + (y % 2) * 32;
          g.fillStyle = shade(r() * .14); g.fillRect(px, y * 32, 64, 32);
          g.fillStyle = kind === 'brick' ? '#d9cbb8' : 'rgba(0,0,0,.4)';
          g.fillRect(px, y * 32, 64, 3); g.fillRect(px, y * 32, 3, 32);
        }
      }
      if (kind === 'straw') for (let i = 0; i < 1400; i++) {
        const x = r() * 256, y = r() * 256;
        g.strokeStyle = shade(.3); g.lineWidth = 1 + r() * 2;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 8 - 4, y + 14 + r() * 24); g.stroke();
      }
      const tex = keep(new THREE.CanvasTexture(cv));
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(rx, ry);
      if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace; else tex.encoding = THREE.sRGBEncoding;
      return keep(new THREE.MeshStandardMaterial({ map: tex, roughness: .95, side: THREE.DoubleSide }));
    };

    const mesh = (geo, m, p, x = 0, y = 0, z = 0) => {
      keep(geo);
      const o = new THREE.Mesh(geo, m);
      o.position.set(x, y, z);
      o.castShadow = o.receiveShadow = true;
      p.add(o);
      return o;
    };
    const box = (w, h, d, m, p, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), m, p, x, y, z);
    const cyl = (r1, r2, h, m, p, x, y, z, seg = 24) => mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m, p, x, y, z);
    const ball = (r, m, p, x, y, z) => mesh(new THREE.SphereGeometry(r, 20, 14), m, p, x, y, z);
    const group = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
    // side profile [[z, y], ...] stretched across a width, with rounded edges
    const profile = (points, width, m, p, bevel = .06, arches) => {
      const s = new THREE.Shape();
      s.moveTo(points[0][0], points[0][1]);
      (arches || []).forEach(a => { s.lineTo(a[0] - a[2], a[1]); s.absarc(a[0], a[1], a[2], Math.PI, 0, true); });
      points.slice(1).forEach(q => s.lineTo(q[0], q[1]));
      s.closePath();
      const depth = width - bevel * 2;
      const o = mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 20 }), m, p, depth / 2, 0, 0);
      o.rotation.y = -Math.PI / 2;
      return o;
    };
    const dispose = () => owned.forEach(x => x.dispose());
    return { THREE, mat, glow, textured, mesh, box, cyl, ball, group, profile, dispose };
  }

  function vehicle(k, body, name, o) {
    const { mat, glow, box, cyl, ball, group, profile } = k;
    const paint = mat(o.color ?? { car: 0x1d6fd6, bus: 0xe8a317, fireTruck: 0xc81e1e, dumper: 0xf2b20f, autoRickshaw: 0x1f8a4c, tractor: 0xc62f23 }[name], .32, .25);
    const glass = mat(0x27455c, .08, .6), black = mat(0x17181a, .85), dark = mat(0x3a3d42, .6, .3), chrome = mat(0xd4d8dd, .25, .8), white = mat(0xf2f2ee, .4);
    const head = glow(0xfff3c4), tail = glow(0xd91f1f), wheels = [];

    const wheel = (x, y, z, r, w, front) => {
      const pivot = group(body, x, y, z), spin = group(pivot);
      cyl(r, r, w, black, spin, 0, 0, 0, 32).rotation.z = Math.PI / 2;
      const side = Math.sign(x) || 1;
      cyl(r * .6, r * .6, .02, chrome, spin, side * (w / 2 + .005), 0, 0).rotation.z = Math.PI / 2;
      for (let i = 0; i < 3; i++) box(.02, r * 1.05, r * .12, dark, spin, side * (w / 2 + .022), 0, 0).rotation.x = i * Math.PI / 3;
      cyl(r * .16, r * .16, .06, chrome, spin, side * (w / 2 + .03), 0, 0).rotation.z = Math.PI / 2;
      wheels.push({ pivot, spin, r, front });
    };
    const pair = (z, y, r, w, x, front) => [-1, 1].forEach(s => wheel(s * x, y, z, r, w, front));
    // headlights, tail lights, bumpers and mirrors
    const fittings = (front, rear, y, half, mirrorY, mirrorZ) => {
      [-1, 1].forEach(s => {
        box(.3, .18, .07, head, body, s * (half - .28), y, front);
        box(.22, .16, .07, tail, body, s * (half - .22), y, rear);
        box(.2, .03, .03, black, body, s * (half + .08), mirrorY, mirrorZ);
        box(.07, .22, .14, paint, body, s * (half + .2), mirrorY, mirrorZ);
      });
      box(half * 2, .16, .14, dark, body, 0, y - .24, front);
      box(half * 2, .16, .14, dark, body, 0, y - .24, rear);
      box(.5, .13, .02, white, body, 0, y - .24, front + .08);
    };

    let extra = () => {}, height, length;

    if (name === 'car') {
      profile([[-2, .38], [2, .38], [2.05, .75], [1.75, .95], [.95, 1.08], [-1.5, 1.1], [-2, .95]], 1.7, paint, body, .1, [[-1.3, .38, .47], [1.3, .38, .47]]);
      profile([[-1.35, 1.1], [1.05, 1.08], [.45, 1.6], [-.85, 1.62]], 1.48, glass, body, .07);
      profile([[-.95, 1.62], [.5, 1.6], [.3, 1.72], [-.75, 1.73]], 1.52, paint, body, .05);
      [-1, 1].forEach(s => {
        box(.03, .54, .1, paint, body, s * .75, 1.36, -.2);
        box(.02, .045, .22, chrome, body, s * .86, .92, -.45);
        box(.015, .6, .015, dark, body, s * .855, .74, -.2);
      });
      pair(-1.3, .4, .4, .28, .78); pair(1.3, .4, .4, .28, .78, true);
      fittings(2.14, -2.1, .76, .84, 1.2, .82);
      box(.6, .13, .04, black, body, 0, .76, 2.15);
      height = 1.75; length = 4.3;
    }

    if (name === 'bus') {
      profile([[-3.3, .6], [3.3, .6], [3.35, 2.7], [3.05, 3], [-3.2, 3], [-3.3, 2.7]], 2.4, paint, body, .12, [[-2.1, .6, .65], [2.2, .6, .65]]);
      [-1, 1].forEach(s => {
        for (let i = 0; i < (s > 0 ? 5 : 6); i++) box(.04, .8, .82, glass, body, s * 1.2, 2.15, -2.6 + i * .97);
        box(.035, .14, 6.5, white, body, s * 1.205, 1.45, 0);
      });
      box(2.1, 1.15, .05, glass, body, 0, 2.02, 3.47);
      box(2, .8, .05, glass, body, 0, 2.15, -3.43);
      box(1.3, .25, .05, black, body, 0, 2.79, 3.46);
      box(.03, 1.95, .85, black, body, 1.205, 1.65, 2.45);
      const doors = [-1, 1].map(s => {
        const hinge = group(body, 1.24, 1.65, 2.45 + s * .43);
        box(.05, 1.9, .42, white, hinge, 0, 0, -s * .21);
        box(.06, 1.2, .3, glass, hinge, 0, .25, -s * .21);
        return { hinge, s };
      });
      pair(-2.1, .55, .55, .36, 1.1); pair(2.2, .55, .55, .36, 1.1, true);
      fittings(3.47, -3.43, 1.05, 1.18, 2.3, 3.2);
      extra = s => doors.forEach(d => d.hinge.rotation.y = -d.s * s.open * 1.5);
      height = 3.15; length = 6.9;
    }

    if (name === 'fireTruck' || name === 'dumper') {
      box(1.5, .28, 6, dark, body, 0, .82, -.1);
      profile([[1.25, .85], [3.2, .85], [3.25, 1.75], [2.95, 2.65], [1.25, 2.65]], 2.3, paint, body, .1, [[2.3, .85, .7]]);
      box(2, .72, .05, glass, body, 0, 2.17, 3.22).rotation.x = -.32;
      [-1, 1].forEach(s => box(.04, .7, .9, glass, body, s * 1.16, 2.08, 2.05));
      [2.3, -1.2, -2.5].forEach((z, i) => pair(z, .65, .65, .42, 1.08, i === 0));
      fittings(3.38, -3.15, 1.18, 1.12, 2.15, 2.95);
      box(.9, .3, .04, black, body, 0, 1.45, 3.35);
      height = 3.2; length = 6.8;
    }

    if (name === 'fireTruck') {
      profile([[-3.1, .9], [1.1, .9], [1.1, 2.15], [-3.1, 2.15]], 2.3, paint, body, .08, [[-2.5, .9, .73], [-1.2, .9, .73]]);
      [-1, 1].forEach(s => {
        [-2.45, -1.2, .35].forEach((z, i) => box(.03, i === 2 ? 1 : .45, i === 2 ? 1.2 : 1.05, chrome, body, s * 1.16, i === 2 ? 1.5 : 1.88, z));
        box(.035, .1, 4.2, white, body, s * 1.162, 1.57, -1);
        const reel = cyl(.22, .22, .1, mat(0xd9c38a), body, s * .7, 2.35, .7); reel.rotation.z = Math.PI / 2;
      });
      const turn = group(body, 0, 2.2, -2.4);
      cyl(.5, .6, .25, dark, turn, 0, 0, 0);
      const ladder = group(turn, 0, .25, 0);
      const rails = (p, w, len, y) => {
        [-1, 1].forEach(s => { box(.07, .09, len, chrome, p, s * w, y, len / 2 - .2); box(.04, .04, len, chrome, p, s * w, y + .22, len / 2 - .2); });
        for (let z = 0; z < len - .2; z += .32) box(w * 2, .04, .05, chrome, p, 0, y, z);
      };
      rails(ladder, .34, 4, 0);
      const upper = group(ladder, 0, .08, 0);
      rails(upper, .26, 3.8, 0);
      const lamps = [-1, 1].map(s => {
        const m = glow(s < 0 ? 0xff2626 : 0x2670ff);
        box(.55, .2, .35, m, body, s * .5, 2.86, 2.2);
        return { m, s };
      });
      extra = s => {
        ladder.rotation.x = -s.open * .75;
        upper.position.z = s.open * 2.2;
        lamps.forEach(l => l.m.emissiveIntensity = s.on && Math.sin(s.t * 12) * l.s > 0 ? 1.4 : .1);
      };
      height = 3.3;
    }

    if (name === 'dumper') {
      const bed = group(body, 0, 1.05, -3);
      const bedMat = mat(0xd9890b, .55, .3);
      box(2.3, .14, 4, bedMat, bed, 0, .07, 2);
      [-1, 1].forEach(s => {
        box(.12, 1.15, 4, bedMat, bed, s * 1.14, .7, 2);
        for (let z = .5; z < 4; z += 1) box(.07, 1.15, .14, paint, bed, s * 1.23, .7, z);
      });
      box(2.4, 1.4, .12, bedMat, bed, 0, .82, 4);
      const gate = group(bed, 0, 1.3, 0);
      box(2.3, 1.15, .1, bedMat, gate, 0, -.58, 0);
      const sand = group(bed, 0, .14, 2);
      for (let i = 0; i < 9; i++) ball(.55, mat(0xc7a165, 1), sand, (i % 3 - 1) * .55, .3, (Math.floor(i / 3) - 1) * 1).scale.y = .8;
      const ram = cyl(.09, .09, 1, chrome, body, 0, 1.2, -.2);
      extra = s => {
        const a = s.open * .85;
        bed.rotation.x = -a;
        gate.rotation.x = -s.open * 1.1;
        sand.position.z = 2 - s.open * 1.3;
        sand.scale.setScalar(1 - s.open * .45);
        const h = .05 + Math.sin(a) * 2.8;
        ram.scale.y = h; ram.position.y = 1 + h / 2;
      };
    }

    if (name === 'autoRickshaw') {
      profile([[-1.3, .35], [.9, .35], [1.35, .55], [1.25, 1.1], [.7, 1.1], [.55, .65], [-.55, .65], [-.6, 1.1], [-1.3, 1.1]], 1.35, paint, body, .1, [[-.85, .35, .36]]);
      profile([[-1.35, 1.85], [.95, 1.85], [.75, 2.1], [-1.15, 2.12]], 1.45, mat(0xf4c20d, .5), body, .08);
      profile([[-1.35, 1.1], [-1.1, 1.1], [-1.15, 1.85], [-1.35, 1.85]], 1.4, black, body, .03);
      [-1, 1].forEach(s => box(.06, .85, .06, black, body, s * .62, 1.48, .82).rotation.x = -.1);
      box(1.22, .68, .03, glass, body, 0, 1.45, .86).rotation.x = -.1;
      box(1.1, .18, .5, black, body, 0, .75, -.75);
      box(.7, .05, .05, black, body, 0, 1.12, .62);
      wheel(0, .3, 1.2, .3, .18, true);
      pair(-.85, .3, .3, .2, .68);
      ball(.12, head, body, 0, .85, 1.38);
      [-1, 1].forEach(s => box(.16, .14, .05, tail, body, s * .5, .75, -1.42));
      height = 2.2; length = 2.9;
    }

    if (name === 'tractor') {
      box(.8, .35, 2.6, dark, body, 0, .8, .3);
      profile([[.2, .9], [1.75, .9], [1.75, 1.5], [1.55, 1.68], [.2, 1.75]], .9, paint, body, .1);
      box(.65, .5, .05, black, body, 0, 1.25, 1.86);
      [-1, 1].forEach(s => {
        ball(.11, head, body, s * .28, 1.6, 1.82);
        profile([[-1.65, 1.35], [-1.35, 1.95], [-.35, 1.95], [-.05, 1.35], [-.3, 1.35], [-.5, 1.75], [-1.2, 1.75], [-1.45, 1.35]], .45, paint, group(body, s * .9, 0, 0), .04);
        box(.14, .12, .05, tail, body, s * .9, 1.7, -1.6);
      });
      box(1.4, .15, 1.1, paint, body, 0, 1.05, -.75);
      box(.55, .14, .45, black, body, 0, 1.5, -1);
      box(.55, .5, .12, black, body, 0, 1.8, -1.25);
      cyl(.07, .07, 1.1, dark, body, .28, 2.2, 1);
      cyl(.04, .04, .7, dark, body, 0, 1.6, -.05).rotation.x = -.6;
      const sw = cyl(.25, .25, .05, black, body, 0, 1.92, -.25); sw.rotation.x = -.6;
      pair(-.85, .85, .85, .45, .92); pair(1.45, .48, .48, .28, .68, true);
      height = 2.75; length = 3.6;
    }

    let t = 0, open = 0, steer = 0;
    return { kind: 'vehicle', height, length, pose(dt, i) {
      t += dt;
      open += ((i.action ? 1 : 0) - open) * (1 - Math.exp(-dt * 2.5));
      steer += ((i.steer || 0) - steer) * (1 - Math.exp(-dt * 8));
      wheels.forEach(w => { w.spin.rotation.x += (i.speed || 0) * dt / w.r; if (w.front) w.pivot.rotation.y = -steer * .45; });
      extra({ t, open, on: !!i.action });
    } };
  }

  function house(k, body, name, o) {
    const { THREE, mat, textured, mesh, box, cyl, ball, group, profile } = k;
    const wood = mat(0x6e4020, .65), frame = mat(0xf2eee4, .6), glass = mat(0x3d6480, .1, .5), black = mat(0x14100e, 1), stone = mat(0x9b958c, .95), iron = mat(0x2d3033, .5, .6);
    let door, height, length;

    const addDoor = (x, y, z, w, h, m) => {
      box(w + .16, h + .1, .08, wood, body, x, y + h / 2, z);
      box(w, h, .02, black, body, x, y + h / 2, z + .05);
      door = group(body, x - w / 2, y + h / 2, z + .09);
      box(w, h, .07, m || wood, door, w / 2, 0, 0);
      [-.22, .22].forEach(d => box(w * .7, h * .3, .02, m || wood, door, w / 2, d * h, .045));
      ball(.05, mat(0xd8a835, .3, .7), door, w * .84, 0, .09);
    };
    const window_ = (x, y, z, w, h, grill) => {
      box(w + .14, h + .14, .08, frame, body, x, y, z);
      box(w, h, .03, glass, body, x, y, z + .045);
      box(.05, h, .03, frame, body, x, y, z + .07);
      box(w, .05, .03, frame, body, x, y, z + .07);
      box(w + .26, .08, .2, stone, body, x, y - h / 2 - .1, z + .06);
      if (grill) for (let i = 1; i < 6; i++) box(.025, h, .025, iron, body, x - w / 2 + i * w / 6, y, z + .1);
    };
    // pitched roof with its ridge running left to right
    const gable = (w, d, base, rise, roof, wall) => {
      const tri = profile([[-d / 2, base], [d / 2, base], [0, base + rise]], w, wall, body, .02);
      tri.castShadow = true;
      const slope = Math.hypot(d / 2 + .45, rise * (1 + .9 / d));
      const a = Math.atan2(rise, d / 2);
      [-1, 1].forEach(s => box(w + .7, .16, slope, roof, body, 0, base + rise / 2 - .05, s * (d / 4 + .17)).rotation.x = s * a);
      cyl(.12, .12, w + .75, roof, body, 0, base + rise + .06, 0).rotation.z = Math.PI / 2;
    };

    if (name === 'puccaHouse') {
      const wall = textured('plaster', o.wall ?? 0xf0c56b);
      const trim = mat(o.roof ?? 0xb5523b, .8);
      box(6.3, .3, 4.8, stone, body, 0, .15, 0);
      box(6, 3, 4.4, wall, body, 0, 1.8, 0);
      box(6.5, .22, 4.9, trim, body, 0, 3.4, 0);
      [[6.3, .14, 0, 2.3], [6.3, .14, 0, -2.3], [.14, 4.74, 3.08, 0], [.14, 4.74, -3.08, 0]].forEach(a => box(a[0], .55, a[1], wall, body, a[2], 3.78, a[3]));
      cyl(.55, .55, .9, mat(0x222428, .7), body, 1.9, 4.6, -1.1);
      [-1, 1].forEach(s => box(.1, .7, .1, iron, body, 1.9 + s * .4, 3.85, -1.1));
      addDoor(0, .3, 2.22, 1.1, 2.1);
      [-1.95, 1.95].forEach(x => { window_(x, 1.9, 2.22, 1.2, 1.1, true); box(1.6, .1, .5, trim, body, x, 2.65, 2.4); });
      box(2.2, .14, 1, trim, body, 0, 2.65, 2.65);
      [-.95, .95].forEach(x => cyl(.08, .1, 2.35, frame, body, x, 1.45, 3.05));
      box(2.2, .3, .9, stone, body, 0, .15, 2.85);
      box(1.8, .15, .4, stone, body, 0, .075, 3.5);
      height = 5.1; length = 7;
    }

    if (name === 'kutchaHouse') {
      const wall = textured('mud', o.wall ?? 0xb9814f, 2, 1);
      const roof = textured('tile', o.roof ?? 0xa9482c, 4, 2);
      box(5.6, .25, 4.4, textured('mud', 0x96643c, 3, 1), body, 0, .125, .15);
      box(5, 2.3, 3.6, wall, body, 0, 1.4, 0);
      gable(5, 3.6, 2.55, 1.4, roof, wall);
      addDoor(-.7, .25, 1.82, 1, 1.8);
      window_(1.35, 1.55, 1.82, .75, .65, true);
      box(5.05, .5, .04, mat(0x8a4f31, 1), body, 0, .5, 1.81);
      [1.6, 2.1].forEach((x, i) => {
        const r = .28 - i * .07;
        ball(r, mat(0xa4542f, .9), body, x, .25 + r, 2.05);
        cyl(r * .55, r * .45, r * .5, mat(0xa4542f, .9), body, x, .25 + r * 2, 2.05);
      });
      height = 4.1; length = 5.8;
    }

    if (name === 'hut') {
      const wall = textured('mud', o.wall ?? 0xc08a58, 5, 1);
      const straw = textured('straw', o.roof ?? 0xc9a14a, 6, 2);
      cyl(1.95, 2.05, .2, textured('mud', 0x96643c, 5, 1), body, 0, .1, 0, 40);
      cyl(1.65, 1.75, 1.9, wall, body, 0, 1.15, 0, 40);
      [[2.45, 1.3, 2.45], [1.8, 1.15, 3.05], [1.05, .95, 3.6]].forEach(a => mesh(new THREE.ConeGeometry(a[0], a[1], 40, 1, true), straw, body, 0, a[2], 0));
      cyl(.08, .13, .35, wood, body, 0, 4.2, 0);
      box(1.2, 1.75, .25, wall, body, 0, 1.05, 1.64);
      addDoor(0, .2, 1.76, .8, 1.5);
      height = 4.4; length = 4.9;
    }

    if (name === 'building') {
      const floors = Math.max(1, Math.round(o.floors ?? 4)), fh = 2.6, top = .3 + floors * fh;
      const wall = textured('brick', o.wall ?? 0xb4573d, 4, floors * 1.5);
      const trim = mat(o.roof ?? 0xe8e0d0, .8);
      box(7.4, .3, 5.4, stone, body, 0, .15, 0);
      box(7, floors * fh, 5, wall, body, 0, .3 + floors * fh / 2, 0);
      for (let f = 0; f < floors; f++) {
        const y = .3 + f * fh;
        box(7.2, .18, 5.2, trim, body, 0, y + fh, 0);
        [-2.3, 0, 2.3].forEach(x => {
          if (f === 0 && x === 0) return;
          window_(x, y + 1.4, 2.52, 1.1, 1.2);
          if (f > 0) {
            box(1.7, .12, .7, trim, body, x, y + .28, 2.85);
            box(1.7, .06, .06, iron, body, x, y + 1.05, 3.17);
            for (let i = 0; i <= 8; i++) box(.035, .75, .035, iron, body, x - .82 + i * .205, y + .68, 3.17);
          }
        });
        [-1, 1].forEach(s => [-1.2, 1.2].forEach(z => box(.06, 1.2, 1, glass, body, s * 3.52, y + 1.4, z)));
      }
      [[7.2, .15, 0, 2.55], [7.2, .15, 0, -2.55], [.15, 5.1, 3.55, 0], [.15, 5.1, -3.55, 0]].forEach(a => box(a[0], .6, a[1], trim, body, a[2], top + .45, a[3]));
      box(1.8, 1.4, 1.8, wall, body, -1.8, top + .85, -.8);
      addDoor(0, .3, 2.52, 1.3, 2.1);
      box(2.2, .14, .9, trim, body, 0, 2.7, 2.95);
      box(2, .15, .6, stone, body, 0, .075, 3);
      height = top + 1.6; length = 7.6;
    }

    let open = 0;
    return { kind: 'house', height, length, pose(dt, i) {
      open += ((i.action ? 1 : 0) - open) * (1 - Math.exp(-dt * 4));
      door.rotation.y = -open * 1.8;
    } };
  }

  const names = VEHICLES.concat(HOUSES);
  function create(THREE, name, options) {
    if (!names.includes(name)) throw new Error('Unknown model "' + name + '". Use one of: ' + names.join(', '));
    const o = Object.assign({}, options);
    const k = toolkit(THREE);
    const group = new THREE.Group(), body = new THREE.Group();
    group.add(body);
    const scale = o.scale || 1;
    body.scale.setScalar(scale);
    const made = VEHICLES.includes(name) ? vehicle(k, body, name, o) : house(k, body, name, o);
    const update = (dt, input) => made.pose(dt, input || {});
    update(0);
    return { name, kind: made.kind, group, update, height: made.height * scale, length: made.length * scale, dispose: k.dispose };
  }

  const api = { create, names, vehicles: VEHICLES, houses: HOUSES };
  root.ToonWorld = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

/* Toon Land - a reusable Three.js countryside: forest, fields, river, dirt roads and a bridge,
 * with six flat, empty village sites. Built from code. Works with Three.js r128 and newer.
 *
 *   const land = ToonLand.create(THREE, { seed: 5, trees: 2600 });
 *   scene.add(land.group);                 // 600 x 600 units, centred on 0,0
 *   land.update(dt);                       // every frame (flowing water)
 *   player.position.y = land.heightAt(x, z);
 *   land.isWater(x, z);                    // true in the river (false on the bridge)
 *   land.villages;                         // [{ name, x, z, radius }]
 *   land.dispose();
 */
(function (root) {
  'use strict';

  const SIZE = 600, HALF = SIZE / 2, ROAD = 3.2, WATER = -1.2;
  const BRIDGE = { x1: -23, x2: 23, width: 8, rise: 1.5 };
  const VILLAGES = [[-170, -160], [-190, 20], [-120, 180], [150, -170], [200, 40], [120, 180]]
    .map((v, i) => ({ name: 'Village ' + (i + 1), x: v[0], z: v[1], radius: 38 }));
  const FIELDS = [ // x, z, width, depth
    [-235, -150, 50, 70], [-250, 84, 60, 50], [-190, 205, 55, 55], [222, -160, 55, 65], [258, 102, 55, 60], [188, 190, 55, 60],
    [-76, -55, 46, 55], [70, 65, 30, 50]
  ];
  const PATHS = [
    [[-300, 0], [-190, 20], [-100, 5], [-55, 0], [-23, 0]],
    [[23, 0], [55, 0], [100, 8], [200, 40], [300, 40]],
    [[-100, 5], [-140, -70], [-170, -160]],
    [[-100, 5], [-90, 100], [-120, 180]],
    [[100, 8], [120, -90], [150, -170]],
    [[100, 8], [90, 100], [120, 180]]
  ];

  // smooth curve through the road points, sampled about every 3 units
  function smooth(pts) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i - 1] || pts[i], b = pts[i], c = pts[i + 1], d = pts[i + 2] || c;
      const n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 3);
      for (let j = 0; j < n; j++) {
        const t = j / n, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3)));
      }
    }
    out.push(pts[pts.length - 1]);
    return out;
  }
  const ROADS = PATHS.map(smooth);

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const riverX = z => 30 * Math.sin(z / 110) + 12 * Math.sin(z / 47);
  const riverDist = (x, z) => {
    const s = 30 / 110 * Math.cos(z / 110) + 12 / 47 * Math.cos(z / 47);
    return Math.abs(x - riverX(z)) / Math.sqrt(1 + s * s);
  };
  function roadDist(x, z) {
    let best = 1e9;
    for (const r of ROADS) for (let i = 0; i < r.length - 1; i++) {
      const a = r[i], b = r[i + 1];
      if (Math.abs(a[0] - x) > 40 || Math.abs(a[1] - z) > 40) continue;
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      best = Math.min(best, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t));
    }
    return best;
  }
  const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    return (hash(ix, iz) * (1 - u) + hash(ix + 1, iz) * u) * (1 - v) + (hash(ix, iz + 1) * (1 - u) + hash(ix + 1, iz + 1) * u) * v;
  }
  const villageDist = (x, z) => Math.min(...VILLAGES.map(v => Math.hypot(x - v.x, z - v.z) - v.radius));
  const fieldDist = (x, z) => Math.min(...FIELDS.map(f => Math.max(Math.abs(x - f[0]) - f[2] / 2, Math.abs(z - f[1]) - f[3] / 2)));

  // ground height without the bridge: flat for villages, fields and roads, hills elsewhere
  function ground(x, z) {
    const rd = riverDist(x, z);
    if (rd < 19) return -4 * (1 - ease(8, 19, rd));
    const flat = Math.min(villageDist(x, z), fieldDist(x, z), roadDist(x, z) - 6, rd - 26);
    const edge = ease(225, HALF, Math.max(Math.abs(x), Math.abs(z)));
    const hill = noise(x / 55 + 9, z / 55 + 4) * 7 + noise(x / 21, z / 21) * 2 + edge * 16;
    return hill * ease(2, 34, flat);
  }
  const deck = x => BRIDGE.rise * Math.pow(Math.cos(Math.PI * x / (BRIDGE.x2 - BRIDGE.x1)), 2);
  const onBridge = (x, z) => x > BRIDGE.x1 && x < BRIDGE.x2 && Math.abs(z) <= BRIDGE.width / 2;
  const heightAt = (x, z) => onBridge(x, z) ? deck(x) : ground(x, z);
  const isWater = (x, z) => !onBridge(x, z) && ground(x, z) < WATER;

  function create(THREE, options) {
    const o = Object.assign({ seed: 5, trees: 2600, grass: 6000 }, options);
    const owned = [], keep = x => (owned.push(x), x);
    let seed = o.seed * 7919 + 1;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const color = hex => { const c = new THREE.Color(hex); if (!THREE.SRGBColorSpace) c.convertSRGBToLinear(); return c; };
    const mat = (hex, extra) => keep(new THREE.MeshStandardMaterial(Object.assign({ color: color(hex), roughness: .95 }, extra)));
    const group = new THREE.Group();
    const add = (geo, m, x = 0, y = 0, z = 0, cast = true) => {
      keep(geo);
      const mesh = new THREE.Mesh(geo, m);
      mesh.position.set(x, y, z);
      mesh.castShadow = cast; mesh.receiveShadow = true;
      group.add(mesh);
      return mesh;
    };
    const texture = (base, paint, rx = 1, ry = 1) => {
      if (typeof document === 'undefined') return null;
      const cv = document.createElement('canvas'); cv.width = cv.height = 256;
      const g = cv.getContext('2d'); g.fillStyle = base; g.fillRect(0, 0, 256, 256);
      paint(g);
      const t = keep(new THREE.CanvasTexture(cv));
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4;
      if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace; else t.encoding = THREE.sRGBEncoding;
      return t;
    };
    const speckle = (g, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = (rnd() > .5 ? 'rgba(255,255,255,' : 'rgba(0,0,0,') + a + ')'; const s = 1 + rnd() * 4; g.fillRect(rnd() * 256, rnd() * 256, s, s); } };
    const painted = (tex, fallback, extra) => tex ? keep(new THREE.MeshStandardMaterial(Object.assign({ map: tex, roughness: .95 }, extra))) : mat(fallback, extra);
    // flat strip following rows of [leftX, leftY, leftZ, rightX, rightY, rightZ, distance]
    const ribbon = (rows, m) => {
      const pos = [], uv = [], idx = [];
      rows.forEach((r, i) => {
        pos.push(r[0], r[1], r[2], r[3], r[4], r[5]);
        uv.push(0, r[6] / 8, 1, r[6] / 8);
        if (i) { const a = i * 2 - 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx); geo.computeVertexNormals();
      return add(geo, m, 0, 0, 0, false);
    };

    // ---- terrain ----
    const seg = 240;
    const land = new THREE.PlaneGeometry(SIZE, SIZE, seg, seg);
    land.rotateX(-Math.PI / 2);
    const p = land.attributes.position, cols = [];
    const grassA = color(0x6fa94a), grassB = color(0x93bc55), forest = color(0x4f8040), sand = color(0xc9ae77), bed = color(0x6d6248), earth = color(0xc4a06c);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), y = ground(x, z);
      p.setY(i, y);
      const c = grassA.clone().lerp(grassB, noise(x / 17, z / 17));
      if (villageDist(x, z) < 0) c.lerp(earth, .25 + .45 * noise(x / 6, z / 6));
      else if (noise(x / 75, z / 75) > .5) c.lerp(forest, .6);
      const rd = riverDist(x, z);
      if (rd < 20) c.copy(y < WATER - .5 ? bed : sand);
      cols.push(c.r, c.g, c.b);
    }
    land.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    land.computeVertexNormals();
    add(land, keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })), 0, 0, 0, false);

    // ---- river ----
    const ripples = texture('#3f86ad', g => {
      for (let i = 0; i < 180; i++) { g.strokeStyle = 'rgba(220,245,255,' + (.1 + rnd() * .3) + ')'; g.lineWidth = 1 + rnd() * 2; const x = rnd() * 256, y = rnd() * 256; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 10, y - 5, x + 20 + rnd() * 20, y); g.stroke(); }
    });
    const water = [];
    for (let z = -HALF; z <= HALF; z += 4) {
      const x = riverX(z), s = (riverX(z + 1) - riverX(z - 1)) / 2, w = 14 * Math.sqrt(1 + s * s);
      water.push([x - w, WATER, z, x + w, WATER, z, z]);
    }
    ribbon(water, painted(ripples, 0x3f86ad, { roughness: .15, metalness: .2, transparent: true, opacity: .88 }));

    // ---- dirt roads ----
    const dirt = texture('#b08a5a', g => {
      speckle(g, 3000, .14);
      g.fillStyle = 'rgba(70,45,20,.22)'; g.fillRect(52, 0, 40, 256); g.fillRect(164, 0, 40, 256); // wheel ruts
    });
    const roadMat = painted(dirt, 0xb08a5a, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    ROADS.forEach((r, n) => {
      let d = 0;
      ribbon(r.map((q, i) => {
        const a = r[i - 1] || q, b = r[i + 1] || q, len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const nx = -(b[1] - a[1]) / len * ROAD, nz = (b[0] - a[0]) / len * ROAD;
        d += Math.hypot(q[0] - a[0], q[1] - a[1]);
        const h = (x, z) => Math.max(0, ground(x, z)) + .07 + n * .004;
        return [q[0] - nx, h(q[0] - nx, q[1] - nz), q[1] - nz, q[0] + nx, h(q[0] + nx, q[1] + nz), q[1] + nz, d];
      }), roadMat);
    });

    // ---- bridge ----
    const wood = mat(0x8a5a30), darkWood = mat(0x5c3a1e), stone = mat(0x9a948a), W = BRIDGE.width;
    const box = (w, h, d, m, x, y, z) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z);
    const step = 1.15;
    for (let x = BRIDGE.x1 + step / 2; x < BRIDGE.x2; x += step) {
      const slope = Math.atan((deck(x + .1) - deck(x - .1)) / .2);
      box(step - .06, .3, W, x % 2 > 0 ? wood : darkWood, x, deck(x) - .15, 0).rotation.z = slope;
      [-1, 1].forEach(s => {
        box(step + .05, .18, .22, darkWood, x, deck(x) + 1.25, s * (W / 2 - .15)).rotation.z = slope;
        box(step + .05, .5, .4, darkWood, x, deck(x) - .5, s * (W / 2 - .35)).rotation.z = slope;
      });
    }
    for (let x = BRIDGE.x1 + 1; x <= BRIDGE.x2; x += 4.4) [-1, 1].forEach(s => box(.3, 1.5, .3, wood, x, deck(x) + .6, s * (W / 2 - .15)));
    [-11, 0, 11].forEach(x => {
      box(1.6, 5, W - .8, stone, x, deck(x) - 3.1, 0);
      box(2.2, .4, W - .2, stone, x, deck(x) - .8, 0);
    });
    [BRIDGE.x1, BRIDGE.x2].forEach(x => [-1, 1].forEach(s => box(1, 2, 1, stone, x, .8, s * (W / 2))));

    // ---- farm fields: ploughed furrows with a fence ----
    const soil = texture('#8a5d38', g => {
      for (let x = 0; x < 256; x += 32) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, 0, 12, 256); g.fillStyle = 'rgba(255,220,170,.18)'; g.fillRect(x + 16, 0, 8, 256); }
      speckle(g, 1500, .12);
    }, 6, 6);
    const soilMat = painted(soil, 0x8a5d38), posts = [];
    FIELDS.forEach(f => {
      const [x, z, w, d] = f;
      add(new THREE.PlaneGeometry(w, d), soilMat, x, .09, z, false).rotation.x = -Math.PI / 2;
      for (let i = -w / 2; i <= w / 2; i += 5) posts.push([x + i, z - d / 2 - 1], [x + i, z + d / 2 + 1]);
      for (let i = -d / 2 + 5; i < d / 2; i += 5) posts.push([x - w / 2 - 1, z + i], [x + w / 2 + 1, z + i]);
    });

    // ---- instanced scenery ----
    const dummy = new THREE.Object3D();
    const scatter = (geo, m, list, place, cast = true) => {
      keep(geo);
      const inst = new THREE.InstancedMesh(geo, m, list.length);
      list.forEach((item, i) => {
        dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
        const tint = place(item, dummy);
        dummy.updateMatrix(); inst.setMatrixAt(i, dummy.matrix);
        if (tint) inst.setColorAt(i, tint);
      });
      inst.castShadow = cast; inst.receiveShadow = true;
      inst.frustumCulled = false;
      group.add(inst);
      return inst;
    };
    const find = (count, ok) => {
      const list = [];
      for (let tries = 0; list.length < count && tries < count * 30; tries++) {
        const x = (rnd() - .5) * (SIZE - 6), z = (rnd() - .5) * (SIZE - 6);
        if (ok(x, z)) list.push({ x, z, y: ground(x, z), s: .7 + rnd() * .7, r: rnd() * 6.28, k: rnd() });
      }
      return list;
    };
    const clear = (x, z, m) => riverDist(x, z) > 20 + m && villageDist(x, z) > m && fieldDist(x, z) > m && roadDist(x, z) > ROAD + m;

    const trees = find(o.trees, (x, z) => clear(x, z, 5) && (noise(x / 75, z / 75) > .5 || Math.max(Math.abs(x), Math.abs(z)) > 262 || rnd() < .04));
    const pines = trees.filter(t => t.k < .45), leafy = trees.filter(t => t.k >= .45);
    const white = () => mat(0xffffff);
    const part = (list, geo, m, dx, dy, dz, sx, sy, sz, tints) => scatter(geo, m, list, (t, d) => {
      const c = Math.cos(t.r), s = Math.sin(t.r);
      d.position.set(t.x + (dx * c + dz * s) * t.s, t.y + dy * t.s, t.z + (dz * c - dx * s) * t.s);
      d.rotation.y = t.r; d.scale.set(sx * t.s, sy * t.s, sz * t.s);
      return tints && tints[Math.floor(t.k * 97) % tints.length];
    });
    const bark = mat(0x6d4a2c);
    part(trees, new THREE.CylinderGeometry(.28, .45, 4, 7), bark, 0, 1.8, 0, 1, 1, 1);
    const pineTints = [0x2f6b3c, 0x3b7a3f, 0x275a3a].map(color);
    [[2.5, 3.6, 4], [2, 3.2, 5.7], [1.4, 2.8, 7.3]].forEach(a => part(pines, new THREE.ConeGeometry(a[0], a[1], 9), white(), 0, a[2], 0, 1, 1, 1, pineTints));
    const leafTints = [0x4f9140, 0x6ca43e, 0x3e7d38, 0x87a83b].map(color);
    [[0, 5.3, 0, 2.3], [1.3, 4.3, .4, 1.6], [-1.1, 4.5, -.6, 1.7]].forEach(a => part(leafy, new THREE.IcosahedronGeometry(1, 1), mat(0xffffff, { flatShading: true }), a[0], a[1], a[2], a[3], a[3] * .9, a[3], leafTints));

    const tufts = find(o.grass, (x, z) => clear(x, z, 1));
    part(tufts, new THREE.ConeGeometry(.22, .7, 4), white(), 0, .25, 0, 1, 1, 1, [0x6da545, 0x8bb84c, 0xa9b954].map(color));
    part(find(350, (x, z) => clear(x, z, 2)), new THREE.IcosahedronGeometry(.6, 0), mat(0x8f8b83, { flatShading: true }), 0, .2, 0, 1.3, .7, 1);
    const reeds = [];
    for (let z = -HALF + 4; z < HALF; z += 2.2) [-1, 1].forEach(s => {
      const x = riverX(z) + s * (14.5 + rnd() * 4), rz = z + rnd() * 2;
      if (Math.abs(rz) > 9 && rnd() < .7) reeds.push({ x, z: rz, y: ground(x, rz), s: .7 + rnd() * .8, r: rnd() * 6, k: rnd() });
    });
    part(reeds, new THREE.ConeGeometry(.12, 2, 5), mat(0x7d9c3c), 0, .8, 0, 1, 1, 1);
    const fence = posts.map(q => ({ x: q[0], z: q[1], y: ground(q[0], q[1]), s: 1, r: 0, k: 0 }));
    part(fence, new THREE.BoxGeometry(.25, 1.2, .25), darkWood, 0, .6, 0, 1, 1, 1);

    let t = 0;
    return {
      group, size: SIZE, heightAt, isWater,
      villages: VILLAGES.map(v => Object.assign({}, v)),
      fields: FIELDS.map(f => ({ x: f[0], z: f[1], width: f[2], depth: f[3] })),
      roads: ROADS, bridge: Object.assign({}, BRIDGE),
      update(dt) { t += dt; if (ripples) ripples.offset.y = -t * .12; },
      dispose() { owned.forEach(x => x.dispose()); }
    };
  }

  const api = { create, heightAt, isWater, villages: VILLAGES };
  root.ToonLand = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
