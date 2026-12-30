import * as THREE from "three";

/**
 * Stylized 3D Cartoon Dinosaur Character Sculpting & Rigging Factory
 * Three Reference Showcase Champions matching D03_front.png, D04_front/side.png, D08_front.png:
 *   - D03 「撒嬌小暴龍・露比」 (Bipedal T-Rex, open smile + teeth, strawberry clip, 3 heart crests)
 *   - D04 「傲嬌三角龍・紅豆」 (Bipedal Triceratops, scalloped frill + 3 horns, red bell collar, crossed arms)
 *   - D08 「暖陽劍龍・小葉」 (Quadruped Stegosaurus, leaf plates, daisy garland, 4 tail spikes)
 *
 * All 3 feature:
 *   - High-segment organic smooth geometry (no low-poly blockiness)
 *   - 512px procedural dermal pebble-scale bump + dappled color + iris textures
 *   - Separate PBR materials per body part (skin, headSkin, belly, crest/plate, accessory, iris)
 *   - Real joint hierarchies driven by THREE.AnimationMixer (Idle, Walk, Run, Jump, Happy, Sleep)
 */

export const DINO_3D_DESIGNS = {
  D03: {
    id: "D03",
    key: "ruby_trex",
    name: "撒嬌小暴龍・露比",
    species: "暴龍 (T-Rex)",
    posture: "兩足直立可愛大頭身比",
    features: ["3 個心形頭冠", "左鬢草莓髮夾", "張口微笑含小乳齒與粉舌", "小短手前伸撒嬌", "珊瑚粉斑點鱗片與奶油分節肚皮"],
    palette: { main: "#ea8c79", head: "#f09986", spot: "#c95b4b", belly: "#fae3c8", crest: "#f8eab8", irisOuter: "#7c3f1d", irisInner: "#e6a145" },
  },
  D04: {
    id: "D04",
    key: "hongdou_triceratops",
    name: "傲嬌三角龍・紅豆",
    species: "三角龍 (Triceratops)",
    posture: "兩足直立雙手抱胸傲嬌站姿",
    features: ["波浪皺褶深紅滾邊頭盾＋3顆骨釘", "雙彎眉角＋鼻尖小角", "深紅蝴蝶結金鈴鐺項圈", "雙臂交叉傲嬌抱胸", "翠金大眼與微揚嘴角"],
    palette: { main: "#e27a72", head: "#ea8880", spot: "#b94946", belly: "#fae1c7", frillEdge: "#b84343", irisOuter: "#2d5d46", irisInner: "#d4b449" },
  },
  D08: {
    id: "D08",
    key: "xiaoye_stegosaurus",
    name: "暖陽劍龍・小葉",
    species: "劍龍 (Stegosaurus)",
    posture: "四足圓潤親和站姿",
    features: ["交錯雙排夕陽葉脈骨板", "11 朵黃色小雛菊藤蔓花環", "尾端 4 根象牙尾刺", "溫柔微笑與腮紅雀斑", "嫩葉綠細鱗皮膚與奶油分節腹部"],
    palette: { main: "#7db16c", head: "#8dc07c", spot: "#4e7a43", belly: "#dce7bc", plateBase: "#85a659", plateTip: "#e39a54", irisOuter: "#43612b", irisInner: "#b7bd4c" },
  },
};

// ---------------------------------------------------------------------------
// 1. Shared Procedural Stylized PBR Textures
// ---------------------------------------------------------------------------
function makeScaleTextures(mainHex = "#7eb06e", spotHex = "#56834b", includeSpots = true) {
  const w = 512;
  const h = 512;
  const colCanvas = document.createElement("canvas");
  colCanvas.width = w;
  colCanvas.height = h;
  const c = colCanvas.getContext("2d");

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const b = bumpCanvas.getContext("2d");

  c.fillStyle = mainHex;
  c.fillRect(0, 0, w, h);
  b.fillStyle = "#808080";
  b.fillRect(0, 0, w, h);

  for (let i = 0; i < 360; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    const r = 10 + Math.random() * 22;
    const g = c.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? "rgba(255,255,255,0.065)" : "rgba(0,0,0,0.04)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }

  for (let row = 0; row < 44; row++) {
    for (let col = 0; col < 44; col++) {
      const sx = ((col + (row % 2) * 0.5) / 44) * w + (Math.random() - 0.5) * 3.5;
      const sy = (row / 44) * h + (Math.random() - 0.5) * 3.5;
      const rx = 4.1 + Math.random() * 1.7;
      const ry = 3.7 + Math.random() * 1.5;

      const bg = b.createRadialGradient(sx, sy, 0.5, sx, sy, rx);
      bg.addColorStop(0, "#d8d8d8");
      bg.addColorStop(0.72, "#9a9a9a");
      bg.addColorStop(1, "#5c5c5c");
      b.fillStyle = bg;
      b.beginPath();
      b.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
      b.fill();

      c.fillStyle = "rgba(255,255,255,0.035)";
      c.beginPath();
      c.ellipse(sx - 0.6, sy - 0.6, rx * 0.65, ry * 0.65, 0, 0, Math.PI * 2);
      c.fill();
    }
  }

  if (includeSpots) {
    c.fillStyle = spotHex;
    for (let i = 0; i < 60; i++) {
      const sx = Math.random() * w;
      const sy = 56 + Math.random() * (h - 150);
      const rx = 4.5 + Math.random() * 10;
      const ry = rx * (0.7 + Math.random() * 0.35);
      c.globalAlpha = 0.28 + Math.random() * 0.24;
      c.beginPath();
      c.ellipse(sx, sy, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

function makeBellyTexture(bellyHex = "#dce6b8", ribHex = "#b8ca8d") {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = bellyHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = ribHex;
  ctx.lineWidth = 4;
  for (let y = 20; y < 256; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.quadraticCurveTo(128, y + 10, 256, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLeafPlateTexture(baseGreen = "#8ca95c", tipOrange = "#e39c58") {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const g = ctx.createLinearGradient(0, 256, 0, 0);
  g.addColorStop(0, baseGreen);
  g.addColorStop(0.45, "#b7aa62");
  g.addColorStop(1, tipOrange);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = "rgba(85, 70, 35, 0.25)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(128, 250);
  ctx.lineTo(128, 24);
  ctx.stroke();
  ctx.lineWidth = 3;
  [190, 145, 100, 62].forEach((vy) => {
    ctx.beginPath();
    ctx.moveTo(128, vy);
    ctx.quadraticCurveTo(75, vy - 18, 42, vy - 38);
    ctx.moveTo(128, vy);
    ctx.quadraticCurveTo(181, vy - 18, 214, vy - 38);
    ctx.stroke();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFrillTexture(innerHex = "#e27a72", edgeHex = "#b44141", spotHex = "#c75750") {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(128, 175, 25, 128, 130, 132);
  g.addColorStop(0, innerHex);
  g.addColorStop(0.7, "#d76661");
  g.addColorStop(1, edgeHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = spotHex;
  for (let i = 0; i < 24; i++) {
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(36 + Math.random() * 184, 36 + Math.random() * 170, 4 + Math.random() * 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeIrisTexture(outerColor = "#3f5d2b", innerColor = "#b5ba4c") {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#11160d";
  ctx.fillRect(0, 0, 256, 256);

  const g = ctx.createRadialGradient(128, 128, 28, 128, 128, 118);
  g.addColorStop(0, "#10140d");
  g.addColorStop(0.42, "#14190f");
  g.addColorStop(0.48, innerColor);
  g.addColorStop(0.84, outerColor);
  g.addColorStop(1, "#1e2e14");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(128, 128, 122, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const qFromEuler = (rx, ry, rz) => {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz));
  return [q.x, q.y, q.z, q.w];
};

// Shared glossy Pixar cartoon eye builder with configurable lash/brow style
function buildGlossyEyePair(headBone, opts) {
  const {
    irisMap,
    headMat,
    blushMat,
    eyeX = 0.31,
    eyeY = 0.11,
    eyeZ = 0.44,
    yawAngle = 0.34,
    browTilt = 0, // >0 angry/tsundere furrowed brow, 0 gentle
    eyeScale = 1.0,
    blushOpacity = 0.55,
    frecklesColor = null,
  } = opts;

  const scleraMat = new THREE.MeshStandardMaterial({ color: 0xfefefe, roughness: 0.22 });
  const irisMat = new THREE.MeshStandardMaterial({ map: irisMap, roughness: 0.15, metalness: 0.06 });
  const corneaMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.04,
    transparent: true,
    opacity: 0.26,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  const lashMat = new THREE.MeshStandardMaterial({ color: 0x261a16, roughness: 0.45 });
  const spMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  [-1, 1].forEach((side) => {
    const eyePivot = new THREE.Group();
    eyePivot.position.set(side * eyeX, eyeY, eyeZ);
    eyePivot.rotation.y = side * yawAngle;
    eyePivot.scale.setScalar(eyeScale);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.16, 22, 18), scleraMat);
    sclera.scale.set(1.0, 1.12, 0.85);
    eyePivot.add(sclera);

    const iris = new THREE.Mesh(new THREE.CircleGeometry(0.125, 26), irisMat);
    iris.position.set(-side * 0.012, 0, 0.132);
    eyePivot.add(iris);

    const cornea = new THREE.Mesh(new THREE.SphereGeometry(0.163, 22, 18), corneaMat);
    cornea.scale.set(1.0, 1.12, 0.88);
    eyePivot.add(cornea);

    const sp1 = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), spMat);
    sp1.position.set(-side * 0.044, 0.056, 0.142);
    eyePivot.add(sp1);
    const sp2 = new THREE.Mesh(new THREE.SphereGeometry(0.017, 8, 6), spMat);
    sp2.position.set(side * 0.034, -0.042, 0.142);
    eyePivot.add(sp2);

    const lashCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.14 * side, 0.07 + browTilt * 0.03, 0.1),
      new THREE.Vector3(0, 0.165 - browTilt * 0.02, 0.12),
      new THREE.Vector3(0.16 * side, 0.12 + browTilt * 0.04, 0.07),
    ]);
    eyePivot.add(new THREE.Mesh(new THREE.TubeGeometry(lashCurve, 14, 0.018, 8, false), lashMat));

    if (browTilt > 0) {
      const brow = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), headMat);
      brow.scale.set(1.15, 0.36, 0.72);
      brow.position.set(0, 0.17, 0.01);
      brow.rotation.z = side * -browTilt * 0.32;
      eyePivot.add(brow);
    }

    headBone.add(eyePivot);

    // Cheek blush
    if (blushOpacity > 0) {
      const blush = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 12), blushMat);
      blush.scale.set(1.18, 0.72, 0.34);
      blush.position.set(side * (eyeX + 0.09), eyeY - 0.17, eyeZ - 0.08);
      blush.rotation.y = side * 0.65;
      headBone.add(blush);
    }

    // Optional cute cheek freckles (D03 Ruby, D04 Hongdou, D08 Xiaoye)
    if (frecklesColor) {
      const fMat = new THREE.MeshStandardMaterial({ color: frecklesColor, roughness: 0.75 });
      [
        [0.02, 0.02],
        [-0.04, -0.01],
        [0.05, -0.025],
      ].forEach(([fx, fy]) => {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), fMat);
        dot.scale.set(1, 1, 0.4);
        dot.position.set(side * (eyeX + 0.09 + fx), eyeY - 0.16 + fy, eyeZ - 0.02);
        headBone.add(dot);
      });
    }
  });
}

// ---------------------------------------------------------------------------
// 2. D03 「撒嬌小暴龍・露比」 (Bipedal Stylized 3D T-Rex matching D03_front.png)
// ---------------------------------------------------------------------------
export function buildStylizedTRex3D(palette = {}) {
  const pal = { ...DINO_3D_DESIGNS.D03.palette, ...palette };
  const { map: skinMap, bumpMap: skinBump } = makeScaleTextures(pal.main, pal.spot, true);
  const { map: headCleanMap } = makeScaleTextures(pal.head, pal.spot, false);
  const bellyMap = makeBellyTexture(pal.belly, "#e5be96");
  const irisMap = makeIrisTexture(pal.irisOuter, pal.irisInner);

  const materials = {
    skin: new THREE.MeshStandardMaterial({ map: skinMap, bumpMap: skinBump, bumpScale: 0.015, roughness: 0.72 }),
    headSkin: new THREE.MeshStandardMaterial({ map: headCleanMap, bumpMap: skinBump, bumpScale: 0.012, roughness: 0.7 }),
    belly: new THREE.MeshStandardMaterial({ map: bellyMap, roughness: 0.76 }),
    crest: new THREE.MeshStandardMaterial({ color: pal.crest, roughness: 0.55 }),
    claw: new THREE.MeshStandardMaterial({ color: 0xf7efe0, roughness: 0.45 }),
    blush: new THREE.MeshStandardMaterial({ color: 0xe86a62, roughness: 0.88, transparent: true, opacity: 0.54 }),
    strawberry: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.42 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 }),
  };

  const root = new THREE.Group();
  root.name = "TRex_D03_Ruby";

  const bodyBone = new THREE.Group();
  bodyBone.name = "bodyBone";
  bodyBone.position.set(0, 0.96, 0);
  root.add(bodyBone);

  // Upright Chubby Pear Torso
  const torsoGeo = new THREE.SphereGeometry(0.62, 34, 26);
  torsoGeo.scale(0.95, 1.18, 0.92);
  const torso = new THREE.Mesh(torsoGeo, materials.skin);
  torso.castShadow = true;
  bodyBone.add(torso);

  const bellyGeo = new THREE.SphereGeometry(0.52, 26, 20);
  bellyGeo.scale(0.84, 1.06, 0.65);
  const belly = new THREE.Mesh(bellyGeo, materials.belly);
  belly.position.set(0, -0.05, 0.28);
  bodyBone.add(belly);

  // Tiny Cute Arms reaching forward (armL, armR)
  function buildTinyArm(name, side) {
    const armBone = new THREE.Group();
    armBone.name = name;
    armBone.position.set(side * 0.44, 0.25, 0.36);

    const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.38, 16), materials.skin);
    seg.rotation.x = Math.PI / 2.6;
    seg.position.set(0, -0.06, 0.16);
    seg.castShadow = true;
    armBone.add(seg);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 12), materials.skin);
    hand.position.set(0, -0.1, 0.32);
    armBone.add(hand);

    [-0.06, 0, 0.06].forEach((cx) => {
      const cl = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 8), materials.claw);
      cl.rotation.x = Math.PI / 2;
      cl.position.set(cx, -0.1, 0.43);
      armBone.add(cl);
    });
    bodyBone.add(armBone);
    return armBone;
  }
  buildTinyArm("armL", 1);
  buildTinyArm("armR", -1);

  // Neck + Big Cute T-Rex Head with Open Happy Smile & Strawberry Clip
  const neckBone = new THREE.Group();
  neckBone.name = "neckBone";
  neckBone.position.set(0, 0.62, 0.08);
  bodyBone.add(neckBone);

  const headBone = new THREE.Group();
  headBone.name = "headBone";
  headBone.position.set(0, 0.44, 0.08);
  neckBone.add(headBone);

  const craniumGeo = new THREE.SphereGeometry(0.62, 36, 28);
  const cPos = craniumGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    let x = cPos.getX(i);
    let y = cPos.getY(i);
    let z = cPos.getZ(i);
    x *= 1.06;
    y *= 0.96;
    if (y < 0.06 && z > -0.1) x *= 1.1; // chubby cheeks
    if (z > 0.22 && y < 0.14) {
      z += (z - 0.22) * 0.62;
    }
    cPos.setXYZ(i, x, y, z);
  }
  craniumGeo.computeVertexNormals();
  const cranium = new THREE.Mesh(craniumGeo, materials.headSkin);
  cranium.castShadow = true;
  headBone.add(cranium);

  // Open Cheerful Mouth Interior + Pink Tongue + Tiny Rounded Ivory Teeth!
  const mouthCavity = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 18, 14),
    new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.7 })
  );
  mouthCavity.scale.set(1.15, 0.52, 0.65);
  mouthCavity.position.set(0, -0.15, 0.66);
  headBone.add(mouthCavity);

  const tongue = new THREE.Mesh(
    new THREE.SphereGeometry(0.17, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.6 })
  );
  tongue.scale.set(1.05, 0.42, 0.75);
  tongue.position.set(0, -0.2, 0.69);
  headBone.add(tongue);

  // Upper cute baby dino teeth
  [-0.19, -0.095, 0, 0.095, 0.19].forEach((tx, idx) => {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.075, 8), materials.claw);
    tooth.rotation.x = Math.PI;
    tooth.position.set(tx, -0.07, 0.82 - Math.abs(idx - 2) * 0.045);
    headBone.add(tooth);
  });

  // Nostrils
  const nosMat = new THREE.MeshStandardMaterial({ color: 0xb45345, roughness: 0.7 });
  [-0.08, 0.08].forEach((nx) => {
    const nos = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), nosMat);
    nos.position.set(nx, 0.06, 0.82);
    headBone.add(nos);
  });

  // 3 Heart-Shaped Cream Dorsal Crests on Top of Head (exact D03 signature!)
  [
    [0, 0.59, 0.06, 1.0],
    [0, 0.56, -0.18, 0.88],
    [0, 0.48, -0.38, 0.72],
  ].forEach(([cx, cy, cz, sc]) => {
    const lobeL = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), materials.crest);
    lobeL.position.set(cx - 0.045 * sc, cy, cz);
    lobeL.scale.set(sc, sc * 1.15, sc);
    const lobeR = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), materials.crest);
    lobeR.position.set(cx + 0.045 * sc, cy, cz);
    lobeR.scale.set(sc, sc * 1.15, sc);
    headBone.add(lobeL, lobeR);
  });

  // Cute Red Strawberry Hairpin on Left Temple!
  const clipGroup = new THREE.Group();
  clipGroup.position.set(-0.46, 0.36, 0.28);
  clipGroup.rotation.set(0.2, -0.4, 0.45);
  const berry = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), materials.strawberry);
  berry.scale.set(0.85, 1.15, 0.65);
  clipGroup.add(berry);
  for (let l = 0; l < 3; l++) {
    const lf = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 6), materials.leaf);
    lf.position.set((l - 1) * 0.045, 0.11, 0);
    lf.rotation.z = (l - 1) * -0.5;
    clipGroup.add(lf);
  }
  headBone.add(clipGroup);

  buildGlossyEyePair(headBone, {
    irisMap,
    headMat: materials.headSkin,
    blushMat: materials.blush,
    eyeX: 0.3,
    eyeY: 0.16,
    eyeZ: 0.56,
    yawAngle: 0.26,
    browTilt: 0,
    eyeScale: 1.16,
    frecklesColor: pal.spot,
  });

  // Curved Tail (tailBone1 -> tailBone2)
  const tailBone1 = new THREE.Group();
  tailBone1.name = "tailBone1";
  tailBone1.position.set(0, -0.28, -0.42);
  bodyBone.add(tailBone1);

  const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.34, 0.56, 18), materials.skin);
  t1.rotation.x = Math.PI / 2.2;
  t1.position.set(0, -0.02, -0.24);
  t1.castShadow = true;
  tailBone1.add(t1);

  const tailBone2 = new THREE.Group();
  tailBone2.name = "tailBone2";
  tailBone2.position.set(0, 0.02, -0.48);
  tailBone1.add(tailBone2);

  const t2 = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.58, 18), materials.skin);
  t2.rotation.x = -Math.PI / 2.4;
  t2.position.set(0, 0.14, -0.22);
  t2.castShadow = true;
  tailBone2.add(t2);

  // Bipedal Hind Legs (legBL, legBR)
  function buildHindLeg(name, lx) {
    const leg = new THREE.Group();
    leg.name = name;
    leg.position.set(lx, 0.58, -0.02);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.48, 18), materials.skin);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    leg.add(thigh);

    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 14), materials.skin);
    foot.scale.set(1.0, 0.62, 1.24);
    foot.position.set(0, -0.46, 0.06);
    foot.castShadow = true;
    leg.add(foot);

    [-0.1, 0, 0.1].forEach((cx, idx) => {
      const cl = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.13, 8), materials.claw);
      cl.rotation.x = Math.PI / 2.2;
      cl.position.set(cx, -0.5, 0.26 - Math.abs(idx - 1) * 0.02);
      leg.add(cl);
    });
    root.add(leg);
    return leg;
  }
  buildHindLeg("legBL", 0.34);
  buildHindLeg("legBR", -0.34);

  const animations = [
    new THREE.AnimationClip("Armature|TRex_Idle", 2.2, [
      new THREE.VectorKeyframeTrack("bodyBone.position", [0, 1.1, 2.2], [0, 0.96, 0, 0, 1.01, 0, 0, 0.96, 0]),
      new THREE.QuaternionKeyframeTrack("headBone.quaternion", [0, 1.1, 2.2], [...qFromEuler(0, 0.06, 0.04), ...qFromEuler(-0.04, -0.06, -0.04), ...qFromEuler(0, 0.06, 0.04)]),
      new THREE.QuaternionKeyframeTrack("armL.quaternion", [0, 1.1, 2.2], [...qFromEuler(0, 0, 0), ...qFromEuler(-0.22, 0, 0.1), ...qFromEuler(0, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("armR.quaternion", [0, 1.1, 2.2], [...qFromEuler(0, 0, 0), ...qFromEuler(-0.22, 0, -0.1), ...qFromEuler(0, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("tailBone1.quaternion", [0, 1.1, 2.2], [...qFromEuler(0, 0.14, 0), ...qFromEuler(0, -0.14, 0), ...qFromEuler(0, 0.14, 0)]),
    ]),
    new THREE.AnimationClip("Armature|TRex_Walk", 0.8, [
      new THREE.VectorKeyframeTrack("bodyBone.position", [0, 0.2, 0.4, 0.6, 0.8], [0, 0.94, 0, 0, 1.01, 0, 0, 0.94, 0, 0, 1.01, 0, 0, 0.94, 0]),
      new THREE.QuaternionKeyframeTrack("legBL.quaternion", [0, 0.4, 0.8], [...qFromEuler(0.45, 0, 0), ...qFromEuler(-0.45, 0, 0), ...qFromEuler(0.45, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("legBR.quaternion", [0, 0.4, 0.8], [...qFromEuler(-0.45, 0, 0), ...qFromEuler(0.45, 0, 0), ...qFromEuler(-0.45, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("tailBone1.quaternion", [0, 0.4, 0.8], [...qFromEuler(0, -0.18, 0), ...qFromEuler(0, 0.18, 0), ...qFromEuler(0, -0.18, 0)]),
    ]),
    new THREE.AnimationClip("Armature|TRex_Run", 0.5, [
      new THREE.VectorKeyframeTrack("bodyBone.position", [0, 0.125, 0.25, 0.375, 0.5], [0, 0.92, 0, 0, 1.08, 0, 0, 0.94, 0, 0, 1.06, 0, 0, 0.92, 0]),
      new THREE.QuaternionKeyframeTrack("bodyBone.quaternion", [0, 0.25, 0.5], [...qFromEuler(0.14, 0, 0), ...qFromEuler(0.05, 0, 0), ...qFromEuler(0.14, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("legBL.quaternion", [0, 0.25, 0.5], [...qFromEuler(0.72, 0, 0), ...qFromEuler(-0.72, 0, 0), ...qFromEuler(0.72, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("legBR.quaternion", [0, 0.25, 0.5], [...qFromEuler(-0.72, 0, 0), ...qFromEuler(0.72, 0, 0), ...qFromEuler(-0.72, 0, 0)]),
    ]),
    new THREE.AnimationClip("Armature|TRex_Jump", 0.8, [
      new THREE.VectorKeyframeTrack("bodyBone.position", [0, 0.15, 0.42, 0.8], [0, 0.96, 0, 0, 0.82, 0, 0, 1.32, 0, 0, 0.96, 0]),
      new THREE.QuaternionKeyframeTrack("armL.quaternion", [0, 0.42, 0.8], [...qFromEuler(0, 0, 0), ...qFromEuler(-0.75, 0, 0.3), ...qFromEuler(0, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("armR.quaternion", [0, 0.42, 0.8], [...qFromEuler(0, 0, 0), ...qFromEuler(-0.75, 0, -0.3), ...qFromEuler(0, 0, 0)]),
    ]),
    new THREE.AnimationClip("Armature|TRex_Sleep", 2.0, [
      new THREE.VectorKeyframeTrack("bodyBone.position", [0, 1.0, 2.0], [0, 0.72, 0, 0, 0.76, 0, 0, 0.72, 0]),
      new THREE.QuaternionKeyframeTrack("headBone.quaternion", [0, 1.0, 2.0], [...qFromEuler(0.32, 0.1, 0), ...qFromEuler(0.38, 0.14, 0), ...qFromEuler(0.32, 0.1, 0)]),
    ]),
  ];

  return { scene: root, animations, materials };
}

// ---------------------------------------------------------------------------
// 3. D04 「傲嬌三角龍・紅豆」 (Bipedal Stylized 3D Triceratops matching D04_front/side.png)
// ---------------------------------------------------------------------------
export function buildStylizedTriceratops3D(palette = {}) {
  const pal = { ...DINO_3D_DESIGNS.D04.palette, ...palette };
  const { map: skinMap, bumpMap: skinBump } = makeScaleTextures(pal.main, pal.spot, true);
  const { map: headCleanMap } = makeScaleTextures(pal.head, pal.spot, false);
  const bellyMap = makeBellyTexture(pal.belly, "#e0bc96");
  const frillMap = makeFrillTexture(pal.head, pal.frillEdge, pal.spot);
  const irisMap = makeIrisTexture(pal.irisOuter, pal.irisInner);

  const materials = {
    skin: new THREE.MeshStandardMaterial({ map: skinMap, bumpMap: skinBump, bumpScale: 0.015, roughness: 0.72 }),
    headSkin: new THREE.MeshStandardMaterial({ map: headCleanMap, bumpMap: skinBump, bumpScale: 0.012, roughness: 0.7 }),
    belly: new THREE.MeshStandardMaterial({ map: bellyMap, roughness: 0.76 }),
    frill: new THREE.MeshStandardMaterial({ map: frillMap, bumpMap: skinBump, bumpScale: 0.018, roughness: 0.68 }),
    horn: new THREE.MeshStandardMaterial({ color: 0xf7eed4, roughness: 0.42 }),
    blush: new THREE.MeshStandardMaterial({ color: 0xe66464, roughness: 0.88, transparent: true, opacity: 0.56 }),
    ribbon: new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.5 }),
    bell: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.28, metalness: 0.45 }),
  };

  const root = new THREE.Group();
  root.name = "Triceratops_D04_Hongdou";

  const bodyBone = new THREE.Group();
  bodyBone.name = "bodyBone";
  bodyBone.position.set(0, 0.92, 0);
  root.add(bodyBone);

  const torsoGeo = new THREE.SphereGeometry(0.62, 34, 26);
  torsoGeo.scale(0.96, 1.15, 0.92);
  const torso = new THREE.Mesh(torsoGeo, materials.skin);
  torso.castShadow = true;
  bodyBone.add(torso);

  const bellyGeo = new THREE.SphereGeometry(0.52, 26, 20);
  bellyGeo.scale(0.84, 1.04, 0.66);
  const belly = new THREE.Mesh(bellyGeo, materials.belly);
  belly.position.set(0, -0.05, 0.28);
  bodyBone.add(belly);

  // Red Collar Ribbon + Golden Bell Necklace!
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.04, 10, 28), materials.ribbon);
  collar.rotation.x = Math.PI / 2.2;
  collar.position.set(0, 0.52, 0.08);
  bodyBone.add(collar);

  const bow = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.07, 0.07), materials.ribbon);
  bow.position.set(0, 0.48, 0.42);
  bodyBone.add(bow);

  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), materials.bell);
  bell.position.set(0, 0.4, 0.45);
  bodyBone.add(bell);

  // Crossed Tsundere Arms (armL, armR folded gently in Idle, swing on Walk/Jump!)
  function buildArm(name, side) {
    const armBone = new THREE.Group();
    armBone.name = name;
    armBone.position.set(side * 0.45, 0.24, 0.26);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.34, 14), materials.skin);
    upper.rotation.z = side * 0.72;
    upper.rotation.x = 0.55;
    upper.position.set(-side * 0.14, -0.06, 0.18);
    upper.castShadow = true;
    armBone.add(upper);

    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), materials.skin);
    paw.position.set(-side * 0.28, -0.1, 0.34);
    armBone.add(paw);

    bodyBone.add(armBone);
    return armBone;
  }
  buildArm("armL", 1);
  buildArm("armR", -1);

  // Head + Iconic Scalloped Frill + 3 Ivory Horns
  const neckBone = new THREE.Group();
  neckBone.name = "neckBone";
  neckBone.position.set(0, 0.58, 0.06);
  bodyBone.add(neckBone);

  const headBone = new THREE.Group();
  headBone.name = "headBone";
  headBone.position.set(0, 0.44, 0.1);
  neckBone.add(headBone);

  // Chubby Head Cranium
  const craniumGeo = new THREE.SphereGeometry(0.58, 34, 26);
  const cPos = craniumGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    let x = cPos.getX(i);
    let y = cPos.getY(i);
    let z = cPos.getZ(i);
    x *= 1.04;
    y *= 0.94;
    if (z > 0.2 && y < 0.12) z += (z - 0.2) * 0.52;
    cPos.setXYZ(i, x, y, z);
  }
  craniumGeo.computeVertexNormals();
  const cranium = new THREE.Mesh(craniumGeo, materials.headSkin);
  cranium.castShadow = true;
  headBone.add(cranium);

  // Scalloped Ruffled Triceratops Frill Shield!
  const frillShape = new THREE.Shape();
  const lobes = 7;
  frillShape.moveTo(-0.55, -0.15);
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const ang = Math.PI * 1.12 - t * Math.PI * 1.24;
    const wave = 0.065 * Math.sin(t * Math.PI * lobes);
    const r = 0.86 + wave;
    frillShape.lineTo(Math.cos(ang) * r, 0.25 + Math.sin(ang) * r);
  }
  frillShape.closePath();
  const frillGeo = new THREE.ExtrudeGeometry(frillShape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.045, bevelThickness: 0.045 });
  frillGeo.translate(0, 0, -0.07);
  const frill = new THREE.Mesh(frillGeo, materials.frill);
  frill.position.set(0, 0.06, -0.22);
  frill.rotation.x = -0.26;
  frill.castShadow = true;
  headBone.add(frill);

  // 3 Frill Rim Spikes (Top + Left + Right)
  [
    [0, 1.15, -0.5, 0, 0],
    [-0.78, 0.62, -0.34, 0, 0.9],
    [0.78, 0.62, -0.34, 0, -0.9],
  ].forEach(([sx, sy, sz, rx, rz]) => {
    const stud = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 12), materials.horn);
    stud.position.set(sx, sy, sz);
    stud.rotation.set(rx, 0, rz);
    headBone.add(stud);
  });

  // 2 Curved Brow Horns + 1 Cute Nose Horn
  [-1, 1].forEach((side) => {
    const hCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.24, 0.34, 0.32),
      new THREE.Vector3(side * 0.3, 0.56, 0.46),
      new THREE.Vector3(side * 0.34, 0.78, 0.44),
    ]);
    const browHorn = new THREE.Mesh(new THREE.TubeGeometry(hCurve, 12, 0.09, 12, false), materials.horn);
    browHorn.castShadow = true;
    headBone.add(browHorn);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.22, 12), materials.horn);
    tip.position.set(side * 0.34, 0.84, 0.43);
    tip.rotation.z = -side * 0.12;
    headBone.add(tip);
  });

  const noseHorn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 14), materials.horn);
  noseHorn.position.set(0, 0.09, 0.74);
  noseHorn.rotation.x = 0.55;
  headBone.add(noseHorn);

  // Cute Tsundere Smirk Mouth
  const smirkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.2, -0.11, 0.64),
    new THREE.Vector3(0, -0.15, 0.73),
    new THREE.Vector3(0.22, -0.09, 0.62),
  ]);
  headBone.add(new THREE.Mesh(new THREE.TubeGeometry(smirkCurve, 14, 0.016, 8, false), new THREE.MeshStandardMaterial({ color: 0x8f3330 })));

  buildGlossyEyePair(headBone, {
    irisMap,
    headMat: materials.headSkin,
    blushMat: materials.blush,
    eyeX: 0.29,
    eyeY: 0.14,
    eyeZ: 0.53,
    yawAngle: 0.28,
    browTilt: 0.68, // signature furrowed tsundere brow!
    eyeScale: 1.12,
    frecklesColor: pal.spot,
  });

  // Tail
  const tailBone1 = new THREE.Group();
  tailBone1.name = "tailBone1";
  tailBone1.position.set(0, -0.28, -0.4);
  bodyBone.add(tailBone1);
  const t1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 0.52, 16), materials.skin);
  t1.rotation.x = Math.PI / 2.2;
  t1.position.set(0, -0.02, -0.22);
  tailBone1.add(t1);
  const tailBone2 = new THREE.Group();
  tailBone2.name = "tailBone2";
  tailBone2.position.set(0, 0.02, -0.44);
  tailBone1.add(tailBone2);
  const t2 = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.54, 16), materials.skin);
  t2.rotation.x = -Math.PI / 2.3;
  t2.position.set(0, 0.13, -0.2);
  tailBone2.add(t2);

  // Bipedal Legs
  function buildLeg(name, lx) {
    const leg = new THREE.Group();
    leg.name = name;
    leg.position.set(lx, 0.56, -0.02);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.46, 16), materials.skin);
    thigh.position.y = -0.22;
    thigh.castShadow = true;
    leg.add(thigh);
    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), materials.skin);
    foot.scale.set(1.0, 0.62, 1.24);
    foot.position.set(0, -0.45, 0.06);
    foot.castShadow = true;
    leg.add(foot);
    [-0.1, 0, 0.1].forEach((cx, idx) => {
      const cl = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.13, 8), materials.horn);
      cl.rotation.x = Math.PI / 2.2;
      cl.position.set(cx, -0.48, 0.25 - Math.abs(idx - 1) * 0.02);
      leg.add(cl);
    });
    root.add(leg);
    return leg;
  }
  buildLeg("legBL", 0.34);
  buildLeg("legBR", -0.34);

  const animations = [
    new THREE.AnimationClip("Armature|Triceratops_Idle", 2.4, [
      new THREE.VectorKeyframeTrack("bodyBone.position", [0, 1.2, 2.4], [0, 0.92, 0, 0, 0.96, 0, 0, 0.92, 0]),
      new THREE.QuaternionKeyframeTrack("headBone.quaternion", [0, 0.8, 1.6, 2.4], [...qFromEuler(0, 0.14, 0), ...qFromEuler(-0.04, 0.22, 0.04), ...qFromEuler(0, -0.1, 0), ...qFromEuler(0, 0.14, 0)]),
      new THREE.QuaternionKeyframeTrack("tailBone1.quaternion", [0, 1.2, 2.4], [...qFromEuler(0, 0.12, 0), ...qFromEuler(0, -0.12, 0), ...qFromEuler(0, 0.12, 0)]),
    ]),
    new THREE.AnimationClip("Armature|Triceratops_Walk", 0.84, [
      new THREE.VectorKeyframeTrack("bodyBone.position", [0, 0.21, 0.42, 0.63, 0.84], [0, 0.91, 0, 0, 0.97, 0, 0, 0.91, 0, 0, 0.97, 0, 0, 0.91, 0]),
      new THREE.QuaternionKeyframeTrack("legBL.quaternion", [0, 0.42, 0.84], [...qFromEuler(0.42, 0, 0), ...qFromEuler(-0.42, 0, 0), ...qFromEuler(0.42, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("legBR.quaternion", [0, 0.42, 0.84], [...qFromEuler(-0.42, 0, 0), ...qFromEuler(0.42, 0, 0), ...qFromEuler(-0.42, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("armL.quaternion", [0, 0.42, 0.84], [...qFromEuler(0.15, 0, -0.15), ...qFromEuler(-0.15, 0, 0.1), ...qFromEuler(0.15, 0, -0.15)]),
    ]),
    new THREE.AnimationClip("Armature|Triceratops_Run", 0.54, [
      new THREE.VectorKeyframeTrack("bodyBone.position", [0, 0.135, 0.27, 0.405, 0.54], [0, 0.9, 0, 0, 1.04, 0, 0, 0.92, 0, 0, 1.03, 0, 0, 0.9, 0]),
      new THREE.QuaternionKeyframeTrack("legBL.quaternion", [0, 0.27, 0.54], [...qFromEuler(0.68, 0, 0), ...qFromEuler(-0.68, 0, 0), ...qFromEuler(0.68, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("legBR.quaternion", [0, 0.27, 0.54], [...qFromEuler(-0.68, 0, 0), ...qFromEuler(0.68, 0, 0), ...qFromEuler(-0.68, 0, 0)]),
    ]),
    new THREE.AnimationClip("Armature|Triceratops_Jump", 0.82, [
      new THREE.VectorKeyframeTrack("bodyBone.position", [0, 0.16, 0.44, 0.82], [0, 0.92, 0, 0, 0.78, 0, 0, 1.28, 0, 0, 0.92, 0]),
      new THREE.QuaternionKeyframeTrack("armL.quaternion", [0, 0.44, 0.82], [...qFromEuler(0, 0, 0), ...qFromEuler(-0.4, 0, 0.35), ...qFromEuler(0, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("armR.quaternion", [0, 0.44, 0.82], [...qFromEuler(0, 0, 0), ...qFromEuler(-0.4, 0, -0.35), ...qFromEuler(0, 0, 0)]),
    ]),
    new THREE.AnimationClip("Armature|Triceratops_Sleep", 2.0, [
      new THREE.VectorKeyframeTrack("bodyBone.position", [0, 1.0, 2.0], [0, 0.68, 0, 0, 0.72, 0, 0, 0.68, 0]),
      new THREE.QuaternionKeyframeTrack("headBone.quaternion", [0, 1.0, 2.0], [...qFromEuler(0.3, 0.1, 0), ...qFromEuler(0.36, 0.14, 0), ...qFromEuler(0.3, 0.1, 0)]),
    ]),
  ];

  return { scene: root, animations, materials };
}

// ---------------------------------------------------------------------------
// 4. D08 「暖陽劍龍・小葉」 (Quadruped Stylized 3D Stegosaurus matching D08_front.png)
// ---------------------------------------------------------------------------
function createLeafPlateGeometry(width = 0.36, height = 0.56, thickness = 0.085) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(width * 0.62, height * 0.14, width * 0.56, height * 0.62, 0, height);
  shape.bezierCurveTo(-width * 0.56, height * 0.62, -width * 0.62, height * 0.14, 0, 0);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: thickness * 0.45,
    bevelThickness: thickness * 0.45,
    curveSegments: 18,
  });
  geom.translate(0, 0, -thickness * 0.5);
  geom.computeVertexNormals();
  return geom;
}

export function buildStylizedStegosaurus3D(palette = {}) {
  const pal = { ...DINO_3D_DESIGNS.D08.palette, ...palette };
  const { map: skinMap, bumpMap: skinBump } = makeScaleTextures(pal.main, pal.spot, true);
  // Clean face skin (no stray random spots right on lips/chin!)
  const { map: headCleanMap } = makeScaleTextures(pal.head, pal.spot, false);
  const bellyMap = makeBellyTexture(pal.belly, "#c2d29b");
  const plateMap = makeLeafPlateTexture(pal.plateBase, pal.plateTip);
  const irisMap = makeIrisTexture(pal.irisOuter, pal.irisInner);

  const materials = {
    skin: new THREE.MeshStandardMaterial({ map: skinMap, bumpMap: skinBump, bumpScale: 0.016, roughness: 0.72, metalness: 0.03 }),
    headSkin: new THREE.MeshStandardMaterial({ map: headCleanMap, bumpMap: skinBump, bumpScale: 0.011, roughness: 0.7, metalness: 0.02 }),
    belly: new THREE.MeshStandardMaterial({ map: bellyMap, roughness: 0.78, metalness: 0.02 }),
    plate: new THREE.MeshStandardMaterial({ map: plateMap, bumpMap: skinBump, bumpScale: 0.01, roughness: 0.62, metalness: 0.04 }),
    claw: new THREE.MeshStandardMaterial({ color: 0xf4ecd6, roughness: 0.48, metalness: 0.05 }),
    blush: new THREE.MeshStandardMaterial({ color: 0xe88a7a, roughness: 0.88, transparent: true, opacity: 0.52 }),
    flowerPetal: new THREE.MeshStandardMaterial({ color: 0xf9d65c, roughness: 0.58 }),
    flowerCenter: new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 }),
    vine: new THREE.MeshStandardMaterial({ color: 0x5c7f3e, roughness: 0.8 }),
  };

  const root = new THREE.Group();
  root.name = "Stegosaurus_D08_Hero";

  const bodyBone = new THREE.Group();
  bodyBone.name = "bodyBone";
  bodyBone.position.set(0, 0.92, -0.05);
  root.add(bodyBone);

  const torsoGeo = new THREE.SphereGeometry(0.84, 36, 28);
  const tPos = torsoGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    let x = tPos.getX(i);
    let y = tPos.getY(i);
    let z = tPos.getZ(i);
    z *= 1.18;
    y *= 0.88;
    if (y > 0) y += Math.cos(z * 1.1) * 0.12;
    if (y < 0) x *= 1.06;
    tPos.setXYZ(i, x, y, z);
  }
  torsoGeo.computeVertexNormals();
  const torso = new THREE.Mesh(torsoGeo, materials.skin);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyBone.add(torso);

  const bellyGeo = new THREE.SphereGeometry(0.7, 28, 22);
  bellyGeo.scale(0.95, 0.72, 1.15);
  const belly = new THREE.Mesh(bellyGeo, materials.belly);
  belly.position.set(0, -0.22, 0.08);
  belly.castShadow = true;
  bodyBone.add(belly);

  const plateGroup = new THREE.Group();
  plateGroup.name = "plateGroup";
  bodyBone.add(plateGroup);
  [
    [-0.14, 0.62, 0.44, 0.34, 0.56, 0.22, 0.16],
    [0.15, 0.66, 0.26, 0.4, 0.66, 0.14, -0.15],
    [-0.16, 0.68, 0.02, 0.44, 0.72, 0.02, 0.15],
    [0.15, 0.62, -0.26, 0.4, 0.64, -0.14, -0.16],
    [-0.13, 0.52, -0.52, 0.34, 0.52, -0.28, 0.14],
    [0.1, 0.38, -0.74, 0.26, 0.38, -0.42, -0.12],
  ].forEach(([px, py, pz, pw, ph, rx, rz]) => {
    const pMesh = new THREE.Mesh(createLeafPlateGeometry(pw, ph, 0.08), materials.plate);
    pMesh.position.set(px, py, pz);
    pMesh.rotation.set(rx, Math.PI / 2, rz);
    pMesh.castShadow = true;
    plateGroup.add(pMesh);
  });

  const neckBone = new THREE.Group();
  neckBone.name = "neckBone";
  neckBone.position.set(0, 0.18, 0.78);
  bodyBone.add(neckBone);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.52, 0.56, 24), materials.skin);
  neckMesh.rotation.x = Math.PI / 3.1;
  neckMesh.position.set(0, 0.08, 0.16);
  neckMesh.castShadow = true;
  neckBone.add(neckMesh);

  // Yellow Daisy Flower Lei Necklace
  const garlandGroup = new THREE.Group();
  garlandGroup.position.set(0, 0.04, 0.28);
  garlandGroup.rotation.x = 0.54;
  const vineRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.036, 10, 32), materials.vine);
  vineRing.rotation.x = Math.PI / 2;
  garlandGroup.add(vineRing);

  for (let i = 0; i < 11; i++) {
    const ang = (i / 11) * Math.PI * 2;
    const fGroup = new THREE.Group();
    const r = 0.46;
    fGroup.position.set(Math.sin(ang) * r, 0.01, Math.cos(ang) * r);
    fGroup.lookAt(Math.sin(ang) * (r + 1), 0.15, Math.cos(ang) * (r + 1));
    fGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), materials.flowerCenter));
    for (let p = 0; p < 5; p++) {
      const pang = (p / 5) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), materials.flowerPetal);
      petal.scale.set(0.85, 1.35, 0.45);
      petal.position.set(Math.cos(pang) * 0.055, Math.sin(pang) * 0.055, -0.005);
      petal.rotation.z = pang - Math.PI / 2;
      fGroup.add(petal);
    }
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), materials.vine);
    leaf.scale.set(1.4, 0.6, 0.3);
    leaf.position.set(0.07, -0.03, -0.01);
    fGroup.add(leaf);
    garlandGroup.add(fGroup);
  }
  neckBone.add(garlandGroup);

  const headBone = new THREE.Group();
  headBone.name = "headBone";
  headBone.position.set(0, 0.24, 0.34);
  neckBone.add(headBone);

  const craniumGeo = new THREE.SphereGeometry(0.56, 36, 28);
  const cPos = craniumGeo.attributes.position;
  for (let i = 0; i < cPos.count; i++) {
    let x = cPos.getX(i);
    let y = cPos.getY(i);
    let z = cPos.getZ(i);
    x *= 1.08;
    y *= 0.94;
    if (y < 0.05 && z > -0.1) x *= 1.12;
    if (z > 0.2 && y < 0.15) {
      z += Math.max(0, (z - 0.2) * 0.72);
      x *= 0.92;
    }
    cPos.setXYZ(i, x, y, z);
  }
  craniumGeo.computeVertexNormals();
  const cranium = new THREE.Mesh(craniumGeo, materials.headSkin);
  cranium.castShadow = true;
  headBone.add(cranium);

  const noseMat = new THREE.MeshStandardMaterial({ color: 0x456b3a, roughness: 0.7 });
  [-0.08, 0.08].forEach((nx) => {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), noseMat);
    nostril.scale.set(0.8, 0.6, 0.5);
    nostril.position.set(nx, 0.03, 0.68);
    headBone.add(nostril);
  });

  const smileCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.24, -0.09, 0.6),
    new THREE.Vector3(-0.1, -0.14, 0.74),
    new THREE.Vector3(0.0, -0.15, 0.76),
    new THREE.Vector3(0.1, -0.14, 0.74),
    new THREE.Vector3(0.24, -0.09, 0.6),
  ]);
  headBone.add(
    new THREE.Mesh(
      new THREE.TubeGeometry(smileCurve, 18, 0.016, 8, false),
      new THREE.MeshStandardMaterial({ color: 0x3b5930, roughness: 0.7 })
    )
  );

  // Forehead faint cute spots (keep away from lips!)
  const spotMat = new THREE.MeshStandardMaterial({ color: pal.spot, roughness: 0.78 });
  [
    [-0.12, 0.48, 0.14, 0.05],
    [0.14, 0.49, 0.08, 0.045],
    [0.02, 0.52, -0.06, 0.055],
  ].forEach(([sx, sy, sz, sr]) => {
    const sp = new THREE.Mesh(new THREE.SphereGeometry(sr, 8, 8), spotMat);
    sp.scale.set(1.2, 0.35, 1.0);
    sp.position.set(sx, sy, sz);
    headBone.add(sp);
  });

  buildGlossyEyePair(headBone, {
    irisMap,
    headMat: materials.headSkin,
    blushMat: materials.blush,
    eyeX: 0.29,
    eyeY: 0.16,
    eyeZ: 0.54,
    yawAngle: 0.26,
    browTilt: 0,
    eyeScale: 1.14,
    frecklesColor: pal.spot,
  });

  const tailBone1 = new THREE.Group();
  tailBone1.name = "tailBone1";
  tailBone1.position.set(0, -0.05, -0.82);
  bodyBone.add(tailBone1);
  const tailSeg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 0.68, 20), materials.skin);
  tailSeg1.rotation.x = Math.PI / 2;
  tailSeg1.position.set(0, 0.02, -0.26);
  tailSeg1.castShadow = true;
  tailBone1.add(tailSeg1);

  const tailBone2 = new THREE.Group();
  tailBone2.name = "tailBone2";
  tailBone2.position.set(0, 0.04, -0.56);
  tailBone1.add(tailBone2);
  const tailSeg2 = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 20), materials.skin);
  tailSeg2.rotation.x = -Math.PI / 2;
  tailSeg2.position.set(0, 0.04, -0.32);
  tailSeg2.rotation.x += 0.22;
  tailSeg2.castShadow = true;
  tailBone2.add(tailSeg2);

  [
    [-0.1, 0.18, -0.25, 0.3, 0.28],
    [0.1, 0.18, -0.25, 0.3, -0.28],
    [-0.08, 0.22, -0.44, 0.42, 0.24],
    [0.08, 0.22, -0.44, 0.42, -0.24],
  ].forEach(([sx, sy, sz, rx, rz]) => {
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.26, 12), materials.claw);
    sp.position.set(sx, sy, sz);
    sp.rotation.set(-rx, 0, rz);
    sp.castShadow = true;
    tailBone2.add(sp);
  });

  function createLeg(name, lx, ly, lz, isBack) {
    const legBone = new THREE.Group();
    legBone.name = name;
    legBone.position.set(lx, ly, lz);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(isBack ? 0.23 : 0.2, isBack ? 0.25 : 0.22, 0.62, 20), materials.skin);
    upper.position.y = -0.28;
    upper.castShadow = true;
    legBone.add(upper);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(isBack ? 0.26 : 0.23, 20, 14), materials.skin);
    paw.scale.set(1.0, 0.65, 1.18);
    paw.position.set(0, -0.56, 0.04);
    paw.castShadow = true;
    legBone.add(paw);
    [-0.1, 0, 0.1].forEach((cx, idx) => {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 10), materials.claw);
      claw.rotation.x = Math.PI / 2.2;
      claw.position.set(cx, -0.62, 0.24 - Math.abs(idx - 1) * 0.02);
      legBone.add(claw);
    });
    root.add(legBone);
    return legBone;
  }
  createLeg("legFL", 0.44, 0.72, 0.46, false);
  createLeg("legFR", -0.44, 0.72, 0.46, false);
  createLeg("legBL", 0.48, 0.74, -0.46, true);
  createLeg("legBR", -0.48, 0.74, -0.46, true);

  const animations = [
    new THREE.AnimationClip("Armature|Stego_Idle", 2.4, [
      new THREE.VectorKeyframeTrack("bodyBone.position", [0, 1.2, 2.4], [0, 0.92, -0.05, 0, 0.96, -0.05, 0, 0.92, -0.05]),
      new THREE.QuaternionKeyframeTrack("headBone.quaternion", [0, 0.8, 1.6, 2.4], [...qFromEuler(0, 0, 0), ...qFromEuler(0.05, 0.1, 0.04), ...qFromEuler(-0.04, -0.1, -0.04), ...qFromEuler(0, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("tailBone1.quaternion", [0, 0.6, 1.8, 2.4], [...qFromEuler(0, 0, 0), ...qFromEuler(0, 0.16, 0), ...qFromEuler(0, -0.16, 0), ...qFromEuler(0, 0, 0)]),
    ]),
    new THREE.AnimationClip("Armature|Stego_Walk", 0.9, [
      new THREE.VectorKeyframeTrack("bodyBone.position", [0, 0.225, 0.45, 0.675, 0.9], [0, 0.91, -0.05, 0, 0.96, -0.05, 0, 0.91, -0.05, 0, 0.96, -0.05, 0, 0.91, -0.05]),
      new THREE.QuaternionKeyframeTrack("legFL.quaternion", [0, 0.45, 0.9], [...qFromEuler(0.42, 0, 0), ...qFromEuler(-0.42, 0, 0), ...qFromEuler(0.42, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("legBR.quaternion", [0, 0.45, 0.9], [...qFromEuler(0.38, 0, 0), ...qFromEuler(-0.38, 0, 0), ...qFromEuler(0.38, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("legFR.quaternion", [0, 0.45, 0.9], [...qFromEuler(-0.42, 0, 0), ...qFromEuler(0.42, 0, 0), ...qFromEuler(-0.42, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("legBL.quaternion", [0, 0.45, 0.9], [...qFromEuler(-0.38, 0, 0), ...qFromEuler(0.38, 0, 0), ...qFromEuler(-0.38, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("tailBone1.quaternion", [0, 0.45, 0.9], [...qFromEuler(0, -0.22, 0), ...qFromEuler(0, 0.22, 0), ...qFromEuler(0, -0.22, 0)]),
    ]),
    new THREE.AnimationClip("Armature|Stego_Run", 0.56, [
      new THREE.VectorKeyframeTrack("bodyBone.position", [0, 0.14, 0.28, 0.42, 0.56], [0, 0.9, -0.05, 0, 1.04, -0.05, 0, 0.92, -0.05, 0, 1.02, -0.05, 0, 0.9, -0.05]),
      new THREE.QuaternionKeyframeTrack("legFL.quaternion", [0, 0.28, 0.56], [...qFromEuler(0.65, 0, 0), ...qFromEuler(-0.62, 0, 0), ...qFromEuler(0.65, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("legFR.quaternion", [0, 0.28, 0.56], [...qFromEuler(0.55, 0, 0), ...qFromEuler(-0.55, 0, 0), ...qFromEuler(0.55, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("legBL.quaternion", [0, 0.28, 0.56], [...qFromEuler(-0.62, 0, 0), ...qFromEuler(0.65, 0, 0), ...qFromEuler(-0.62, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("legBR.quaternion", [0, 0.28, 0.56], [...qFromEuler(-0.55, 0, 0), ...qFromEuler(0.58, 0, 0), ...qFromEuler(-0.55, 0, 0)]),
    ]),
    new THREE.AnimationClip("Armature|Stego_Jump", 0.85, [
      new THREE.VectorKeyframeTrack("bodyBone.position", [0, 0.16, 0.44, 0.85], [0, 0.92, -0.05, 0, 0.78, -0.05, 0, 1.28, -0.05, 0, 0.92, -0.05]),
      new THREE.QuaternionKeyframeTrack("legFL.quaternion", [0, 0.44, 0.85], [...qFromEuler(0, 0, 0), ...qFromEuler(-0.5, 0, 0), ...qFromEuler(0, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("legFR.quaternion", [0, 0.44, 0.85], [...qFromEuler(0, 0, 0), ...qFromEuler(-0.5, 0, 0), ...qFromEuler(0, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("legBL.quaternion", [0, 0.44, 0.85], [...qFromEuler(0, 0, 0), ...qFromEuler(0.45, 0, 0), ...qFromEuler(0, 0, 0)]),
      new THREE.QuaternionKeyframeTrack("legBR.quaternion", [0, 0.44, 0.85], [...qFromEuler(0, 0, 0), ...qFromEuler(0.45, 0, 0), ...qFromEuler(0, 0, 0)]),
    ]),
    new THREE.AnimationClip("Armature|Stego_Sleep", 2.0, [
      new THREE.VectorKeyframeTrack("bodyBone.position", [0, 1.0, 2.0], [0, 0.62, -0.05, 0, 0.66, -0.05, 0, 0.62, -0.05]),
      new THREE.QuaternionKeyframeTrack("headBone.quaternion", [0, 1.0, 2.0], [...qFromEuler(0.32, 0.14, 0), ...qFromEuler(0.38, 0.18, 0), ...qFromEuler(0.32, 0.14, 0)]),
    ]),
  ];

  return { scene: root, animations, materials };
}

export function buildStylizedDinoByKey(key, palette = {}) {
  const k = (key || "").toLowerCase();
  if (k === "d03" || k === "ruby_trex" || k === "trex" || k === "spinosaurus") {
    return buildStylizedTRex3D(palette);
  }
  if (k === "d04" || k === "hongdou_triceratops" || k === "triceratops") {
    return buildStylizedTriceratops3D(palette);
  }
  return buildStylizedStegosaurus3D(palette);
}
