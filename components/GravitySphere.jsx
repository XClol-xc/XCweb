'use client';

import { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, extend, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import * as THREE from 'three';

// Регистрируем OrbitControls как JSX-тег <orbitControls /> — пакет
// @react-three/drei не подключён, контролы берём прямо из three.js.
extend({ OrbitControls });

/* ---------------------------------------------------------------------- */
/*  Процедурная equirectangular-текстура окружения (звёзды + туманность).  */
/*  Именно её "гнёт" сфера своим шейдером — так возникает иллюзия, что     */
/*  объект искажает пространство вокруг себя.                             */
/* ---------------------------------------------------------------------- */
function makeEnvironmentTexture() {
  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#060409');
  bg.addColorStop(0.5, '#0a0713');
  bg.addColorStop(1, '#030203');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // мягкие цветные пятна — тон в тон акцентным цветам сайта
  const blobs = [
    { x: 0.16, y: 0.32, r: 260, color: 'rgba(125,211,252,0.22)' },
    { x: 0.82, y: 0.6, r: 300, color: 'rgba(167,139,250,0.24)' },
    { x: 0.5, y: 0.12, r: 200, color: 'rgba(255,255,255,0.05)' },
  ];
  blobs.forEach((b) => {
    const grad = ctx.createRadialGradient(b.x * width, b.y * height, 0, b.x * width, b.y * height, b.r);
    grad.addColorStop(0, b.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  });

  // звёзды разного размера/яркости
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * width;
    const y = Math.random() * height;
    const r = Math.random() * 1.3 + 0.2;
    const alpha = Math.random() * 0.8 + 0.2;
    ctx.beginPath();
    ctx.fillStyle = `rgba(255,255,255,${alpha})`;
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return new THREE.CanvasTexture(canvas);
}

/* ---------------------------------------------------------------------- */
/*  Фон сцены — большая перевёрнутая сфера с той же текстурой окружения,  */
/*  чтобы было видно, что именно гнёт сфера-аномалия в центре.            */
/* ---------------------------------------------------------------------- */
function Backdrop({ envMap }) {
  return (
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[40, 48, 32]} />
      <meshBasicMaterial map={envMap} side={THREE.BackSide} />
    </mesh>
  );
}

/* ---------------------------------------------------------------------- */
/*  Кастомный шейдер гравитационной аномалии:                             */
/*  — refract()/reflect() по геометрической нормали сэмплят текстуру      */
/*    окружения, реально "изгибая" то, что находится за сферой;           */
/*  — три разных индекса преломления на R/G/B дают хроматическую кайму,   */
/*    как в очень плотном стекле;                                        */
/*  — Fresnel добавляет светящийся край, как горизонт событий;            */
/*  — всё модулируется временем — сфера "дышит" и не выглядит статично.   */
/* ---------------------------------------------------------------------- */
const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uDistort;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  // Простой шумовой сдвиг поверхности — стекло не идеально гладкое
  float hash(vec3 p) {
    return fract(sin(dot(p, vec3(12.9898, 78.233, 45.164))) * 43758.5453);
  }

  void main() {
    vec3 pos = position;
    float n = hash(floor(pos * 6.0 + uTime * 0.6));
    pos += normal * n * 0.012 * uDistort;

    vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
    vNormal = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPosition.xyz);

    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

const fragmentShader = /* glsl */ `
  uniform sampler2D uEnvMap;
  uniform float uTime;
  uniform float uDistort;
  uniform vec3 uGlowColor;

  varying vec3 vNormal;
  varying vec3 vViewDir;

  const float PI = 3.14159265359;

  // направление в пространстве → UV на equirectangular-текстуре окружения
  vec2 dirToEquirectUV(vec3 dir) {
    float phi = atan(dir.z, dir.x);
    float theta = acos(clamp(dir.y, -1.0, 1.0));
    return vec2(phi / (2.0 * PI) + 0.5, theta / PI);
  }

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewDir);

    float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 2.6);

    // "гравитационное" преломление — разный индекс на канал даёт
    // хроматическую аберрацию по краю сферы
    float ior = 1.0 / (1.35 + sin(uTime * 0.4) * 0.05 * uDistort);
    vec3 refractR = refract(-viewDir, normal, ior * 0.985);
    vec3 refractG = refract(-viewDir, normal, ior);
    vec3 refractB = refract(-viewDir, normal, ior * 1.015);

    float r = texture2D(uEnvMap, dirToEquirectUV(refractR)).r;
    float g = texture2D(uEnvMap, dirToEquirectUV(refractG)).g;
    float b = texture2D(uEnvMap, dirToEquirectUV(refractB)).b;
    vec3 refracted = vec3(r, g, b);

    vec3 reflectDir = reflect(-viewDir, normal);
    vec3 reflected = texture2D(uEnvMap, dirToEquirectUV(reflectDir)).rgb;

    vec3 color = mix(refracted, reflected, fresnel * 0.6);

    // внутреннее свечение "энергии" аномалии — пульсирует во времени
    float pulse = 0.5 + 0.5 * sin(uTime * 0.8);
    color += uGlowColor * fresnel * (0.35 + pulse * 0.25);

    gl_FragColor = vec4(color, 1.0);
  }
`;

function GravityCore() {
  const meshRef = useRef(null);
  const materialRef = useRef(null);
  const envMap = useMemo(() => makeEnvironmentTexture(), []);

  useEffect(() => () => envMap.dispose(), [envMap]);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uDistort: { value: 1 },
      uEnvMap: { value: envMap },
      uGlowColor: { value: new THREE.Color('#a78bfa') },
    }),
    [envMap]
  );

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value = t;
      // интенсивность искажения тоже "дышит" — не выглядит статичной
      materialRef.current.uniforms.uDistort.value = 1 + Math.sin(t * 0.5) * 0.35;
    }
    if (meshRef.current) {
      // лёгкая пульсация радиуса
      const breathe = 1 + Math.sin(t * 0.6) * 0.02;
      meshRef.current.scale.setScalar(breathe);
      meshRef.current.rotation.y += 0.0009;
    }
  });

  return (
    <>
      <Backdrop envMap={envMap} />
      <mesh ref={meshRef}>
        <sphereGeometry args={[1.5, 128, 128]} />
        <shaderMaterial
          ref={materialRef}
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          uniforms={uniforms}
        />
      </mesh>
    </>
  );
}

/* ---------------------------------------------------------------------- */
/*  Свободная орбитальная камера — вращение мышью/пальцем на 360° и зум    */
/*  колесом мыши / щипком.                                                */
/* ---------------------------------------------------------------------- */
function Controls() {
  const { camera, gl } = useThree();
  const controlsRef = useRef(null);

  useEffect(() => () => controlsRef.current?.dispose(), []);
  useFrame(() => controlsRef.current?.update());

  return (
    <orbitControls
      ref={controlsRef}
      args={[camera, gl.domElement]}
      enableDamping
      dampingFactor={0.08}
      enablePan={false}
      rotateSpeed={0.6}
      zoomSpeed={0.7}
      minDistance={2.4}
      maxDistance={9}
      autoRotate
      autoRotateSpeed={0.5}
    />
  );
}

export default function GravitySphere({ className = '' }) {
  return (
    <div className={`touch-none ${className}`}>
      <Canvas camera={{ position: [0, 0.4, 4.2], fov: 45 }} gl={{ antialias: true }} dpr={[1, 1.8]}>
        <Suspense fallback={null}>
          <Controls />
          <GravityCore />
        </Suspense>
      </Canvas>
    </div>
  );
}
