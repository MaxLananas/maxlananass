import * as THREE from "three";
import { gsap } from "gsap";
import { buildShared, buildIntro, buildArchitectureWall, buildSoftwareWall, buildEditorial, buildAbout, buildContact } from "./builders.js";
import { createDust, createLightShafts, createHorizonGlow, createFloor as createFloorMesh } from "./Props.js";

export const STATIONS = [
  { id: "home", label: "Introduction", camera: [0, 3.7, 17.5], target: [0, 4.9, 0.5], fov: 48, path: "/" },
  { id: "architecture", label: "Architecture", camera: [13.6, 6.5, 38], target: [0, 5.1, 20], fov: 46, path: "/architecture/" },
  { id: "software", label: "Software", camera: [17.2, 10.8, 62], target: [0, 9.6, 46], fov: 44, path: "/software/" },
  { id: "editorial", label: "Editorial", camera: [10.2, 4.9, 88], target: [0, 5.7, 74], fov: 42, path: "/article/toulouse-pont-neuf-minecraft/" },
  { id: "about", label: "About", camera: [-12.2, 4.7, 106], target: [0, 5.3, 96], fov: 46, path: "/about/" },
  { id: "contact", label: "Contact", camera: [-16.4, 3.5, 124], target: [0, 4.7, 114], fov: 48, path: "/contact/" },
];

const CAMERA_EASE = "cubic-bezier(0.62, 0, 0.38, 1)";
const DRAG_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

export class Scene {
  constructor(container) {
    this.container = container;
    this.stationId = "home";
    this.time = 0;
    this.driftPhase = 0;
    this.reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    this.frameListeners = [];
    this.camPos = new THREE.Vector3(...STATIONS[0].camera);
    this.target = new THREE.Vector3(...STATIONS[0].target);
    this.lookAt = new THREE.Vector3(...STATIONS[0].target);
    this.fov = STATIONS[0].fov;
    this.dust = null;
    this.shafts = null;
    this.floor = null;
    this.lastPointer = null;
    this.pointerEnergy = 0;
  }

  async init() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
      stencil: false,
      depth: 24,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(width, height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setClearColor(0x000000, 0);
    this.container.appendChild(this.renderer.domElement);
    this.renderer.domElement.setAttribute("aria-hidden", "true");
    this.renderer.domElement.addEventListener("webglcontextlost", (event) => { event.preventDefault(); });
    this.renderer.domElement.addEventListener("webglcontextrestored", () => { window.location.reload(); });

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x07080b, 0.0065);
    this.camera = new THREE.PerspectiveCamera(this.fov, width / height, 0.1, 400);
    this.camera.position.copy(this.camPos);

    const hemi = new THREE.HemisphereLight(0xa8b6df, 0x05060a, 1.15);
    this.scene.add(hemi);
    const key = new THREE.DirectionalLight(0xfff1df, 2.35);
    key.position.set(16, 26, 18);
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x6f8fe8, 1.15);
    rim.position.set(-18, 12, -20);
    this.scene.add(rim);
    const fill = new THREE.DirectionalLight(0x3f5fbf, 0.45);
    fill.position.set(-10, 5, 30);
    this.scene.add(fill);

    this.shared = buildShared(this);
    this.intro = buildIntro(this);
    const arch = buildArchitectureWall();
    const software = buildSoftwareWall();
    this.editorial = buildEditorial();
    this.about = buildAbout();
    this.contact = buildContact();
    this.scene.add(this.shared.group, this.intro, arch.group, software.group, this.editorial, this.about, this.contact);

    this.dust = createDust(window.innerWidth < 900 ? 520 : 1100);
    this.shafts = createLightShafts(5);
    this.scene.add(this.dust, this.shafts, createHorizonGlow());

    this._resizeObserver = new ResizeObserver(() => this.resize());
    this._resizeObserver.observe(this.container);
    this.resize();
    this.clock = new THREE.Clock();
    this._onVisibility = () => {
      if (!document.hidden) this.clock.getDelta();
    };
    document.addEventListener("visibilitychange", this._onVisibility);
    this._loop = this._loop.bind(this);
    this._loop();
    this.setStation("home", { instant: true });
    return this;
  }

  onFrame(listener) {
    this.frameListeners.push(listener);
    return () => {
      this.frameListeners = this.frameListeners.filter((item) => item !== listener);
    };
  }

  resize() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.width = width;
    this.height = height;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(width, height, false);
  }

  station(id) {
    return STATIONS.find((station) => station.id === id) || STATIONS[0];
  }

  createFloor() {
    return createFloorMesh();
  }

  setStation(id, { instant = false, duration } = {}) {
    const station = this.station(id);
    this.stationId = station.id;
    if (instant || this.reducedMotion) {
      this.camPos.set(...station.camera);
      this.target.set(...station.target);
      this.fov = station.fov;
      this.camera.fov = station.fov;
      this.camera.updateProjectionMatrix();
      return;
    }
    const distance = this.camPos.distanceTo(new THREE.Vector3(...station.camera));
    const time = duration || Math.min(2.4, Math.max(1.05, distance / 12));
    gsap.killTweensOf([this.camPos, this.target]);
    gsap.timeline({ defaults: { ease: CAMERA_EASE } })
      .to(this.camPos, { x: station.camera[0], y: station.camera[1], z: station.camera[2], duration: time })
      .to(this.target, { x: station.target[0], y: station.target[1], z: station.target[2], duration: time })
      .to(this, { fov: station.fov, duration: time * 0.8, ease: DRAG_EASE, onUpdate: () => {
        this.camera.fov = this.fov;
        this.camera.updateProjectionMatrix();
      } }, 0);
  }

  scrub(fromId, toId, t) {
    const from = this.station(fromId);
    const to = this.station(toId);
    const eased = t * t * (3 - 2 * t);
    this.camPos.set(
      THREE.MathUtils.lerp(from.camera[0], to.camera[0], eased),
      THREE.MathUtils.lerp(from.camera[1], to.camera[1], eased),
      THREE.MathUtils.lerp(from.camera[2], to.camera[2], eased)
    );
    this.target.set(
      THREE.MathUtils.lerp(from.target[0], to.target[0], eased),
      THREE.MathUtils.lerp(from.target[1], to.target[1], eased),
      THREE.MathUtils.lerp(from.target[2], to.target[2], eased)
    );
    this.fov = THREE.MathUtils.lerp(from.fov, to.fov, eased);
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
    this.stationId = t < 0.5 ? from.id : to.id;
  }

  project(point) {
    this.camera.updateMatrixWorld(true);
    const vector = new THREE.Vector3(point[0], point[1], point[2]).project(this.camera);
    const x = (vector.x * 0.5 + 0.5) * this.width;
    const y = (-vector.y * 0.5 + 0.5) * this.height;
    const depth = -vector.z;
    const visible = depth > 0.05 && vector.x > -1.2 && vector.x < 1.2 && vector.y > -1.2 && vector.y < 1.2;
    return { x, y, depth, visible, scale: 1 / Math.max(0.05, depth) };
  }

  _loop() {
    requestAnimationFrame(this._loop);
    const delta = Math.min(this.clock.getDelta(), 0.05);
    this.time += delta;
    this._update(delta);
    this.renderer.render(this.scene, this.camera);
  }

  _update(delta) {
    this.driftPhase += delta;
    this.lookAt.copy(this.target);
    const drift = this.reducedMotion ? 0 : 0.018;
    this.lookAt.x += Math.sin(this.driftPhase * 0.11) * drift;
    this.lookAt.y += Math.cos(this.driftPhase * 0.09) * drift * 0.6;
    this.lookAt.z += Math.sin(this.driftPhase * 0.07 + 1.2) * drift;
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.lookAt);
    this.frameListeners.forEach((listener) => {
      try { listener(this); } catch (error) { console.warn("Frame listener failed.", error); }
    });
    if (this.dust) this.dust.material.uniforms.uTime.value = this.time;
    if (this.shafts) this.shafts.children.forEach((child) => { child.material.uniforms.uTime.value = this.time; });
    if (this.floor) this.floor.material.uniforms.uTime.value = this.time;
  }

  dispose() {
    this._resizeObserver?.disconnect();
    document.removeEventListener("visibilitychange", this._onVisibility);
    this.frameListeners = [];
    if (this.scene) {
      this.scene.traverse((object) => {
        if (object.geometry) object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.filter(Boolean).forEach((material) => material.dispose());
      });
    }
    this.renderer?.dispose();
    this.renderer?.domElement?.remove();
    this.dust?.geometry?.dispose();
    this.dust?.material?.dispose();
  }
}
