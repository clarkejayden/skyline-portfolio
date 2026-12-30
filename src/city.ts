import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { FXAAShader } from "three/examples/jsm/shaders/FXAAShader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type * as Three from "three";
import {
  FACADE_STYLES,
  STOREFRONT_STYLE,
  makeFacadeBuffers,
  mulberry32,
  tileNoise,
  type FacadeBuffers,
  type FacadeStyle,
} from "./facades.ts";

export type CityHandle = {
  destroy: () => void;
};

type CityOptions = {
  canvas: HTMLCanvasElement;
  reducedMotion: () => boolean;
  /** Called with the current scroll progress and camera height each frame. */
  onFrame?: (progress: number, height: number) => void;
};

type CameraKey = {
  t: number;
  position: [number, number, number];
  target: [number, number, number];
};

// Scroll progress runs over the whole page: skyline, down the avenue, out over
// the East River and the Manhattan Bridge, then across the harbour to the
// Statue of Liberty, ending on a wide view of the skyline.
const CAMERA_PATH: CameraKey[] = [
  { t: 0, position: [0, 46, 86], target: [0, 16, -4] },
  { t: 0.1, position: [2, 32, 56], target: [0, 15, -6] },
  { t: 0.2, position: [0, 18, 28], target: [0, 14, -8] },
  { t: 0.32, position: [1, 13, 10], target: [0, 16, -14] },
  { t: 0.42, position: [0, 16, -2], target: [2, 22, -16] },
  { t: 0.46, position: [28, 34, 4], target: [70, 12, -16] },
  { t: 0.5, position: [56, 17, -54], target: [90, 11, -22] },
  { t: 0.57, position: [92, 14, -54], target: [90, 12, -22] },
  { t: 0.64, position: [126, 17, -40], target: [88, 12, -22] },
  { t: 0.7, position: [40, 22, 46], target: [-16, 14, 94] },
  { t: 0.76, position: [2, 13, 72], target: [-26, 12, 100] },
  { t: 0.86, position: [-48, 13, 82], target: [-26, 13, 100] },
  { t: 0.93, position: [-30, 18, 74], target: [-16, 14, 86] },
  { t: 1, position: [-42, 30, 122], target: [-4, 14, 8] },
];

const SSAO_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    tDepth: { value: null },
    cameraNear: { value: 0.1 },
    cameraFar: { value: 280 },
    resolution: { value: [1, 1] },
    intensity: { value: 0.9 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    varying vec2 vUv;
    uniform sampler2D tDiffuse;
    uniform sampler2D tDepth;
    uniform float cameraNear;
    uniform float cameraFar;
    uniform vec2 resolution;
    uniform float intensity;
    float readDistance(vec2 uv) {
      float depth = texture2D(tDepth, uv).x;
      return -(cameraNear * cameraFar) / ((cameraFar - cameraNear) * depth - cameraFar);
    }
    float occlude(float center, vec2 offset) {
      float diff = center - readDistance(vUv + offset);
      return smoothstep(0.15, 0.9, diff) * (1.0 - smoothstep(2.5, 6.0, diff));
    }
    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      float center = readDistance(vUv);
      if (center > cameraFar * 0.95) {
        gl_FragColor = color;
        return;
      }
      vec2 radius = vec2(resolution.y / resolution.x, 1.0) * clamp(1.6 / center, 0.003, 0.03);
      float ao = 0.0;
      for (int i = 0; i < 12; i++) {
        float fi = float(i);
        float angle = fi * 2.39996;
        float r = 0.25 + 0.75 * (fi / 12.0);
        ao += occlude(center, vec2(cos(angle), sin(angle)) * r * radius);
      }
      float shade = 1.0 - (ao / 12.0) * intensity;
      float fade = 1.0 - smoothstep(90.0, 170.0, center);
      color.rgb *= mix(1.0, shade, fade);
      gl_FragColor = color;
    }
  `,
};

const FACADE_VERTEX_PARS = `
  attribute vec4 aFacade;
  uniform vec2 uCell;
  uniform vec2 uGrid;
  uniform float uBaseHeight;
  uniform vec2 uBaseGrid;
  varying vec2 vFacadeUv;
  varying vec2 vBaseUv;
  varying vec4 vFacadeInfo;
  varying vec2 vFacadeEdge;
`;

// aFacade: xy = whole-cell offset, z = window brightness, w = 1 when the mass has a ground floor.
const FACADE_VERTEX = `
  vec3 massSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
  float faceWidth = abs(normal.x) > 0.5 ? massSize.z : massSize.x;
  float faceIndex = normal.x > 0.5 ? 1.0 : normal.x < -0.5 ? 2.0 : normal.z < -0.5 ? 3.0 : 0.0;
  float baseHeight = aFacade.w > 0.5 ? uBaseHeight : 0.0;
  float upperHeight = max(massSize.y - baseHeight, 0.1);
  float bays = max(1.0, floor(faceWidth / uCell.x + 0.5));
  float floors = max(1.0, floor(upperHeight / uCell.y + 0.5));
  float localY = uv.y * massSize.y;
  vec2 cellOffset = aFacade.xy + vec2(faceIndex * 5.0, faceIndex * 3.0);
  vFacadeUv = (vec2(uv.x * bays, (localY - baseHeight) / upperHeight * floors) + cellOffset) / uGrid;
  float shops = max(1.0, floor(faceWidth / uBaseGrid.x + 0.5));
  vBaseUv = vec2((uv.x * shops + cellOffset.x) / uBaseGrid.y, localY / uBaseHeight);
  vFacadeInfo = vec4(localY - baseHeight, massSize.y - localY, instanceMatrix[3].y + position.y * massSize.y, uv.x);
  vFacadeEdge = vec2(aFacade.z, faceWidth);
`;

const FACADE_FRAGMENT_PARS = `
  uniform sampler2D tBaseMap;
  uniform sampler2D tBaseSurface;
  uniform sampler2D tBaseEmissive;
  uniform sampler2D tBaseNormal;
  uniform float uGlassReflect;
  uniform float uBaseGlow;
  uniform vec3 uSkyReflect;
  varying vec2 vFacadeUv;
  varying vec2 vBaseUv;
  varying vec4 vFacadeInfo;
  varying vec2 vFacadeEdge;
`;

const FACADE_FRAGMENT_MAP = `
  vec2 baseUv = vec2(vBaseUv.x, clamp(vBaseUv.y, 0.01, 0.99));
  vec2 fdx = dFdx(vFacadeUv);
  vec2 fdy = dFdy(vFacadeUv);
  vec2 bdx = dFdx(vBaseUv);
  vec2 bdy = dFdy(vBaseUv);
  vec4 facadeAlbedo;
  vec4 facadeSurface;
  vec3 facadeEmissive;
  vec3 facadeNormal;
  if (vFacadeInfo.x < 0.0) {
    facadeAlbedo = textureGrad(tBaseMap, baseUv, bdx, bdy);
    facadeSurface = textureGrad(tBaseSurface, baseUv, bdx, bdy);
    facadeEmissive = textureGrad(tBaseEmissive, baseUv, bdx, bdy).rgb * uBaseGlow;
    facadeNormal = textureGrad(tBaseNormal, baseUv, bdx, bdy).xyz * 2.0 - 1.0;
  } else {
    facadeAlbedo = textureGrad(map, vFacadeUv, fdx, fdy);
    facadeSurface = textureGrad(roughnessMap, vFacadeUv, fdx, fdy);
    facadeEmissive = textureGrad(emissiveMap, vFacadeUv, fdx, fdy).rgb * vFacadeEdge.x;
    facadeNormal = textureGrad(normalMap, vFacadeUv, fdx, fdy).xyz * 2.0 - 1.0;
  }
  float glassMask = facadeSurface.r;
  // Solid corner piers and a coping band under the roofline.
  float coping = 1.0 - smoothstep(0.06, 0.12, vFacadeInfo.y);
  float corner = 1.0 - smoothstep(0.04, 0.08, min(vFacadeInfo.w, 1.0 - vFacadeInfo.w) * vFacadeEdge.y);
  float solid = max(coping, corner);
  glassMask *= 1.0 - solid;
  facadeEmissive *= 1.0 - solid;
  facadeSurface.gb = mix(facadeSurface.gb, vec2(0.8, 0.0), solid);
  float groundAo = mix(0.55, 1.0, smoothstep(0.0, 9.0, vFacadeInfo.z));
  diffuseColor.rgb *= facadeAlbedo.rgb * groundAo;
`;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function fade(t: number): number {
  return t * t * (3 - 2 * t);
}

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function valueNoise(x: number, y: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = fade(x - x0);
  const fy = fade(y - y0);
  const a = hash2(x0, y0);
  const b = hash2(x0 + 1, y0);
  const c = hash2(x0, y0 + 1);
  const d = hash2(x0 + 1, y0 + 1);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
}

function fbm(x: number, y: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 5; i += 1) {
    sum += valueNoise(x * freq, y * freq) * amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum;
}

function samplePath(progress: number): {
  position: [number, number, number];
  target: [number, number, number];
} {
  const t = Math.min(1, Math.max(0, progress));
  let index = 0;
  while (index < CAMERA_PATH.length - 2 && (CAMERA_PATH[index + 1]?.t ?? 1) < t) {
    index += 1;
  }
  const from = CAMERA_PATH[index] ?? CAMERA_PATH[0];
  const to = CAMERA_PATH[index + 1] ?? from;
  if (!from || !to) {
    return { position: [0, 46, 86], target: [0, 16, -4] };
  }
  const span = Math.max(0.0001, to.t - from.t);
  const local = (t - from.t) / span;
  // Ease gently so the camera settles as each section arrives.
  const eased = local * local * local * (local * (local * 6 - 15) + 10);
  return {
    position: [
      lerp(from.position[0], to.position[0], eased),
      lerp(from.position[1], to.position[1], eased),
      lerp(from.position[2], to.position[2], eased),
    ],
    target: [
      lerp(from.target[0], to.target[0], eased),
      lerp(from.target[1], to.target[1], eased),
      lerp(from.target[2], to.target[2], eased),
    ],
  };
}

/** One rectangular block of a building. */
type Mass = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  style: number;
  tint: [number, number, number];
  offset: [number, number];
  glow: number;
};

type Prop = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: [number, number, number];
  rot?: number;
};

const STONE = 0;
const BRICK = 1;
const DECO = 2;
const RIBBON = 3;
const GLASS = 4;

export async function startCity(options: CityOptions): Promise<CityHandle | null> {
  const THREE = await import("three");
  const canvas = options.canvas;
  const compact = window.innerWidth < 760;

  let renderer: Three.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: "high-performance",
    });
  } catch {
    return null;
  }

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // The city is static, so the shadow map only needs drawing once.
  renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2("#070b14", 0.0082);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 900);
  const look = new THREE.Vector3(0, 16, -4);
  camera.position.set(0, 46, 86);
  camera.lookAt(look);

  const statueLoad = new GLTFLoader().loadAsync("/models/liberty.glb").catch(() => null);

  const pmrem = new THREE.PMREMGenerator(renderer);
  let envMap: Three.Texture | null = null;
  let hdriMap: Three.Texture | null = null;
  try {
    const hdri = await new HDRLoader().loadAsync("/hdri/night_1k.hdr");
    hdri.mapping = THREE.EquirectangularReflectionMapping;
    hdriMap = hdri;
    envMap = pmrem.fromEquirectangular(hdri).texture;
    scene.environment = envMap;
    scene.environmentIntensity = 0.28;
  } catch {
    scene.background = new THREE.Color("#03050a");
  }
  pmrem.dispose();

  const textures: Three.Texture[] = [];
  const materials: Three.Material[] = [];
  const geometries: Array<{ dispose: () => void }> = [];
  const anisotropy = Math.min(compact ? 4 : 8, renderer.capabilities.getMaxAnisotropy());

  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      uniform float uTime;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      void main() {
        vec3 dir = normalize(vDir);
        vec3 zenith = vec3(0.002, 0.003, 0.008);
        vec3 navy = vec3(0.008, 0.014, 0.032);
        vec3 col = mix(navy, zenith, smoothstep(0.04, 0.72, dir.y));
        float glow = exp(-max(dir.y, 0.0) * 22.0) * smoothstep(-0.06, 0.01, dir.y);
        col += vec3(0.22, 0.1, 0.035) * glow * 0.55;
        float haze = exp(-abs(dir.y) * 9.0) * 0.06;
        col += vec3(0.08, 0.04, 0.018) * haze;
        float star = step(0.99915, hash(floor(dir.xz * 220.0 + dir.y * 50.0)));
        col += vec3(0.5, 0.56, 0.68) * star * smoothstep(0.22, 0.6, dir.y) * 0.28;
        float dither = (hash(gl_FragCoord.xy + uTime) - 0.5) / 255.0;
        gl_FragColor = vec4(col + dither, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(380, 32, 20), skyMaterial);
  sky.renderOrder = -1;
  scene.add(sky);
  materials.push(skyMaterial);
  geometries.push(sky.geometry);
  scene.background = new THREE.Color("#03050a");

  // Two real-time lights only: dim cool moon, plus a weak hemisphere so shadows stay readable.
  scene.add(new THREE.HemisphereLight("#6a7ea8", "#1a1410", 0.32));
  const moon = new THREE.DirectionalLight("#9eb4e0", 0.72);
  moon.position.set(-40, 60, 26);
  moon.castShadow = true;
  moon.shadow.mapSize.set(compact ? 1024 : 2048, compact ? 1024 : 2048);
  moon.shadow.camera.near = 4;
  moon.shadow.camera.far = 180;
  moon.shadow.camera.left = -70;
  moon.shadow.camera.right = 70;
  moon.shadow.camera.top = 70;
  moon.shadow.camera.bottom = -70;
  moon.shadow.radius = 4;
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 0.04;
  scene.add(moon);

  const dataTexture = (data: Uint8Array, width: number, height: number, srgb: boolean): Three.DataTexture => {
    const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = anisotropy;
    if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    textures.push(texture);
    return texture;
  };

  const noiseTexture = (seed: number, low: number, high: number, repeat: number): Three.DataTexture => {
    const size = 128;
    const noise = tileNoise(size, seed, 4, 5);
    const data = new Uint8Array(size * size * 4);
    for (let i = 0; i < noise.length; i += 1) {
      const v = lerp(low, high, noise[i]) * 255;
      data[i * 4] = v;
      data[i * 4 + 1] = v;
      data[i * 4 + 2] = v;
      data[i * 4 + 3] = 255;
    }
    const texture = dataTexture(data, size, size, false);
    texture.repeat.set(repeat, repeat);
    return texture;
  };

  const standard = (params: Three.MeshStandardMaterialParameters): Three.MeshStandardMaterial => {
    const material = new THREE.MeshStandardMaterial(params);
    materials.push(material);
    return material;
  };

  const landMaterial = standard({ color: "#14161c", roughness: 0.95, metalness: 0, map: noiseTexture(3, 0.6, 1, 40) });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(148, 156), landMaterial);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(2, 0.03, -24);
  ground.receiveShadow = true;
  scene.add(ground);
  geometries.push(ground.geometry);
  const brooklynLand = new THREE.Mesh(new THREE.PlaneGeometry(56, 70), landMaterial);
  brooklynLand.rotation.x = -Math.PI / 2;
  brooklynLand.position.set(132, 0.03, -18);
  brooklynLand.receiveShadow = true;
  scene.add(brooklynLand);
  geometries.push(brooklynLand.geometry);

  const waterShader = {
    name: "NightWaterShader",
    uniforms: {
      color: { value: null },
      tDiffuse: { value: null },
      textureMatrix: { value: null },
      uTime: { value: 0 },
      uMoonDir: { value: new THREE.Vector3(-0.45, 0.72, 0.28).normalize() },
    },
    vertexShader: `
      uniform mat4 textureMatrix;
      varying vec4 vUv;
      varying vec3 vWorld;
      varying vec3 vView;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vUv = textureMatrix * vec4(position, 1.0);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vView = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float uTime;
      uniform vec3 uMoonDir;
      varying vec4 vUv;
      varying vec3 vWorld;
      varying vec3 vView;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      void main() {
        vec2 uv = vUv.xy / max(vUv.w, 0.0001);
        float wave = sin(vWorld.x * 0.38 + uTime * 0.85) * 0.01 + sin(vWorld.z * 0.57 - uTime * 1.1) * 0.008;
        uv.x += wave;
        vec3 refl = vec3(0.0);
        float weight = 0.0;
        for (int i = 0; i < 18; i += 1) {
          float t = float(i) / 17.0;
          vec2 suv = uv;
          suv.y -= t * 0.34;
          suv.x += sin(uTime * 1.5 + t * 16.0 + vWorld.x * 0.18 + vWorld.z * 0.11) * 0.01;
          suv = clamp(suv, 0.001, 0.999);
          vec3 sampleCol = texture2D(tDiffuse, suv).rgb;
          float lum = max(sampleCol.r, max(sampleCol.g, sampleCol.b));
          float brk = step(0.16, hash(floor(vec2(suv.x * 70.0, vWorld.z * 0.55 + t * 8.0)) + floor(vWorld.x * 0.4)));
          float w = (1.0 - t * 0.5) * mix(0.12, 1.0, brk) * (0.28 + lum * 2.4);
          refl += sampleCol * w;
          weight += w;
        }
        refl /= max(weight, 0.001);
        vec3 sharp = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb;
        vec3 navy = vec3(0.005, 0.01, 0.022);
        vec3 col = navy + sharp * 0.95 + refl * 1.9;
        vec3 viewDir = normalize(vView);
        vec3 halfDir = normalize(uMoonDir + viewDir);
        float spec = pow(max(dot(vec3(0.0, 1.0, 0.0), halfDir), 0.0), 80.0);
        float sparkle = 0.65 + 0.35 * sin(vWorld.x * 1.7 + vWorld.z * 1.3 + uTime * 1.8);
        col += vec3(0.42, 0.5, 0.64) * spec * sparkle * 0.34;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  };
  const waterGeometry = new THREE.PlaneGeometry(460, 460);
  const riverReflector = new Reflector(waterGeometry, {
    color: "#071018",
    textureWidth: compact ? 512 : 1024,
    textureHeight: compact ? 512 : 1024,
    clipBias: 0.003,
    multisample: 0,
    shader: waterShader,
  });
  riverReflector.rotation.x = -Math.PI / 2;
  riverReflector.position.y = 0.0;
  scene.add(riverReflector);
  geometries.push(riverReflector.geometry);

  const street = new THREE.Mesh(
    new THREE.PlaneGeometry(7, 140),
    standard({
      color: "#23262e",
      roughness: 0.55,
      metalness: 0.1,
      roughnessMap: noiseTexture(9, 0.45, 1, 1),
    }),
  );
  street.material.roughnessMap?.repeat.set(1, 20);
  street.rotation.x = -Math.PI / 2;
  street.position.set(0, 0.045, 10);
  street.receiveShadow = true;
  scene.add(street);
  geometries.push(street.geometry);

  // ---- Facade materials ----
  const facadeTextures = (buffers: FacadeBuffers) => ({
    albedo: dataTexture(buffers.albedo, buffers.width, buffers.height, true),
    normal: dataTexture(buffers.normal, buffers.width, buffers.height, false),
    surface: dataTexture(buffers.surface, buffers.width, buffers.height, false),
    emissive: dataTexture(buffers.emissive, buffers.width, buffers.height, true),
  });

  const grid = compact ? 12 : 16;
  const cellPx = 32;
  const baseCols = 8;
  const baseHeight = STOREFRONT_STYLE.floor;
  const base = facadeTextures(makeFacadeBuffers(STOREFRONT_STYLE, baseCols, 1, 64, 64));
  base.albedo.wrapT = base.normal.wrapT = base.surface.wrapT = base.emissive.wrapT = THREE.ClampToEdgeWrapping;

  const makeFacadeMaterial = (style: FacadeStyle): Three.MeshPhysicalMaterial => {
    const maps = facadeTextures(makeFacadeBuffers(style, grid, grid, cellPx, cellPx));
    const material = new THREE.MeshPhysicalMaterial({
      map: maps.albedo,
      normalMap: maps.normal,
      roughnessMap: maps.surface,
      metalnessMap: maps.surface,
      emissiveMap: maps.emissive,
      emissive: new THREE.Color("#ffffff"),
      emissiveIntensity: style.glow,
      roughness: 1,
      metalness: 1,
      clearcoat: style.clearcoat,
      clearcoatRoughness: 0.12,
      envMap,
      envMapIntensity: 1.2,
    });
    material.normalScale.set(0.8, 0.8);
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        uCell: { value: new THREE.Vector2(style.bay, style.floor) },
        uGrid: { value: new THREE.Vector2(grid, grid) },
        uBaseHeight: { value: baseHeight },
        uBaseGrid: { value: new THREE.Vector2(STOREFRONT_STYLE.bay, baseCols) },
        uBaseGlow: { value: 0.9 / style.glow },
        uGlassReflect: { value: 1.6 },
        uSkyReflect: { value: new THREE.Color(0.05, 0.075, 0.13) },
        tBaseMap: { value: base.albedo },
        tBaseSurface: { value: base.surface },
        tBaseEmissive: { value: base.emissive },
        tBaseNormal: { value: base.normal },
      });
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", `#include <common>\n${FACADE_VERTEX_PARS}`)
        .replace("#include <uv_vertex>", `#include <uv_vertex>\n${FACADE_VERTEX}`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${FACADE_FRAGMENT_PARS}`)
        .replace("#include <map_fragment>", FACADE_FRAGMENT_MAP)
        .replace(
          "#include <color_fragment>",
          "diffuseColor.rgb *= mix(vColor.rgb, mix(vec3(1.0), vColor.rgb, 0.4), glassMask);",
        )
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = roughness * facadeSurface.g;")
        .replace("#include <metalnessmap_fragment>", "float metalnessFactor = metalness * facadeSurface.b;")
        .replace(
          "#include <normal_fragment_maps>",
          "facadeNormal.xy *= normalScale; normal = normalize(tbn * facadeNormal);",
        )
        .replace(
          "#include <clearcoat_normal_fragment_begin>",
          "#ifdef USE_CLEARCOAT\nvec3 clearcoatNormal = normal;\n#endif",
        )
        .replace(
          "#include <emissivemap_fragment>",
          `totalEmissiveRadiance *= facadeEmissive;
          // Warm bounce from the street on the lower walls.
          totalEmissiveRadiance += diffuseColor.rgb * vec3(0.5, 0.3, 0.14) * (1.0 - smoothstep(0.0, 10.0, vFacadeInfo.z));`,
        )
        .replace(
          "#include <lights_physical_fragment>",
          "#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= glassMask;\n#endif",
        )
        .replace(
          "#include <lights_fragment_maps>",
          `#include <lights_fragment_maps>
          vec3 skyDir = transformDirectionByInverseViewMatrix(reflect(-geometryViewDir, normal), viewMatrix);
          float skyUp = smoothstep(-0.7, 0.3, skyDir.y);
          vec3 skyGlow = mix(vec3(0.035, 0.022, 0.014), uSkyReflect, skyUp);
          radiance = min(radiance, vec3(0.12)) * mix(0.6, uGlassReflect, glassMask) + skyGlow * glassMask * 2.0;
          #ifdef USE_CLEARCOAT
          clearcoatRadiance = min(clearcoatRadiance, vec3(0.12)) * uGlassReflect + skyGlow * 1.5;
          #endif`,
        )
        .replace(
          "#include <lights_fragment_end>",
          "#include <lights_fragment_end>\nreflectedLight.indirectSpecular = min(reflectedLight.indirectSpecular, vec3(0.16));\nclearcoatSpecularIndirect = min(clearcoatSpecularIndirect, vec3(0.1));",
        );
    };
    material.customProgramCacheKey = () => "city-facade";
    materials.push(material);
    return material;
  };

  // ---- Layout ----
  const random = mulberry32(1924);
  const range = (a: number, b: number): number => a + random() * (b - a);
  const masses: Mass[] = [];
  const boxes: Prop[] = [];
  const cylinders: Prop[] = [];
  const tanks: Prop[] = [];
  const lights: Prop[] = [];

  const prop = (
    list: Prop[],
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: [number, number, number],
    rot = 0,
  ): void => {
    list.push({ x, y: y + h / 2, z, w, h, d, color, rot });
  };

  const grey = (v: number): [number, number, number] => [v, v, v * 1.08];

  const parapet = (m: Mass, height: number, color: [number, number, number]): void => {
    const t = 0.1;
    const top = m.y + m.h;
    prop(boxes, m.x, top, m.z + m.d / 2 - t / 2, m.w, height, t, color);
    prop(boxes, m.x, top, m.z - m.d / 2 + t / 2, m.w, height, t, color);
    prop(boxes, m.x + m.w / 2 - t / 2, top, m.z, t, height, m.d - t * 2, color);
    prop(boxes, m.x - m.w / 2 + t / 2, top, m.z, t, height, m.d - t * 2, color);
  };

  const cornice = (m: Mass, y: number, out: number, h: number, color: [number, number, number]): void => {
    prop(boxes, m.x, y - h, m.z, m.w + out * 2, h, m.d + out * 2, color);
  };

  const roofClutter = (m: Mass, masonry: boolean): void => {
    const top = m.y + m.h;
    const spanX = m.w / 2 - 0.55;
    const spanZ = m.d / 2 - 0.55;
    if (spanX < 0.3 || spanZ < 0.3) return;
    const sx = random() < 0.5 ? -1 : 1;
    const sz = random() < 0.5 ? -1 : 1;
    // Stair and lift bulkhead.
    prop(boxes, m.x + sx * spanX * 0.6, top, m.z + sz * spanZ * 0.6, range(0.6, 0.95), range(0.5, 0.8), range(0.6, 0.9), grey(range(0.13, 0.19)));
    if (masonry && random() < 0.45) {
      const s = range(1.0, 1.3);
      prop(tanks, m.x - sx * spanX * 0.6, top, m.z - sz * spanZ * 0.5, s, s, s, [range(0.8, 1.1), range(0.8, 1), 0.9], range(0, 3));
    } else {
      // Plant room or cooling units.
      prop(boxes, m.x - sx * spanX * 0.5, top, m.z - sz * spanZ * 0.5, range(0.7, 1.1), range(0.35, 0.6), range(0.5, 0.8), grey(range(0.15, 0.22)));
      prop(cylinders, m.x - sx * spanX * 0.5, top + 0.3, m.z - sz * spanZ * 0.5, 0.4, 0.4, 0.4, grey(0.12));
    }
    const units = 1 + Math.floor(random() * 3);
    for (let i = 0; i < units; i += 1) {
      prop(
        boxes,
        m.x - sx * spanX * (0.9 - i * 0.45),
        top,
        m.z + sz * spanZ * 0.9,
        range(0.25, 0.4),
        range(0.18, 0.3),
        range(0.25, 0.4),
        grey(range(0.16, 0.24)),
      );
    }
    // Duct run and vents.
    prop(boxes, m.x + sx * spanX * 0.7, top, m.z - sz * spanZ * 0.6, 0.14, 0.14, spanZ * 0.9, grey(0.28));
    prop(cylinders, m.x + sx * spanX * 0.2, top, m.z - sz * spanZ, 0.16, range(0.3, 0.5), 0.16, grey(0.25));
    if (top > 22) {
      const mast = range(1.5, 3.5);
      prop(cylinders, m.x, top, m.z, 0.07, mast, 0.07, grey(0.3));
      prop(lights, m.x, top + mast, m.z, 0.28, 0.28, 0.28, [4.2, 0.1, 0.06]);
    }
  };

  const addBuilding = (x: number, z: number, w: number, d: number, h: number, style: number): void => {
    const masonry = style <= DECO;
    const value = range(0.78, 1.18);
    const warmth = range(-0.08, 0.08);
    const shared = {
      style,
      tint: [value * (1 + warmth), value, value * (1 - warmth)] as [number, number, number],
      offset: [Math.floor(random() * grid), Math.floor(random() * grid)] as [number, number],
      glow: range(0.7, 1.25),
    };
    const trimColor: [number, number, number] = masonry ? [0.2 * value, 0.19 * value, 0.18 * value] : grey(0.12 * value);
    const mass = (mx: number, y: number, mz: number, mw: number, mh: number, md: number): Mass => {
      const m = { ...shared, x: mx, y, z: mz, w: mw, h: mh, d: md };
      masses.push(m);
      if (y === 0) cornice(m, baseHeight + 0.08, 0.06, 0.16, trimColor);
      return m;
    };
    const finish = (m: Mass, clutter = true): void => {
      parapet(m, masonry ? 0.24 : 0.16, trimColor);
      if (masonry) cornice(m, m.y + m.h - 0.02, 0.07, 0.14, trimColor);
      if (clutter) roofClutter(m, masonry);
    };

    const roll = random();
    if (h > 16 && roll < (masonry ? 0.6 : 0.3)) {
      // Stepped tower.
      const tiers = h > 24 ? 3 : 2;
      const shares = tiers === 3 ? [0.55, 0.3, 0.15] : [0.72, 0.28];
      let y = 0;
      let tw = w;
      let td = d;
      let last: Mass | null = null;
      for (const share of shares) {
        if (last) finish(last, false);
        last = mass(x, y, z, tw, h * share, td);
        y += h * share;
        tw *= range(0.7, 0.8);
        td *= range(0.7, 0.8);
      }
      if (last) finish(last);
    } else if (roll > 0.72 && w > 2.8 && d > 2.8) {
      // L-shaped plan, with the wing a little lower than the main bar.
      const sx = random() < 0.5 ? -1 : 1;
      const sz = random() < 0.5 ? -1 : 1;
      const barD = d * range(0.45, 0.58);
      const wingW = w * range(0.42, 0.55);
      const wingD = d - barD;
      finish(mass(x, 0, z + sz * (d - barD) / 2, w, h, barD));
      finish(mass(x + sx * (w - wingW) / 2, 0, z - sz * (d - wingD) / 2, wingW, h * range(0.55, 0.9), wingD));
    } else if (!masonry && h > 14 && roll < 0.6) {
      // Podium with a slimmer slab above.
      const podium = range(3.5, 5.5);
      finish(mass(x, 0, z, w, podium, d), false);
      const slabW = w * range(0.62, 0.85);
      const slabD = d * range(0.6, 0.8);
      const slab = mass(x + range(-0.1, 0.1) * w, podium, z, slabW, h - podium, slabD);
      finish(slab);
      if (style === GLASS && random() < 0.6) {
        prop(boxes, slab.x, h, slab.z, slabW * 0.7, 0.9, slabD * 0.7, grey(0.1));
      }
    } else if (masonry && h > 12 && roll > 0.6) {
      // Single setback on the street side.
      const lower = h * 0.7;
      finish(mass(x, 0, z, w, lower, d), false);
      finish(mass(x, lower, z - d * 0.12, w, h - lower, d * 0.76));
    } else {
      finish(mass(x, 0, z, w, h, d));
    }
  };

  const landmarks: Array<[number, number, number]> = [
    [0, -14, 5],
    [12, -18, 4.5],
    [-14, -8, 4.5],
  ];

  // Lots sit either side of a central avenue, with a cross street every few rows.
  const pitchX = 4.6;
  const pitchZ = 4.6;
  for (let side = -1; side <= 1; side += 2) {
    for (let col = 0; col < (side > 0 ? 13 : 10); col += 1) {
      for (let row = 0; row < 27; row += 1) {
        const avenue = Math.floor(col / 5) * 1.6;
        const cross = Math.floor(row / 4) * 1.4;
        const x = side * (5.8 + col * pitchX + avenue);
        const z = 42 - row * pitchZ - cross;
        if (landmarks.some(([lx, lz, r]) => Math.abs(x - lx) < r && Math.abs(z - lz) < r)) continue;
        if (random() < 0.06) continue;
        const downtown = Math.max(0, 1 - Math.hypot(x * 0.8, (z + 14) * 0.8) / 46);
        const n = fbm(x * 0.08, z * 0.08);
        const ridge = fbm(x * 0.035 + 12, z * 0.04);
        let h = 5 + random() * 6 + downtown * (8 + n * 26) + n * 6 + ridge * 6;
        if (random() < 0.08 && z < 10) h += range(6, 12);
        h = Math.min(h, 36);
        // Keep the avenue flight clear so the camera goes around buildings.
        if (z > -10 && Math.abs(x) < 9) {
          const away = Math.max(0, Math.abs(x) - 4.2);
          h = Math.min(h, 9 + away * 2.2 + random() * 2);
        }
        const w = range(3.0, 4.1);
        const d = range(3.0, 4.1);
        const pick = random();
        let style: number;
        if (h > 20) style = pick < 0.35 ? GLASS : pick < 0.6 ? DECO : pick < 0.82 ? RIBBON : STONE;
        else style = pick < 0.34 ? BRICK : pick < 0.62 ? STONE : pick < 0.78 ? DECO : pick < 0.92 ? RIBBON : GLASS;
        addBuilding(x + range(-0.15, 0.15), z + range(-0.15, 0.15), w, d, h, style);
      }
    }
  }

  // ---- Landmarks ----
  const landmark = (style: number, tint: [number, number, number], glow: number) => {
    const offset: [number, number] = [Math.floor(random() * grid), Math.floor(random() * grid)];
    return (x: number, y: number, z: number, w: number, h: number, d: number): Mass => {
      const m: Mass = { x, y, z, w, h, d, style, tint, offset, glow };
      masses.push(m);
      return m;
    };
  };

  // Stepped limestone tower with a floodlit crown.
  const empire = landmark(DECO, [1.15, 1.1, 1.02], 1.2);
  const stoneTrim: [number, number, number] = [0.26, 0.24, 0.22];
  const empireTiers: Array<[number, number, number, number]> = [
    [0, 6, 6.4, 6.4],
    [6, 22, 4.8, 4.2],
    [28, 8, 3.8, 3.4],
    [36, 5, 2.9, 2.7],
    [41, 4, 2.0, 2.0],
  ];
  for (const [y, h, w, d] of empireTiers) {
    const m = empire(0, y, -14, w, h, d);
    cornice(m, y + h, 0.08, 0.16, stoneTrim);
    parapet(m, 0.2, stoneTrim);
  }
  for (let i = -1; i <= 1; i += 1) {
    prop(lights, i * 0.9, 41.2, -14 + 1.02, 0.12, 3.6, 0.05, [1.0, 0.72, 0.42]);
    prop(lights, i * 0.9, 41.2, -14 - 1.02, 0.12, 3.6, 0.05, [1.0, 0.72, 0.42]);
    prop(lights, 1.02, 41.2, -14 + i * 0.9, 0.05, 3.6, 0.12, [1.0, 0.72, 0.42]);
    prop(lights, -1.02, 41.2, -14 + i * 0.9, 0.05, 3.6, 0.12, [1.0, 0.72, 0.42]);
  }
  prop(cylinders, 0, 45, -14, 1.5, 3, 1.5, [0.4, 0.36, 0.3]);
  prop(cylinders, 0, 48, -14, 1.0, 2.2, 1.0, [0.4, 0.36, 0.3]);
  prop(cylinders, 0, 50.2, -14, 0.5, 2, 0.5, grey(0.4));
  prop(cylinders, 0, 52.2, -14, 0.16, 6, 0.16, grey(0.45));
  prop(lights, 0, 58.2, -14, 0.38, 0.38, 0.38, [4.4, 0.1, 0.06]);

  // Art deco tower with a tiered steel crown.
  const chrysler = landmark(STONE, [1.0, 1.02, 1.08], 1.1);
  const chryslerTiers: Array<[number, number, number]> = [
    [0, 12, 5.4],
    [12, 8, 4.4],
    [20, 18, 3.3],
    [38, 3, 2.7],
  ];
  for (const [y, h, w] of chryslerTiers) {
    const m = chrysler(12, y, -18, w, h, w);
    cornice(m, y + h, 0.06, 0.14, stoneTrim);
  }
  const steel = standard({ color: "#c4ccd8", metalness: 0.8, roughness: 0.3, emissive: "#8a96aa", emissiveIntensity: 0.2 });
  const addMesh = (geometry: Three.BufferGeometry, material: Three.Material, x: number, y: number, z: number): Three.Mesh => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    geometries.push(geometry);
    return mesh;
  };
  let crownY = 41;
  for (let i = 0; i < 5; i += 1) {
    const r = 1.75 - i * 0.3;
    const tierH = 1.5 - i * 0.12;
    const tier = addMesh(new THREE.CylinderGeometry(r * 0.72, r, tierH, 4), steel, 12, crownY + tierH / 2, -18);
    tier.rotation.y = Math.PI / 4;
    const face = r * 0.66;
    for (let k = -1; k <= 1; k += 1) {
      const o = k * face * 0.5;
      const glow: [number, number, number] = [1.8, 1.6, 1.3];
      prop(lights, 12 + o, crownY + 0.3, -18 + face, 0.14, 0.3, 0.14, glow);
      prop(lights, 12 + face, crownY + 0.3, -18 + o, 0.14, 0.3, 0.14, glow);
      prop(lights, 12 - face, crownY + 0.3, -18 + o, 0.14, 0.3, 0.14, glow);
    }
    crownY += tierH;
  }
  addMesh(new THREE.ConeGeometry(0.4, 6, 8), steel, 12, crownY + 3, -18);
  prop(lights, 12, crownY + 6.2, -18, 0.32, 0.32, 0.32, [4.2, 0.1, 0.06]);

  // Glass tower with a tapered top and spire.
  const modern = landmark(GLASS, [0.95, 1.05, 1.2], 1.1);
  modern(-14, 0, -8, 5, 6, 5);
  modern(-14, 6, -8, 4.6, 22, 4.6);
  modern(-14, 28, -8, 4.0, 10, 4.0);
  modern(-14, 38, -8, 3.4, 6, 3.4);
  prop(lights, -14, 44, -8, 3.45, 0.15, 3.45, [0.5, 0.7, 1.1]);
  prop(cylinders, -14, 44, -8, 1.6, 0.8, 1.6, grey(0.2));
  prop(cylinders, -14, 44.8, -8, 0.18, 8, 0.18, grey(0.45));
  prop(lights, -14, 52.8, -8, 0.34, 0.34, 0.34, [4.2, 0.1, 0.06]);

  // Street lamps along the central avenue.
  for (let z = 46; z > -56; z -= 4) {
    if (Math.abs(z + 14) < 5) continue;
    for (const side of [-1, 1]) {
      prop(cylinders, side * 3.3, 0, z, 0.06, 1.6, 0.06, grey(0.1));
      prop(lights, side * 3.15, 1.55, z, 0.3, 0.08, 0.14, [2.4, 1.5, 0.7]);
    }
  }

  // East River, Manhattan Bridge, harbour, and the Statue of Liberty.
  const masonry = standard({ color: "#8a8176", roughness: 0.82, metalness: 0.04 });
  const pedestalLit = standard({
    color: "#9a8d7c",
    roughness: 0.7,
    metalness: 0.04,
    emissive: "#a87438",
    emissiveIntensity: 0.85,
  });
  const bridgeSteel = standard({ color: "#2c333c", metalness: 0.62, roughness: 0.38 });
  const copper = new THREE.MeshStandardMaterial({
    color: "#78d0b4",
    metalness: 0.18,
    roughness: 0.36,
    emissive: "#3a8f74",
    emissiveIntensity: 0.72,
    envMap,
    envMapIntensity: 0.55,
    side: THREE.DoubleSide,
  });
  materials.push(copper);
  const torchGold = new THREE.MeshBasicMaterial({ color: "#ffe09a" });
  materials.push(torchGold);
  const floodMaterial = new THREE.MeshBasicMaterial({
    color: "#b7f0dc",
    transparent: true,
    opacity: 0.1,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  materials.push(floodMaterial);

  const bridgeZ = -22;
  const manhattanX = 72;
  const brooklynX = 108;
  const deckY = 5.2;
  const towerTop = 18;
  for (const x of [manhattanX, brooklynX]) {
    addMesh(new THREE.BoxGeometry(2.2, towerTop, 2.4), masonry, x, towerTop / 2, bridgeZ - 3.4);
    addMesh(new THREE.BoxGeometry(2.2, towerTop, 2.4), masonry, x, towerTop / 2, bridgeZ + 3.4);
    addMesh(new THREE.BoxGeometry(2.6, 2.2, 9.4), masonry, x, towerTop - 1.2, bridgeZ);
    addMesh(new THREE.BoxGeometry(1.6, 7.2, 3.2), masonry, x, 8.4, bridgeZ);
  }
  addMesh(new THREE.BoxGeometry(brooklynX - manhattanX + 10, 0.7, 6.4), bridgeSteel, (manhattanX + brooklynX) / 2, deckY, bridgeZ);
  const cablePoints = (side: number): Three.Vector3[] => {
    const points: Three.Vector3[] = [];
    for (let i = 0; i <= 16; i += 1) {
      const t = i / 16;
      const x = manhattanX + (brooklynX - manhattanX) * t;
      const y = 8.4 + (towerTop - 1.4 - 8.4) * (2 * t - 1) * (2 * t - 1);
      points.push(new THREE.Vector3(x, y, bridgeZ + side * 2.6));
    }
    return points;
  };
  for (const side of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3(cablePoints(side));
    const cable = addMesh(new THREE.TubeGeometry(curve, 32, 0.09, 5, false), bridgeSteel, 0, 0, 0);
    cable.castShadow = false;
    for (let i = 1; i < 12; i += 1) {
      const t = i / 12;
      const x = manhattanX + (brooklynX - manhattanX) * t;
      const y = 8.4 + (towerTop - 1.4 - 8.4) * (2 * t - 1) * (2 * t - 1);
      const hangerH = Math.max(0.4, y - deckY);
      addMesh(new THREE.CylinderGeometry(0.04, 0.04, hangerH, 5), bridgeSteel, x, deckY + hangerH / 2, bridgeZ + side * 2.6);
    }
    for (let i = 0; i <= 28; i += 1) {
      const t = i / 28;
      const x = manhattanX + (brooklynX - manhattanX) * t;
      const y = 8.4 + (towerTop - 1.4 - 8.4) * (2 * t - 1) * (2 * t - 1);
      prop(lights, x, y, bridgeZ + side * 2.6, 0.13, 0.13, 0.13, [2.8, 2.0, 0.95]);
    }
  }
  for (let x = manhattanX - 2; x <= brooklynX + 2; x += 2.4) {
    prop(lights, x, deckY + 0.5, bridgeZ + 2.8, 0.16, 0.1, 0.16, [2.5, 1.75, 0.88]);
    prop(lights, x, deckY + 0.5, bridgeZ - 2.8, 0.16, 0.1, 0.16, [2.5, 1.75, 0.88]);
  }
  const towerWash = new THREE.MeshBasicMaterial({
    color: "#d8b07a",
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  materials.push(towerWash);
  for (const x of [manhattanX, brooklynX]) {
    const wash = addMesh(new THREE.PlaneGeometry(4.2, 10), towerWash, x, 6.2, bridgeZ + 5.1);
    wash.castShadow = false;
  }
  for (let i = 0; i < 8; i += 1) {
    const x = 118 + (i % 4) * 5.2;
    const z = -30 + Math.floor(i / 4) * 10;
    addMesh(new THREE.BoxGeometry(4.2, 6 + (i % 3) * 2, 4.4), masonry, x, 3 + (i % 3), z);
  }

  const libertyX = -26;
  const libertyZ = 100;
  const pedestalTop = 8.2;
  addMesh(new THREE.CylinderGeometry(10.2, 11.6, 1.4, 20), masonry, libertyX, 0.5, libertyZ);
  addMesh(new THREE.BoxGeometry(5.6, 7.4, 5.6), pedestalLit, libertyX, 4.5, libertyZ);
  for (let i = 0; i < 4; i += 1) {
    const flood = addMesh(new THREE.ConeGeometry(2.2, 10, 12, 1, true), floodMaterial, libertyX, pedestalTop + 4.8, libertyZ);
    flood.rotation.z = (i - 1.5) * 0.2;
    flood.rotation.y = i * 0.7;
    flood.castShadow = false;
    const angle = (i / 4) * Math.PI * 2 + 0.4;
    prop(lights, libertyX + Math.cos(angle) * 3.4, 0.2, libertyZ + Math.sin(angle) * 3.4, 0.28, 0.12, 0.28, [1.6, 1.85, 1.55]);
  }
  let torchY = pedestalTop + 14.4;
  let torchX = libertyX + 1.15;
  let torchZ = libertyZ;
  const statueGltf = await statueLoad;
  if (statueGltf) {
    const statue = statueGltf.scene;
    statue.rotation.y = Math.PI;
    statue.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      child.material = copper;
      child.castShadow = true;
      child.receiveShadow = true;
      geometries.push(child.geometry);
    });
    statue.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(statue);
    const size = bounds.getSize(new THREE.Vector3());
    const targetHeight = 15.6;
    statue.scale.setScalar(targetHeight / Math.max(size.y, 0.001));
    statue.updateMatrixWorld(true);
    const fitted = new THREE.Box3().setFromObject(statue);
    const center = fitted.getCenter(new THREE.Vector3());
    statue.position.x += libertyX - center.x;
    statue.position.y += pedestalTop - fitted.min.y;
    statue.position.z += libertyZ - center.z;
    scene.add(statue);
    statue.updateMatrixWorld(true);
    const vertex = new THREE.Vector3();
    let highest = -Infinity;
    statue.traverse((child) => {
      if (!(child instanceof THREE.Mesh)) return;
      const positions = child.geometry.getAttribute("position");
      for (let i = 0; i < positions.count; i += 1) {
        vertex.fromBufferAttribute(positions, i).applyMatrix4(child.matrixWorld);
        if (vertex.y > highest) {
          highest = vertex.y;
          torchX = vertex.x;
          torchY = vertex.y;
          torchZ = vertex.z;
        }
      }
    });
  }
  const torch = addMesh(new THREE.SphereGeometry(0.38, 12, 10), torchGold, torchX, torchY + 0.12, torchZ);
  torch.castShadow = false;
  const torchHaloMaterial = new THREE.MeshBasicMaterial({
    color: "#ffcc66",
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  materials.push(torchHaloMaterial);
  const torchHalo = addMesh(new THREE.SphereGeometry(0.78, 12, 10), torchHaloMaterial, torchX, torchY + 0.12, torchZ);
  torchHalo.castShadow = false;

  const trafficCount = 10;
  const trafficMaterial = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  materials.push(trafficMaterial);
  const traffic = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.12, 0.22), trafficMaterial, trafficCount);
  traffic.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const trafficColor = new THREE.Color();
  for (let i = 0; i < trafficCount; i += 1) {
    traffic.setColorAt(i, trafficColor.set(i % 2 === 0 ? "#fff1c8" : "#ff5a42"));
  }
  if (traffic.instanceColor) traffic.instanceColor.needsUpdate = true;
  scene.add(traffic);
  geometries.push(traffic, traffic.geometry);
  const trafficMatrix = new THREE.Matrix4();
  const trafficPos = new THREE.Vector3();
  const trafficQuat = new THREE.Quaternion();
  const trafficScale = new THREE.Vector3(1, 1, 1);
  const updateTraffic = (time: number): void => {
    for (let i = 0; i < trafficCount; i += 1) {
      const dir = i % 2 === 0 ? 1 : -1;
      const lane = i % 2 === 0 ? 1.1 : -1.1;
      const speed = 6 + (i % 4);
      const span = brooklynX - manhattanX + 8;
      const x = manhattanX - 4 + ((time * speed * dir + i * 4.2) % span + span) % span;
      trafficPos.set(x, deckY + 0.55, bridgeZ + lane);
      trafficMatrix.compose(trafficPos, trafficQuat, trafficScale);
      traffic.setMatrixAt(i, trafficMatrix);
    }
    traffic.instanceMatrix.needsUpdate = true;
  };
  updateTraffic(0);

  // ---- Instancing ----
  const matrix = new THREE.Matrix4();
  const quaternion = new THREE.Quaternion();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const color = new THREE.Color();
  const place = (mesh: Three.InstancedMesh, i: number, p: { x: number; y: number; z: number; w: number; h: number; d: number }, rot = 0): void => {
    quaternion.setFromAxisAngle(up, rot);
    matrix.compose(position.set(p.x, p.y, p.z), quaternion, scale.set(p.w, p.h, p.d));
    mesh.setMatrixAt(i, matrix);
  };
  const commit = (mesh: Three.InstancedMesh, shadows = true): void => {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = shadows;
    mesh.receiveShadow = shadows;
    mesh.computeBoundingSphere();
    scene.add(mesh);
    geometries.push(mesh, mesh.geometry);
  };

  // Box with its four walls in group 0 and the roof in group 1.
  const box = new THREE.BoxGeometry(1, 1, 1);
  const boxIndex = Array.from(box.index?.array ?? []);
  const face = (f: number): number[] => boxIndex.slice(f * 6, f * 6 + 6);
  const massGeometry = new THREE.BufferGeometry();
  massGeometry.setAttribute("position", box.getAttribute("position"));
  massGeometry.setAttribute("normal", box.getAttribute("normal"));
  massGeometry.setAttribute("uv", box.getAttribute("uv"));
  massGeometry.setIndex([...face(0), ...face(1), ...face(4), ...face(5), ...face(2)]);
  massGeometry.addGroup(0, 24, 0);
  massGeometry.addGroup(24, 6, 1);

  const roofMaterial = standard({
    color: "#3a3c42",
    roughness: 0.92,
    metalness: 0,
    map: noiseTexture(19, 0.55, 1, 1),
  });

  FACADE_STYLES.forEach((style, styleIndex) => {
    const items = masses.filter((m) => m.style === styleIndex);
    if (items.length === 0) return;
    const geometry = massGeometry.clone();
    const data = new Float32Array(items.length * 4);
    const mesh = new THREE.InstancedMesh(geometry, [makeFacadeMaterial(style), roofMaterial], items.length);
    items.forEach((m, i) => {
      place(mesh, i, { ...m, y: m.y + m.h / 2 });
      mesh.setColorAt(i, color.setRGB(m.tint[0], m.tint[1], m.tint[2]));
      data.set([m.offset[0], m.offset[1], m.glow, m.y === 0 ? 1 : 0], i * 4);
    });
    geometry.setAttribute("aFacade", new THREE.InstancedBufferAttribute(data, 4));
    commit(mesh);
  });

  const addProps = (list: Prop[], geometry: Three.BufferGeometry, material: Three.Material, shadows = true): void => {
    if (list.length === 0) return;
    const mesh = new THREE.InstancedMesh(geometry, material, list.length);
    list.forEach((p, i) => {
      place(mesh, i, p, p.rot ?? 0);
      mesh.setColorAt(i, color.setRGB(p.color[0], p.color[1], p.color[2]));
    });
    commit(mesh, shadows);
  };

  // Wooden rooftop water tank on steel legs, built with its base at y = -0.5.
  const tankParts: Three.BufferGeometry[] = [];
  const tankPart = (geometry: Three.BufferGeometry, x: number, y: number, z: number, hex: string): void => {
    geometry.translate(x, y - 0.5, z);
    const c = new THREE.Color(hex);
    const count = geometry.getAttribute("position").count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) colors.set([c.r, c.g, c.b], i * 3);
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    tankParts.push(geometry);
  };
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    tankPart(new THREE.BoxGeometry(0.05, 0.45, 0.05), lx * 0.22, 0.225, lz * 0.22, "#2a2a2e");
  }
  tankPart(new THREE.BoxGeometry(0.62, 0.05, 0.62), 0, 0.46, 0, "#2a2a2e");
  tankPart(new THREE.CylinderGeometry(0.3, 0.34, 0.62, 12), 0, 0.79, 0, "#6e5440");
  tankPart(new THREE.CylinderGeometry(0.335, 0.34, 0.03, 12), 0, 0.62, 0, "#2a2a2e");
  tankPart(new THREE.CylinderGeometry(0.315, 0.32, 0.03, 12), 0, 0.95, 0, "#2a2a2e");
  tankPart(new THREE.ConeGeometry(0.33, 0.26, 12), 0, 1.23, 0, "#3c3632");
  const tankGeometry = mergeGeometries(tankParts);
  tankParts.forEach((g) => g.dispose());

  const propMaterial = standard({ color: "#ffffff", roughness: 0.8, metalness: 0.1 });
  addProps(boxes, box, propMaterial);
  addProps(cylinders, new THREE.CylinderGeometry(0.5, 0.5, 1, 10), propMaterial);
  addProps(tanks, tankGeometry, standard({ vertexColors: true, roughness: 0.85 }));
  const lightMaterial = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  materials.push(lightMaterial);
  addProps(lights, box.clone(), lightMaterial, false);

  const volumeMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color("#ffbf78") },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vWorld;
      uniform vec3 uColor;
      uniform float uTime;
      void main() {
        float shaft = smoothstep(0.0, 0.18, vUv.x) * smoothstep(1.0, 0.82, vUv.x);
        float rise = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.35, 1.0, vUv.y));
        float pulse = 0.82 + 0.18 * sin(uTime * 0.7 + vWorld.x);
        float alpha = shaft * rise * 0.1 * pulse;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
  materials.push(volumeMaterial);

  const glowMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color("#ffc98a") },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform vec3 uColor;
      void main() {
        float d = distance(vUv, vec2(0.5));
        float alpha = smoothstep(0.5, 0.08, d) * 0.12;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
  materials.push(glowMaterial);

  const volumeSpots: Array<[number, number, number, number]> = [
    [0, 28, -14, 22],
    [12, 26, -18, 18],
    [-14, 24, -8, 18],
  ];
  const volumeMeshes: Three.Mesh[] = [];
  volumeSpots.forEach(([x, y, z, height]) => {
    const volume = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 2.4, height, 12, 1, true), volumeMaterial);
    volume.position.set(x, y, z);
    scene.add(volume);
    geometries.push(volume.geometry);
    volumeMeshes.push(volume);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 5.2), glowMaterial);
    glow.position.set(x, Math.max(4, y - height * 0.45), z + 0.2);
    glow.lookAt(camera.position);
    scene.add(glow);
    geometries.push(glow.geometry);
    volumeMeshes.push(glow);
  });

  const depthTarget = new THREE.WebGLRenderTarget(1, 1, {
    depthTexture: new THREE.DepthTexture(1, 1),
  });
  const depthMaterial = new THREE.MeshDepthMaterial();
  materials.push(depthMaterial);
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  const ssaoPass = new ShaderPass(SSAO_SHADER);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.52, 0.84);
  const outputPass = new OutputPass();
  composer.addPass(renderPass);
  if (!compact) composer.addPass(ssaoPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);
  const fxaaPass = new ShaderPass(FXAAShader);
  composer.addPass(fxaaPass);

  const pointer = { x: 0, y: 0 };
  const smoothPointer = { x: 0, y: 0 };
  let frame = 0;
  let dead = false;
  let visible = true;
  let pageVisible = document.visibilityState === "visible";
  const startTime = performance.now();

  const resize = (): void => {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, compact ? 1.25 : 1.6);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(ratio);
    composer.setSize(width, height);
    depthTarget.setSize(Math.max(1, Math.floor((width * ratio) / 2)), Math.max(1, Math.floor((height * ratio) / 2)));
    fxaaPass.material.uniforms.resolution.value.set(1 / (width * ratio), 1 / (height * ratio));
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
    ssaoPass.uniforms.tDepth.value = depthTarget.depthTexture;
    ssaoPass.uniforms.resolution.value = [width * ratio, height * ratio];
    ssaoPass.uniforms.cameraNear.value = camera.near;
    ssaoPass.uniforms.cameraFar.value = camera.far;
  };

  const pageProgress = (): number => {
    const travel = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    return Math.min(1, Math.max(0, window.scrollY / travel));
  };

  const render = (force = false): void => {
    if (dead) return;
    if (!force && (!visible || !pageVisible)) return;
    const progress = options.reducedMotion() ? 0 : pageProgress();
    const pose = samplePath(progress);
    const drift = options.reducedMotion() ? 0 : 1;
    smoothPointer.x = lerp(smoothPointer.x, pointer.x, 0.06);
    smoothPointer.y = lerp(smoothPointer.y, pointer.y, 0.06);
    camera.position.set(
      pose.position[0] + smoothPointer.x * 3.2 * drift,
      pose.position[1] + smoothPointer.y * 1.4 * drift,
      pose.position[2],
    );
    look.set(
      pose.target[0] + smoothPointer.x * 1.6 * drift,
      pose.target[1] + smoothPointer.y * 0.8 * drift,
      pose.target[2],
    );
    camera.lookAt(look);
    options.onFrame?.(progress, camera.position.y);
    volumeMeshes.forEach((mesh) => {
      if (mesh.geometry.type === "PlaneGeometry") mesh.lookAt(camera.position);
    });
    const elapsed = options.reducedMotion() ? 0 : (performance.now() - startTime) / 1000;
    volumeMaterial.uniforms.uTime.value = elapsed;
    skyMaterial.uniforms.uTime.value = elapsed;
    const waterUniforms = (riverReflector.material as Three.ShaderMaterial).uniforms;
    if (waterUniforms.uTime) waterUniforms.uTime.value = elapsed;
    updateTraffic(elapsed);
    if (!compact) {
      riverReflector.visible = false;
      sky.visible = false;
      volumeMeshes.forEach((mesh) => {
        mesh.visible = false;
      });
      scene.overrideMaterial = depthMaterial;
      renderer.setRenderTarget(depthTarget);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      scene.overrideMaterial = null;
      riverReflector.visible = true;
      sky.visible = true;
      volumeMeshes.forEach((mesh) => {
        mesh.visible = true;
      });
    }
    composer.render();
  };

  const loop = (): void => {
    if (dead) return;
    frame = requestAnimationFrame(loop);
    render();
  };

  const onPointer = (event: PointerEvent): void => {
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -((event.clientY / window.innerHeight) * 2 - 1);
  };

  const onVisibility = (): void => {
    pageVisible = document.visibilityState === "visible";
    if (pageVisible) render(true);
  };

  const onResize = (): void => {
    resize();
    render(true);
  };

  resize();
  renderer.shadowMap.needsUpdate = true;
  render(true);
  loop();
  window.addEventListener("resize", onResize);
  window.addEventListener("pointermove", onPointer);
  document.addEventListener("visibilitychange", onVisibility);

  return {
    destroy: () => {
      dead = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisibility);
      textures.forEach((texture) => texture.dispose());
      materials.forEach((material) => material.dispose());
      geometries.forEach((geometry) => geometry.dispose());
      riverReflector.dispose();
      depthTarget.dispose();
      composer.dispose();
      envMap?.dispose();
      hdriMap?.dispose();
      renderer.dispose();
    },
  };
}
