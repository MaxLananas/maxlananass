import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export function slabGeometry(width, height, depth, radius = 0.055, segments = 2) {
  return new RoundedBoxGeometry(width, height, depth, segments, Math.min(radius, width / 2, height / 2, depth / 2));
}

export function makeSlab(width, height, depth, material, radius = 0.055, position = [0, 0, 0], rotation = [0, 0, 0]) {
  const mesh = new THREE.Mesh(slabGeometry(width, height, depth, radius), material);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

export function lineGeometry(points, { closed = false } = {}) {
  const geometry = new THREE.BufferGeometry();
  const array = [];
  for (let i = 0; i < points.length - 1; i++) {
    array.push(points[i][0], points[i][1], points[i][2]);
    array.push(points[i + 1][0], points[i + 1][1], points[i + 1][2]);
  }
  if (closed) {
    array.push(points[points.length - 1][0], points[points.length - 1][1], points[points.length - 1][2]);
    array.push(points[0][0], points[0][1], points[0][2]);
  }
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(array, 3));
  return geometry;
}

export function createGrid({ width, height, columns, rows, warp = 0, seed = 1, z = 0, curve = 0 }) {
  const rand = mulberry32(seed);
  const points = [];
  const halfW = width / 2;
  const halfH = height / 2;
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const y = -halfH + height * t;
    const line = [];
    for (let col = 0; col <= columns; col++) {
      const u = col / columns;
      const x = -halfW + width * u;
      const bend = curve * Math.sin(u * Math.PI) * (1 - Math.abs(t - 0.5) * 0.4);
      const z = z + bend + (warp ? (noise(x * 0.31 + rand() * 0.1, y * 0.31) - 0.5) * warp : 0);
      line.push([x, y, z]);
    }
    points.push(...line);
  }
  for (let col = 0; col <= columns; col++) {
    const u = col / columns;
    const x = -halfW + width * u;
    const line = [];
    for (let row = 0; row <= rows; row++) {
      const t = row / rows;
      const y = -halfH + height * t;
      const bend = curve * Math.sin(u * Math.PI) * (1 - Math.abs(t - 0.5) * 0.4);
      const z = z + bend;
      line.push([x, y, z]);
    }
    points.push(...line);
  }
  const geometry = new THREE.BufferGeometry();
  const array = [];
  for (const point of points) array.push(point[0], point[1], point[2]);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(array, 3));
  return geometry;
}

export function createFrame(width, height, depth = 0.08, thickness = 0.06, material = null) {
  const group = new THREE.Group();
  const frameMaterial = material || new THREE.MeshStandardMaterial({ color: 0xb9bec8, roughness: 0.45, metalness: 0.55 });
  const top = makeSlab(width, thickness, depth, frameMaterial, 0.012);
  const bottom = makeSlab(width, thickness, depth, frameMaterial, 0.012);
  const left = makeSlab(thickness, height, depth, frameMaterial, 0.012);
  const right = makeSlab(thickness, height, depth, frameMaterial, 0.012);
  top.position.y = height / 2; bottom.position.y = -height / 2;
  left.position.x = -width / 2; right.position.x = width / 2;
  group.add(top, bottom, left, right);
  return group;
}

export function createColumn(radius = 0.07, height = 5, material = null) {
  const geometry = new THREE.CylinderGeometry(radius, radius * 1.06, height, 18, 1, false);
  const mesh = new THREE.Mesh(geometry, material || new THREE.MeshStandardMaterial({ color: 0xc9c5bd, roughness: 0.65, metalness: 0.12 }));
  mesh.castShadow = false;
  return mesh;
}

export function createColumnBank({ count = 54, spacing = 4.2, height = 12, radius = 0.055, material = null }) {
  const group = new THREE.Group();
  const columnMaterial = material || new THREE.MeshStandardMaterial({ color: 0xcfcabd, roughness: 0.7, metalness: 0.1 });
  for (let i = 0; i < count; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const column = createColumn(radius, height, columnMaterial);
    column.position.set(side * 31, height / 2, -14 + i * 4.2);
    column.rotation.y = side * 0.06;
    group.add(column);
  }
  return group;
}

export function createCeilingBeams({ count = 26, span = 70, spacing = 2.8, height = 14.5, material = null }) {
  const group = new THREE.Group();
  const beamMaterial = material || new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.62, metalness: 0.22 });
  for (let i = 0; i < count; i++) {
    const beam = makeSlab(span, 0.06, 0.18, beamMaterial, 0.02);
    beam.position.set(-16 + (i % 7) * 3.4, height, -20 + i * 2.6);
    beam.rotation.x = Math.PI / 2;
    beam.rotation.z = (i % 3 - 1) * 0.015;
    group.add(beam);
  }
  return group;
}

export function createBridgeWireframe({ width = 13, height = 4.4, arches = 5, segments = 48, material = null }) {
  const group = new THREE.Group();
  const lineMaterial = material || new THREE.LineBasicMaterial({ color: 0xb7c8e8, transparent: true, opacity: 0.34 });
  for (let a = 0; a < arches; a++) {
    const x0 = -width / 2 + (width / arches) * a + 0.2;
    const x1 = -width / 2 + (width / arches) * (a + 1) - 0.2;
    const points = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const x = THREE.MathUtils.lerp(x0, x1, t);
      const y = Math.sin(t * Math.PI) * height;
      points.push([x, y, 0]);
    }
    group.add(new THREE.Line(lineGeometry(points), lineMaterial));
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      const x = THREE.MathUtils.lerp(x0, x1, t);
      const y = Math.sin(t * Math.PI) * height;
      group.add(new THREE.Line(lineGeometry([[x, 0, 0], [x, y, 0]]), lineMaterial));
    }
  }
  const deck = lineGeometry(Array.from({ length: 65 }, (_, i) => [-width / 2 + width * i / 64, 0, 0]));
  group.add(new THREE.Line(deck, lineMaterial));
  return group;
}

export function createRibbon({ width = 2.2, depth = 26, turns = 3, height = 2.4, material = null }) {
  const points = [];
  for (let i = 0; i <= 220; i++) {
    const t = i / 220;
    const z = -depth / 2 + depth * t;
    const x = Math.sin(t * Math.PI * 2 * turns) * width * (0.4 + 0.6 * t);
    const y = height * Math.sin(t * Math.PI * 4) * 0.22;
    points.push([x, y, z]);
  }
  const curve = new THREE.CatmullRomCurve3(points);
  const geometry = new THREE.TubeGeometry(curve, 240, 0.018, 6, false);
  const mesh = new THREE.Mesh(geometry, material || new THREE.MeshStandardMaterial({ color: 0xd7d2c6, roughness: 0.35, metalness: 0.7, emissive: 0x1a2030, emissiveIntensity: 0.25 }));
  return mesh;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function noise(x, y) {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return s - Math.floor(s);
}
