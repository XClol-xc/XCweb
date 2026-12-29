'use client';

import { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, extend, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import * as THREE from 'three';

// Регистрируем OrbitControls как JSX-тег <orbitControls /> для R3F —
// пакет @react-three/drei не подключён, поэтому используем контролы прямо
// из three.js.
extend({ OrbitControls });

/* ---------------------------------------------------------------------- */
/*  Процедурные текстуры-свечения — без внешних файлов, рисуем на canvas   */
/* ---------------------------------------------------------------------- */
function makeGlowTexture(stops) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([offset, color]) => gradient.addColorStop(offset, color));
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function lerpColor(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

const DISK_COUNT = 5000;
const DISK_INNER = 1.2;
const DISK_OUTER = 4.6;
const STAR_COUNT = 2200;
const NEAR_STAR_COUNT = 260;

/* ---------------------------------------------------------------------- */
/*  Аккреционный диск: частицы с кеплеровской дифференциальной ротацией    */
/* ---------------------------------------------------------------------- */
function AccretionDisk() {
  const pointsRef = useRef(null);

  const glowTex = useMemo(
    () =>
      makeGlowTexture([
        [0, 'rgba(255,255,255,1)'],
        [0.35, 'rgba(255,214,150,0.85)'],
        [1, 'rgba(255,140,60,0)'],
      ]),
    []
  );

  const data = useMemo(() => {
    const positions = new Float32Array(DISK_COUNT * 3);
    const colors = new Float32Array(DISK_COUNT * 3);
    const radii = new Float32Array(DISK_COUNT);
    const angles = new Float32Array(DISK_COUNT);
    const speeds = new Float32Array(DISK_COUNT);
    const wobble = new Float32Array(DISK_COUNT);

    const hot = hexToRgb('#fff7e0');
    const mid = hexToRgb('#ffb24d');
    const cool = hexToRgb('#7a1f00');

    for (let i = 0; i < DISK_COUNT; i++) {
      const t = Math.pow(Math.random(), 0.55); // больше частиц у внутреннего края
      const r = DISK_INNER + t * (DISK_OUTER - DISK_INNER);
      const a = Math.random() * Math.PI * 2;

      radii[i] = r;
      angles[i] = a;
      speeds[i] = 0.5 / Math.sqrt(r); // ближе к центру — быстрее (по Кеплеру)
      wobble[i] = Math.random() * Math.PI * 2;

      positions[i * 3] = Math.cos(a) * r;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 0.05 * r;
      positions[i * 3 + 2] = Math.sin(a) * r;

      const heat = 1 - (r - DISK_INNER) / (DISK_OUTER - DISK_INNER);
      const c = heat > 0.55 ? lerpColor(mid, hot, (heat - 0.55) / 0.45) : lerpColor(cool, mid, heat / 0.55);
      colors[i * 3] = c[0];
      colors[i * 3 + 1] = c[1];
      colors[i * 3 + 2] = c[2];
    }

    return { positions, colors, radii, angles, speeds, wobble };
  }, []);

  useFrame((state) => {
    const posAttr = pointsRef.current.geometry.attributes.position;
    const t = state.clock.elapsedTime;

    for (let i = 0; i < DISK_COUNT; i++) {
      const r = data.radii[i];
      const a = data.angles[i] + t * data.speeds[i];
      posAttr.array[i * 3] = Math.cos(a) * r;
      posAttr.array[i * 3 + 1] = Math.sin(t * 0.5 + data.wobble[i]) * 0.045 * r;
      posAttr.array[i * 3 + 2] = Math.sin(a) * r;
    }
    posAttr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={DISK_COUNT} array={data.positions} itemSize={3} />
        <bufferAttribute attach="attributes-color" count={DISK_COUNT} array={data.colors} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial
        size={0.055}
        map={glowTex}
        vertexColors
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
      />
    </points>
  );
}

/* ---------------------------------------------------------------------- */
/*  Горизонт событий + мягкое свечение вокруг него                         */
/* ---------------------------------------------------------------------- */
function EventHorizon() {
  const haloTex = useMemo(
    () =>
      makeGlowTexture([
        [0, 'rgba(255,255,255,1)'],
        [0.3, 'rgba(255,225,170,0.7)'],
        [1, 'rgba(255,150,60,0)'],
      ]),
    []
  );

  return (
    <group>
      {/* чёрная сфера — сам горизонт событий, полностью поглощает свет */}
      <mesh>
        <sphereGeometry args={[1, 48, 48]} />
        <meshBasicMaterial color="#000000" />
      </mesh>
      {/* слои свечения вокруг горизонта — имитация яркого фотонного кольца */}
      <sprite scale={[3.6, 3.6, 1]}>
        <spriteMaterial map={haloTex} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <sprite scale={[1.9, 1.9, 1]}>
        <spriteMaterial map={haloTex} transparent depthWrite={false} blending={THREE.AdditiveBlending} opacity={0.9} />
      </sprite>
    </group>
  );
}

/* ---------------------------------------------------------------------- */
/*  Звёздное небо — глубокий фон из мелких далёких звёзд + слой близких    */
/*  и более крупных звёзд, чтобы сцена читалась как открытый космос, а не  */
/*  просто чёрный фон за диском.                                          */
/* ---------------------------------------------------------------------- */
function makeStarPositions(count, rMin, rMax) {
  const arr = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = rMin + Math.random() * (rMax - rMin);
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    arr[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    arr[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    arr[i * 3 + 2] = r * Math.cos(phi);
  }
  return arr;
}

function Starfield() {
  const farPositions = useMemo(() => makeStarPositions(STAR_COUNT, 20, 46), []);
  const nearPositions = useMemo(() => makeStarPositions(NEAR_STAR_COUNT, 10, 19), []);
  const farRef = useRef(null);
  const nearRef = useRef(null);

  // Едва заметное мерцание — звёзды не статичны, но и не отвлекают
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (farRef.current) farRef.current.material.opacity = 0.45 + Math.sin(t * 0.35) * 0.12;
    if (nearRef.current) nearRef.current.material.opacity = 0.7 + Math.sin(t * 0.5 + 1.2) * 0.15;
  });

  return (
    <group>
      <points ref={farRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={STAR_COUNT} array={farPositions} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial size={0.022} color="#ffffff" transparent opacity={0.5} sizeAttenuation depthWrite={false} />
      </points>
      <points ref={nearRef}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" count={NEAR_STAR_COUNT} array={nearPositions} itemSize={3} />
        </bufferGeometry>
        <pointsMaterial size={0.05} color="#cfe6ff" transparent opacity={0.75} sizeAttenuation depthWrite={false} />
      </points>
    </group>
  );
}

/* ---------------------------------------------------------------------- */
/*  Туманность — несколько мягких, едва заметных цветных пятен далеко на   */
/*  фоне, чтобы за диском ощущалось глубокое пространство, а не пустота.  */
/* ---------------------------------------------------------------------- */
function Nebula() {
  const tex = useMemo(
    () =>
      makeGlowTexture([
        [0, 'rgba(140,120,255,0.35)'],
        [0.5, 'rgba(90,70,180,0.12)'],
        [1, 'rgba(20,10,40,0)'],
      ]),
    []
  );
  const blobs = useMemo(
    () => [
      { pos: [-14, 5, -22], scale: 26, color: undefined },
      { pos: [16, -6, -26], scale: 22 },
      { pos: [-6, -10, -30], scale: 18 },
    ],
    []
  );
  return (
    <group>
      {blobs.map((b, i) => (
        <sprite key={i} position={b.pos} scale={[b.scale, b.scale, 1]}>
          <spriteMaterial map={tex} transparent depthWrite={false} opacity={0.5} blending={THREE.AdditiveBlending} />
        </sprite>
      ))}
    </group>
  );
}

/* ---------------------------------------------------------------------- */
/*  Свободная орбитальная камера — вращение мышью/пальцем на 360° вокруг    */
/*  чёрной дыры и зум колесом мыши / щипком на мобильных.                 */
/* ---------------------------------------------------------------------- */
function Controls() {
  const { camera, gl } = useThree();
  const controlsRef = useRef(null);

  useEffect(() => () => controlsRef.current?.dispose(), []);

  useFrame(() => {
    controlsRef.current?.update();
  });

  return (
    <orbitControls
      ref={controlsRef}
      args={[camera, gl.domElement]}
      enableDamping
      dampingFactor={0.08}
      enablePan={false}
      rotateSpeed={0.6}
      zoomSpeed={0.7}
      minDistance={2.6}
      maxDistance={17}
      minPolarAngle={0}
      maxPolarAngle={Math.PI}
      autoRotate
      autoRotateSpeed={0.35}
    />
  );
}

/* ---------------------------------------------------------------------- */
/*  Основной экспортируемый компонент                                      */
/* ---------------------------------------------------------------------- */
export default function Ton618({ className = '' }) {
  return (
    <div className={`touch-none ${className}`}>
      <Canvas camera={{ position: [0, 2.4, 7.5], fov: 45 }} gl={{ alpha: true, antialias: true }} dpr={[1, 1.8]}>
        <Suspense fallback={null}>
          <Controls />
          <Nebula />
          <Starfield />
          <EventHorizon />
          <AccretionDisk />
        </Suspense>
      </Canvas>
    </div>
  );
}
