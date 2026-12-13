import * as THREE from "three";
import { createBridgeWireframe, createCeilingBeams, createColumnBank, createFrame, createGrid, createRibbon, slabGeometry, makeSlab, lineGeometry } from "./Geometry.js";
import { createSlabMaterial, createMetalMaterial, createGlassMaterial, createPhotoMaterial } from "./Materials.js";
import { createDustTexture } from "./Materials.js";

const DARK = 0x0b0c0f;
const SLAB = 0xe7e2d8;
const METAL = 0xb8bec8;

export function add(parent, mesh, x = 0, y = 0, z = 0) {
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

export function buildShared(world) {
  const group = new THREE.Group();
  const floor = world.createFloor();
  group.add(floor);
  world.floor = floor;
  const columns = createColumnBank({ count: 58, spacing: 4.2, height: 13.5, radius: 0.052 });
  group.add(columns);
  const beams = createCeilingBeams({ count: 30, span: 78, spacing: 2.8, height: 15.2 });
  group.add(beams);
  const ribbon = createRibbon({ width: 2.4, depth: 126, turns: 2, height: 2.2 });
  ribbon.position.y = 0.9;
  group.add(ribbon);
  return group;
}

export function buildIntro(world) {
  const group = new THREE.Group();
  const dark = createSlabMaterial({ color: DARK, roughness: 0.82, metalness: 0.05 });
  const light = createSlabMaterial({ color: SLAB, roughness: 0.68, metalness: 0.08 });
  const metal = createMetalMaterial();

  add(group, makeSlab(17, 1.35, 10, dark, 0.08), 0, 0.68, 0);
  add(group, makeSlab(17.3, 0.06, 10.3, light, 0.015), 0, 1.4, 0);

  const frame = createFrame(16.4, 9.4, 0.12, 0.07, metal);
  frame.position.set(0, 4.7, 0.55);
  group.add(frame);

  const beam = makeSlab(21, 0.09, 0.55, metal, 0.02);
  add(group, beam, 0, 11.6, 0);
  for (let i = -9; i <= 9; i += 3) {
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 5.2, 4), new THREE.MeshStandardMaterial({ color: 0x8f95a3, roughness: 0.5, metalness: 0.7 }));
    add(group, cable, i, 8.4, 0);
  }

  const ring = new THREE.Mesh(new THREE.TorusGeometry(6.2, 0.012, 8, 180), new THREE.MeshBasicMaterial({ color: 0x9aa7c8, transparent: true, opacity: 0.35 }));
  ring.rotation.x = -Math.PI / 2;
  add(group, ring, 0, 0.03, 0);

  const plate = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.75), createPhotoMaterial());
  add(group, plate, 8.2, 5.35, 1.1);
  plate.rotation.y = -0.06;
  const plateFrame = createFrame(4.5, 2.95, 0.08, 0.055, metal);
  add(group, plateFrame, 8.2, 5.35, 1.35);
  plateFrame.rotation.y = -0.06;

  const plinthLabel = makeSlab(1.6, 0.55, 0.16, light, 0.02);
  add(group, plinthLabel, -8.4, 1.65, 0.6);

  const warm = new THREE.PointLight(0xffd9b0, 2.2, 18, 2);
  add(group, warm, 0, 12.5, 0);
  const cool = new THREE.PointLight(0x7f9dff, 1.2, 14, 2);
  add(group, cool, 9, 8, 2);
  return group;
}

export function buildArchitectureWall() {
  const group = new THREE.Group();
  const dark = createSlabMaterial({ color: 0x111216, roughness: 0.9, metalness: 0.04 });
  const metal = createMetalMaterial();
  add(group, makeSlab(13.8, 8.2, 0.28, dark, 0.05), 0, 4.8, 20);
  add(group, makeSlab(13.9, 8.3, 0.035, createMetalMaterial({ color: 0x59606e, roughness: 0.4, metalness: 0.7 }), 0.01), 0, 4.8, 20.15);

  const frames = [];
  const cols = 4;
  const rows = 4;
  const w = 2.58;
  const h = 1.76;
  const gapX = 0.3;
  const gapY = 0.3;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = -11.45 + col * (w + gapX);
      const y = 8.15 - row * (h + gapY);
      const frame = createFrame(w, h, 0.08, 0.045, metal);
      frame.position.set(x + w / 2, y - h / 2, 20.2);
      group.add(frame);
      frames.push({ x: x + w / 2, y: y - h / 2, z: 20.2, w, h, row, col });
    }
  }
  add(group, makeSlab(12.4, 0.06, 0.1, metal, 0.015), 0, 9.2, 20.3);
  add(group, makeSlab(12.4, 0.06, 0.1, metal, 0.015), 0, 0.4, 20.3);

  const warm = new THREE.PointLight(0xffd8b8, 1.8, 16, 2);
  add(group, warm, -9.5, 8.5, 22);
  const cool = new THREE.PointLight(0x8fb0ff, 1.2, 16, 2);
  add(group, cool, 9.5, 8.5, 22);
  return { group, frames };
}

export function buildSoftwareWall() {
  const group = new THREE.Group();
  const dark = createSlabMaterial({ color: 0x0e0f13, roughness: 0.9, metalness: 0.05 });
  const metal = createMetalMaterial();
  add(group, makeSlab(14.8, 10.2, 0.26, dark, 0.05), 0, 5.9, 46);
  add(group, makeSlab(14.9, 10.3, 0.03, createMetalMaterial({ color: 0x4d5462, roughness: 0.45, metalness: 0.6 }), 0.01), 0, 5.9, 46.16);

  const modules = [];
  const cols = 5;
  const rows = 4;
  const w = 2.56;
  const h = 1.58;
  const gapX = 0.24;
  const gapY = 0.26;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = -11.3 + col * (w + gapX);
      const y = 9.25 - row * (h + gapY);
      const frame = createFrame(w, h, 0.07, 0.04, metal);
      frame.position.set(x + w / 2, y - h / 2, 46.2);
      group.add(frame);
      modules.push({ x: x + w / 2, y: y - h / 2, z: 46.2, w, h, row, col });
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 4.6, 4), new THREE.MeshStandardMaterial({ color: 0x7c8392, roughness: 0.5, metalness: 0.7 }));
      cable.position.set(x + w / 2, 13.2, 46.1);
      group.add(cable);
    }
  }
  add(group, makeSlab(13.8, 0.05, 0.1, metal, 0.012), 0, 10.0, 46.2);
  return { group, modules };
}

export function buildEditorial() {
  const group = new THREE.Group();
  const dark = createSlabMaterial({ color: 0x0d0e12, roughness: 0.9, metalness: 0.04 });
  const metal = createMetalMaterial();
  const frame = createFrame(15.2, 9.6, 0.1, 0.06, metal);
  add(group, frame, 0, 5.6, 73.8);
  add(group, makeSlab(14.4, 8.8, 0.02, dark, 0.01), 0, 5.6, 74.05);
  const bridge = createBridgeWireframe({ width: 13.2, height: 4.2, arches: 5, segments: 56 });
  bridge.position.set(0, 5.6, 74.45);
  group.add(bridge);
  const red = new THREE.LineBasicMaterial({ color: 0xd8452f, transparent: true, opacity: 0.55 });
  const deck = new THREE.Line(lineGeometry(Array.from({ length: 80 }, (_, i) => [-6.6 + 13.2 * i / 79, 5.9, 74.5])), red);
  group.add(deck);
  add(group, makeSlab(3.2, 0.28, 1.2, dark, 0.05), 7.4, 0.14, 76.5);
  add(group, makeSlab(3.2, 0.28, 1.2, dark, 0.05), -7.4, 0.14, 76.5);
  const warm = new THREE.PointLight(0xffcf9e, 1.6, 18, 2);
  add(group, warm, 0, 9, 72);
  return group;
}

export function buildAbout() {
  const group = new THREE.Group();
  const dark = createSlabMaterial({ color: 0x0d0e12, roughness: 0.9, metalness: 0.04 });
  const light = createSlabMaterial({ color: SLAB, roughness: 0.7, metalness: 0.06 });
  const metal = createMetalMaterial();
  add(group, makeSlab(17.4, 9.8, 0.26, dark, 0.05), 0, 5.2, 96);
  add(group, makeSlab(17.5, 9.9, 0.03, createMetalMaterial({ color: 0x565d6c, roughness: 0.45, metalness: 0.6 }), 0.01), 0, 5.2, 96.16);
  const left = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 9.2, 24, 1), metal);
  left.position.set(-8.4, 4.6, 96.4);
  const right = left.clone();
  right.position.set(8.4, 4.6, 96.4);
  group.add(left, right);
  add(group, makeSlab(16.8, 0.08, 0.18, metal, 0.02), 0, 9.65, 96.4);
  add(group, makeSlab(16.8, 0.08, 0.18, metal, 0.02), 0, 0.16, 96.4);
  add(group, makeSlab(1.2, 0.12, 0.12, light, 0.03), -6.3, 1.5, 96.4);
  return group;
}

export function buildContact() {
  const group = new THREE.Group();
  const dark = createSlabMaterial({ color: 0x0c0d10, roughness: 0.9, metalness: 0.05 });
  const light = createSlabMaterial({ color: SLAB, roughness: 0.7, metalness: 0.06 });
  const metal = createMetalMaterial();
  add(group, makeSlab(14.2, 8.4, 0.22, dark, 0.05), 0, 4.2, 113.8);
  add(group, makeSlab(14.3, 8.5, 0.03, createMetalMaterial({ color: 0x565d6c, roughness: 0.45, metalness: 0.6 }), 0.01), 0, 4.2, 113.96);
  for (let i = 0; i < 4; i++) {
    const block = makeSlab(2.7, 1.15, 0.18, light, 0.04);
    add(group, block, -4.5 + i * 3.0, 1.15, 115.2);
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.012, 1.15, 0.18), metal);
    add(group, line, -4.5 + i * 3.0, 1.15, 115.34);
  }
  const red = new THREE.LineBasicMaterial({ color: 0xd8452f, transparent: true, opacity: 0.55 });
  group.add(new THREE.Line(lineGeometry([[-6.4, 0.02, 114.4], [6.4, 0.02, 114.4]]), red));
  const cool = new THREE.PointLight(0x8fb0ff, 1.1, 16, 2);
  add(group, cool, 0, 9, 112);
  return group;
}
