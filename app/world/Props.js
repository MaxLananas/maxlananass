import * as THREE from "three";
import { createDustMaterial, createDustTexture, createLightShaftMaterial, createFloorMaterial } from "./Materials.js";

export function createDust(count = 1100, bounds = { x: 90, y: 14, z: 130 }) {
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * bounds.x;
    positions[i * 3 + 1] = Math.random() * bounds.y;
    positions[i * 3 + 2] = -bounds.z / 2 + Math.random() * bounds.z;
    sizes[i] = 0.6 + Math.random() * 2.2;
    phases[i] = Math.random() * Math.PI * 2;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  const material = createDustMaterial();
  material.map = createDustTexture();
  material.alphaTest = 0.02;
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

export function createLightShafts(count = 5) {
  const group = new THREE.Group();
  const material = createLightShaftMaterial();
  for (let i = 0; i < count; i++) {
    const geometry = new THREE.CylinderGeometry(0.35, 3.4, 11, 24, 1, true);
    const shaft = new THREE.Mesh(geometry, material);
    shaft.position.set(-18 + i * 7.2, 5.5, -16 + i * 22);
    shaft.rotation.set(0.12, i * 0.7, 0);
    shaft.renderOrder = -1;
    group.add(shaft);
  }
  return group;
}

export function createFloor() {
  const geometry = new THREE.PlaneGeometry(170, 170);
  geometry.rotateX(-Math.PI / 2);
  const material = createFloorMaterial();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(0, 0.01, 46);
  mesh.renderOrder = -2;
  return mesh;
}

export function createHorizonGlow() {
  const geometry = new THREE.PlaneGeometry(40, 12);
  const material = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(0x2c3f70) }, uOpacity: { value: 0.16 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform vec3 uColor; uniform float uOpacity; void main(){ float g = smoothstep(0.0,1.0,vUv.y); gl_FragColor = vec4(uColor, g*g*uOpacity); }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(0, 4.5, -58);
  mesh.renderOrder = -3;
  return mesh;
}
