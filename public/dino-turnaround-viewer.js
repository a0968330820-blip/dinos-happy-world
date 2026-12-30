import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { buildStylizedDinoByKey, DINO_3D_DESIGNS } from "/dino-3d-factory.js";

/**
 * Studio 3D Turnaround Viewer for Benchmark Dinosaur Design Sheets (D03, D04, D08)
 * Provides interactive 360-degree inspection, Front/Side/Back orthogonal turnaround snapshots,
 * AnimationMixer clip preview (idle/walk/run/jump/sleep), and standard binary .glb export.
 */
class DinoTurnaround3DViewer {
  constructor(containerEl, dinoKey = "D08") {
    this.container = containerEl;
    this.dinoKey = dinoKey;
    this.disposed = false;
    this.rafId = null;
    this.clock = new THREE.Clock();
    this.actions = {};
    this.currentAnim = "idle";

    this._initStage();
    this.setModel(dinoKey);
    this.start();
  }

  _initStage() {
    this.container.innerHTML = "";
    const w = Math.max(260, this.container.clientWidth || 360);
    const h = Math.max(220, this.container.clientHeight || 260);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf1f5f9);

    // Low-FOV orthographic-like telephoto framing so turnaround proportions & horns fit cleanly
    this.camera = new THREE.PerspectiveCamera(28, w / h, 0.2, 80);
    this.camera.position.set(0, 1.45, 9.0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.domElement.style.cssText = "display:block; width:100%; height:100%; border-radius:12px;";
    this.renderer.domElement.id = "dinoTurnaroundCanvas";
    this.container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.target.set(0, 1.15, 0);
    this.controls.minDistance = 4.2;
    this.controls.maxDistance = 14;

    // 3-Point Uniform Studio Lighting
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.35));
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.72));
    const key = new THREE.DirectionalLight(0xfffbeb, 2.0);
    key.position.set(4, 7, 6);
    key.castShadow = true;
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xe0f2fe, 1.05);
    rim.position.set(-5, 4, -5);
    this.scene.add(rim);

    // Studio Pedestal Floor
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(1.55, 1.65, 0.14, 36),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 })
    );
    floor.position.y = -0.07;
    floor.receiveShadow = true;
    this.scene.add(floor);
  }

  setModel(dinoKey) {
    this.dinoKey = dinoKey;
    if (this.modelRoot) this.scene.remove(this.modelRoot);
    const built = buildStylizedDinoByKey(dinoKey);
    this.modelRoot = built.scene;
    this.animations = built.animations || [];
    this.mixer = new THREE.AnimationMixer(this.modelRoot);

    this.actions = {};
    const pick = (kw) => this.animations.find((c) => c.name.toLowerCase().includes(kw));
    const map = {
      idle: pick("idle"),
      walk: pick("walk"),
      run: pick("run"),
      jump: pick("jump"),
      sleep: pick("sleep"),
    };
    for (const [k, clip] of Object.entries(map)) {
      if (clip) this.actions[k] = this.mixer.clipAction(clip);
    }
    this.currentAnim = "idle";
    this.actions.idle?.play();
    this.scene.add(this.modelRoot);
  }

  playAnimation(key = "idle") {
    const next = this.actions[key] || this.actions.idle;
    const prev = this.actions[this.currentAnim];
    if (!next || next === prev) return;
    next.reset().setEffectiveWeight(1).fadeIn(0.2).play();
    prev?.fadeOut(0.2);
    this.currentAnim = key;
  }

  setViewAngle(view = "front") {
    const dist = 9.0;
    if (view === "front") {
      this.camera.position.set(0, 1.45, dist);
    } else if (view === "side") {
      this.camera.position.set(dist, 1.45, 0);
    } else if (view === "back") {
      this.camera.position.set(0, 1.45, -dist);
    } else {
      this.camera.position.set(dist * 0.62, 1.85, dist * 0.78);
    }
    this.controls.target.set(0, 1.15, 0);
    this.controls.update();
  }

  /**
   * Render synchronous Front, Side, and Back orthogonal turnaround snapshots
   * for visual inspection side-by-side in a unified 3-view character sheet.
   */
  static renderTriViewSnapshots(dinoKey = "D08", cellW = 240, cellH = 260) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf8fafc);

    const camera = new THREE.PerspectiveCamera(26, cellW / cellH, 0.2, 60);
    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(1);
    renderer.setSize(cellW, cellH);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    scene.add(new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.4));
    scene.add(new THREE.AmbientLight(0xffffff, 0.75));
    const key = new THREE.DirectionalLight(0xfffbeb, 2.0);
    key.position.set(4, 7, 6);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xe0f2fe, 1.1);
    fill.position.set(-5, 4, -5);
    scene.add(fill);

    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(1.45, 1.55, 0.12, 32),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 })
    );
    floor.position.y = -0.06;
    scene.add(floor);

    const built = buildStylizedDinoByKey(dinoKey);
    const mixer = new THREE.AnimationMixer(built.scene);
    const idleClip = (built.animations || []).find((c) => c.name.toLowerCase().includes("idle"));
    if (idleClip) {
      mixer.clipAction(idleClip).play();
      mixer.update(0.05);
    }
    scene.add(built.scene);

    const dist = 9.4;
    const views = [
      { key: "front", label: "正面圖 (Front)", pos: [0, 1.45, dist] },
      { key: "side", label: "側面圖 (Side)", pos: [dist, 1.45, 0] },
      { key: "back", label: "背面圖 (Back)", pos: [0, 1.45, -dist] },
    ];
    const results = {};
    for (const v of views) {
      camera.position.set(v.pos[0], v.pos[1], v.pos[2]);
      camera.lookAt(0, 1.15, 0);
      renderer.render(scene, camera);
      results[v.key] = {
        label: v.label,
        dataUrl: renderer.domElement.toDataURL("image/png"),
      };
    }
    renderer.dispose();
    return results;
  }

  exportGLB(filename = "dino.glb") {
    if (!this.modelRoot) return;
    const exporter = new GLTFExporter();
    exporter.parse(
      this.modelRoot,
      (result) => {
        const blob = new Blob([result], { type: "model/gltf-binary" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      },
      (err) => console.error("GLB export failed:", err),
      { binary: true, animations: this.animations }
    );
  }

  start() {
    if (this.rafId || this.disposed) return;
    this.clock.getDelta();
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(0.05, this.clock.getDelta() || 0.016);
      this.mixer?.update(dt);
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  dispose() {
    this.disposed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
    this.renderer?.dispose();
  }
}

window.DinoTurnaroundEngine = {
  DinoTurnaround3DViewer,
  DINO_3D_DESIGNS,
};
window.dispatchEvent(new CustomEvent("dino-turnaround-ready"));
