import * as THREE from "three";

const TAU = Math.PI * 2;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGrainTexture(size = 256, seed = 17) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(size, size);
  const rand = mulberry32(seed);
  for (let i = 0; i < image.data.length; i += 4) {
    const value = 128 + (rand() - 0.5) * 96;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = value;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 4);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createRoughnessTexture(size = 256, seed = 7) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(size, size);
  const rand = mulberry32(seed);
  for (let i = 0; i < image.data.length; i += 4) {
    const value = 190 + rand() * 55;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = value;
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

export function createWearTexture(size = 256, seed = 31) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const image = ctx.createImageData(size, size);
  const rand = mulberry32(seed);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const edge = Math.min(x, y, size - 1 - x, size - 1 - y) / size;
      const value = Math.max(0, 1 - edge * 2.2) * (0.35 + rand() * 0.65);
      const i = (y * size + x) * 4;
      image.data[i] = image.data[i + 1] = image.data[i + 2] = 255;
      image.data[i + 3] = Math.round(value * 255);
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.colorSpace = THREE.NoColorSpace;
  return texture;
}

export function createDustTexture() {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.35, "rgba(255,255,255,0.55)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createSlabMaterial({ color = 0xece9e2, roughness = 0.72, metalness = 0.06, wear = true, seed = 3 } = {}) {
  const material = new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    envMapIntensity: 0.35,
    side: THREE.FrontSide,
  });
  const roughnessMap = createRoughnessTexture(192, seed);
  material.roughnessMap = roughnessMap;
  material.roughness = 1;
  if (wear) material.alphaMap = createWearTexture(192, seed + 1);
  material.needsUpdate = true;
  return material;
}

export function createMetalMaterial({ color = 0xb9bcc2, roughness = 0.34, metalness = 0.86 } = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: 0.9 });
}

export function createGlassMaterial({ color = 0x9db8d8, opacity = 0.08, roughness = 0.12, metalness = 0.1 } = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    transparent: true,
    opacity,
    roughness,
    metalness,
    transmission: 0.08,
    thickness: 0.2,
    side: THREE.DoubleSide,
    envMapIntensity: 0.5,
  });
}

export function createFloorMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0x6f86b8) },
      uTime: { value: 0 },
      uOpacity: { value: 0.28 },
    },
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      varying vec3 vWorld;
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;
      float gridLine(float v) {
        float f = fract(v * 0.5);
        return smoothstep(0.485, 0.5, abs(f - 0.5));
      }
      void main() {
        vec2 p = vWorld.xz;
        float minor = max(gridLine(p.x), gridLine(p.y));
        float majorX = smoothstep(0.47, 0.5, abs(fract(p.x * 0.25) - 0.5));
        float majorY = smoothstep(0.47, 0.5, abs(fract(p.y * 0.25) - 0.5));
        float major = max(majorX, majorY);
        float radial = 1.0 - smoothstep(14.0, 48.0, length(p * vec2(1.0, 0.62)));
        float pulse = 0.72 + 0.28 * sin(vWorld.z * 0.35 - uTime * 0.22);
        float alpha = (minor * 0.30 + major * 0.55) * radial * pulse * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}

export function createPhotoMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: null },
      uTime: { value: 0 },
      uStrength: { value: 0.045 },
      uAberration: { value: 0.0025 },
      uOpacity: { value: 1 },
      uEdge: { value: 0.22 },
      uGrain: { value: 0.035 },
      uHasImage: { value: 0 },
      uFallback: { value: new THREE.Color(0x1a2030) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vDepth;
      uniform float uTime;
      uniform float uStrength;
      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      float noise21(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      void main() {
        vUv = uv;
        vec3 p = position;
        float n = noise21(uv * 2.4 + vec2(uTime * 0.035, -uTime * 0.022));
        float ripple = noise21(uv * 5.5 + vec2(uTime * 0.08, uTime * 0.05)) - 0.5;
        p += normal * (n - 0.5) * uStrength;
        p += normal * ripple * uStrength * 0.35;
        vDepth = p.z;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying float vDepth;
      uniform sampler2D uMap;
      uniform float uTime;
      uniform float uAberration;
      uniform float uOpacity;
      uniform float uEdge;
      uniform float uGrain;
      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }
      void main() {
        vec2 uv = vUv;
        vec2 ca = (uv - 0.5) * uAberration;
        float r = texture2D(uMap, uv + ca).r;
        float g = texture2D(uMap, uv).g;
        float b = texture2D(uMap, uv - ca).b;
        vec3 tex = vec3(r, g, b);
        vec3 col = mix(uFallback, tex, uHasImage);
        float vig = smoothstep(1.15, 0.15, length((uv - 0.5) * vec2(1.08, 1.18)));
        col *= mix(0.62, 1.0, vig);
        float edge = smoothstep(0.935, 0.995, max(abs(uv.x - 0.5), abs(uv.y - 0.5)));
        col *= 1.0 - uEdge * edge;
        float grain = hash21(uv * 900.0 + fract(uTime) * 13.7) - 0.5;
        col += grain * uGrain;
        float scan = 0.985 + 0.015 * sin(uv.y * 180.0 + uTime * 1.4);
        col *= scan;
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

export function createLightShaftMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0x9ab6e8) },
      uTime: { value: 0 },
      uOpacity: { value: 0.06 },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vWorld;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      varying vec3 vNormal;
      varying vec3 vWorld;
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uOpacity;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorld);
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), viewDir)), 2.6);
        float falloff = smoothstep(14.0, 2.0, vWorld.y);
        float flicker = 0.82 + 0.18 * sin(vWorld.y * 0.9 + uTime * 0.7);
        gl_FragColor = vec4(uColor, fresnel * falloff * flicker * uOpacity);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

export function createDustMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 } },
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      varying float vAlpha;
      uniform float uTime;
      void main() {
        vAlpha = 0.22 + 0.30 * (0.5 + 0.5 * sin(aPhase + uTime * 0.35));
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (180.0 / max(20.0, -mv.z));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      void main() {
        vec2 p = gl_PointCoord - 0.5;
        float d = length(p);
        float mask = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(vec3(0.92, 0.94, 1.0), mask * vAlpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
}
