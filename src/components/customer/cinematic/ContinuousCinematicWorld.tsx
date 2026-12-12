import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createRiceGrainGeometry, createPaddyHuskGeometry } from './riceGeometry';

interface ContinuousCinematicWorldProps {
  scrollProgress: number; // 0.0 (top) to 1.0 (transition to store)
  mousePos: { x: number; y: number };
}

export const ContinuousCinematicWorld: React.FC<ContinuousCinematicWorldProps> = ({
  scrollProgress,
  mousePos,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [webglSupported, setWebglSupported] = useState(true);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Check WebGL availability
    try {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
      if (!gl) {
        setWebglSupported(false);
        return;
      }
    } catch {
      setWebglSupported(false);
      return;
    }

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x061510, 0.04);

    const camera = new THREE.PerspectiveCamera(
      45,
      container.clientWidth / container.clientHeight,
      0.1,
      100,
    );
    camera.position.set(0, 0.4, 5.2);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    // --- 1. LIGHTING SYSTEM ---
    const ambientLight = new THREE.AmbientLight(0xfff5e6, 0.6);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffecd0, 2.2);
    keyLight.position.set(4, 5, 4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd97706, 2.8);
    rimLight.position.set(-5, 2, -3);
    scene.add(rimLight);

    const goldFill = new THREE.PointLight(0xf59e0b, 1.5, 12);
    goldFill.position.set(0, -1, 2);
    scene.add(goldFill);

    // --- 2. HERO TRANSLUCENT GRAIN & PEELING HUSK ---
    const grainGeom = createRiceGrainGeometry('high');
    const grainMat = new THREE.MeshPhysicalMaterial({
      color: 0xfffaf2,
      emissive: 0x241505,
      roughness: 0.22,
      metalness: 0.05,
      transmission: 0.35, // Natural pearlescent grain translucency
      thickness: 0.8,
      ior: 1.46,
      clearcoat: 0.25,
      clearcoatRoughness: 0.2,
    });

    const heroGrain = new THREE.Mesh(grainGeom, grainMat);
    heroGrain.scale.set(1.4, 1.4, 1.4);
    heroGrain.rotation.set(0.4, 0.8, -0.3);
    scene.add(heroGrain);

    // Outer Paddy Husk halves (peel back during Scene 2 -> 3)
    const huskGeom = createPaddyHuskGeometry();
    const huskMat = new THREE.MeshStandardMaterial({
      color: 0xc88b39,
      roughness: 0.65,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    const huskLeft = new THREE.Mesh(huskGeom, huskMat);
    const huskRight = new THREE.Mesh(huskGeom, huskMat);
    huskRight.rotation.y = Math.PI;
    heroGrain.add(huskLeft);
    heroGrain.add(huskRight);

    // --- 3. SWARM OF INSTANCED RICE GRAINS (160 grains) ---
    const swarmCount = 160;
    const instancedGrains = new THREE.InstancedMesh(grainGeom, grainMat, swarmCount);
    const dummy = new THREE.Object3D();

    interface GrainParticle {
      origin: THREE.Vector3;
      fieldPos: THREE.Vector3;
      millPos: THREE.Vector3;
      tablePos: THREE.Vector3;
      rotation: THREE.Euler;
      rotSpeed: THREE.Vector3;
      scale: number;
    }

    const grainsData: GrainParticle[] = [];

    for (let i = 0; i < swarmCount; i++) {
      // Scene 1: Floating macro space
      const radius = 1.2 + Math.random() * 4.0;
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.5) * Math.PI;

      const origin = new THREE.Vector3(
        radius * Math.sin(theta) * Math.cos(phi),
        radius * Math.sin(phi) + 0.2,
        radius * Math.cos(theta) * Math.cos(phi) - 0.5,
      );

      // Scene 2: Golden harvest field alignment
      const fieldX = (Math.random() - 0.5) * 14;
      const fieldZ = -1 - Math.random() * 12;
      const fieldY = -1.2 + Math.sin(fieldX * 0.5) * 0.4 + Math.random() * 0.8;
      const fieldPos = new THREE.Vector3(fieldX, fieldY, fieldZ);

      // Scene 4: Milling funnel cascade
      const angle = (i / swarmCount) * Math.PI * 8;
      const r = 0.1 + Math.random() * 0.8;
      const millPos = new THREE.Vector3(
        Math.cos(angle) * r,
        1.5 - (i / swarmCount) * 4.5,
        Math.sin(angle) * r - 0.2,
      );

      // Scene 5: Dining bowl mound
      const moundR = Math.sqrt(Math.random()) * 0.9;
      const moundTheta = Math.random() * Math.PI * 2;
      const tablePos = new THREE.Vector3(
        moundR * Math.cos(moundTheta),
        -0.4 + Math.cos(moundR * (Math.PI / 2)) * 0.45 + Math.random() * 0.08,
        moundR * Math.sin(moundTheta) - 0.5,
      );

      grainsData.push({
        origin,
        fieldPos,
        millPos,
        tablePos,
        rotation: new THREE.Euler(
          Math.random() * Math.PI * 2,
          Math.random() * Math.PI * 2,
          Math.random() * Math.PI * 2,
        ),
        rotSpeed: new THREE.Vector3(
          (Math.random() - 0.5) * 0.015,
          (Math.random() - 0.5) * 0.02,
          (Math.random() - 0.5) * 0.015,
        ),
        scale: 0.4 + Math.random() * 0.55,
      });
    }

    scene.add(instancedGrains);

    // --- 4. PROCEDURAL GOLDEN PADDY STALKS (Scene 2) ---
    const stalkCount = 45;
    const stalksGroup = new THREE.Group();
    const stalkMat = new THREE.MeshStandardMaterial({
      color: 0xd99b38,
      roughness: 0.7,
      metalness: 0.15,
    });

    for (let i = 0; i < stalkCount; i++) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0.1, 1.2, 0.05),
        new THREE.Vector3(0.35 + Math.random() * 0.2, 2.2, 0.2),
        new THREE.Vector3(0.6 + Math.random() * 0.3, 2.8, 0.35),
      ]);
      const stalkGeom = new THREE.TubeGeometry(curve, 16, 0.025, 6, false);
      const stalkMesh = new THREE.Mesh(stalkGeom, stalkMat);
      stalkMesh.position.set(
        (Math.random() - 0.5) * 12,
        -2.5,
        -1.5 - Math.random() * 6,
      );
      stalkMesh.rotation.y = Math.random() * Math.PI * 2;
      stalksGroup.add(stalkMesh);
    }
    scene.add(stalksGroup);

    // --- 5. MILLING STONE BASIN (Scene 4) ---
    const millGroup = new THREE.Group();
    const millStoneGeom = new THREE.CylinderGeometry(1.6, 1.7, 0.4, 32);
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x3d332a,
      roughness: 0.85,
      metalness: 0.05,
    });
    const millStone = new THREE.Mesh(millStoneGeom, stoneMat);
    millStone.position.set(0, -2.2, 0);
    millGroup.add(millStone);

    const millTopGeom = new THREE.CylinderGeometry(1.1, 1.1, 0.35, 32);
    const millTop = new THREE.Mesh(millTopGeom, stoneMat);
    millTop.position.set(0, -1.8, 0);
    millGroup.add(millTop);
    scene.add(millGroup);

    // --- 6. HERITAGE BRASS TABLE BOWL & STEAM PARTICLES (Scene 5) ---
    const tableGroup = new THREE.Group();
    const bowlGeom = new THREE.CylinderGeometry(1.2, 0.6, 0.7, 32);
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd9a441,
      metalness: 0.85,
      roughness: 0.25,
    });
    const brassBowl = new THREE.Mesh(bowlGeom, brassMat);
    brassBowl.position.set(0, -0.8, -0.5);
    tableGroup.add(brassBowl);

    // Soft rising steam particle cloud
    const steamCount = 50;
    const steamGeom = new THREE.BufferGeometry();
    const steamPositions = new Float32Array(steamCount * 3);
    for (let i = 0; i < steamCount; i++) {
      steamPositions[i * 3] = (Math.random() - 0.5) * 0.8;
      steamPositions[i * 3 + 1] = -0.2 + Math.random() * 1.6;
      steamPositions[i * 3 + 2] = (Math.random() - 0.5) * 0.8 - 0.5;
    }
    steamGeom.setAttribute('position', new THREE.BufferAttribute(steamPositions, 3));
    const steamMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 0.18,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
    });
    const steamParticles = new THREE.Points(steamGeom, steamMat);
    tableGroup.add(steamParticles);
    scene.add(tableGroup);

    // --- RENDER LOOP & CONTINUOUS SCROLL TRAJECTORY ---
    let animationFrameId: number;
    let clock = new THREE.Clock();

    const render = () => {
      animationFrameId = requestAnimationFrame(render);
      const time = clock.getElapsedTime();
      const p = Math.max(0, Math.min(1, scrollProgress));

      // Mouse Parallax (gentle and natural)
      const targetMouseX = mousePos.x * 0.35;
      const targetMouseY = -mousePos.y * 0.25;

      // 1. CONTINUOUS CAMERA TRAJECTORY & LOOK-AT
      // Scene 1: Hero (p: 0.0 - 0.18)
      // Scene 2: The Harvest (p: 0.18 - 0.38)
      // Scene 3: The Grain Macro (p: 0.38 - 0.56)
      // Scene 4: The Craft / Mill (p: 0.56 - 0.74)
      // Scene 5: The Table (p: 0.74 - 0.90)
      // Fade to Storefront (p: 0.90 - 1.00)

      let camX = 0;
      let camY = 0.4;
      let camZ = 5.2;
      let lookX = 0;
      let lookY = 0;
      let lookZ = 0;

      if (p < 0.18) {
        // Hero
        const t = p / 0.18;
        camX = THREE.MathUtils.lerp(0, 0.4, t) + targetMouseX;
        camY = THREE.MathUtils.lerp(0.4, 0.8, t) + targetMouseY;
        camZ = THREE.MathUtils.lerp(5.2, 4.2, t);
        lookY = THREE.MathUtils.lerp(0, 0.3, t);
      } else if (p < 0.38) {
        // Harvest Field sweep
        const t = (p - 0.18) / 0.2;
        camX = THREE.MathUtils.lerp(0.4, 1.5, t) + targetMouseX;
        camY = THREE.MathUtils.lerp(0.8, 2.2, t) + targetMouseY;
        camZ = THREE.MathUtils.lerp(4.2, 6.8, t);
        lookX = THREE.MathUtils.lerp(0, 0.5, t);
        lookY = THREE.MathUtils.lerp(0.3, -0.4, t);
      } else if (p < 0.56) {
        // Macro Grain push-in & husk reveal
        const t = (p - 0.38) / 0.18;
        camX = THREE.MathUtils.lerp(1.5, -0.2, t) + targetMouseX;
        camY = THREE.MathUtils.lerp(2.2, 0.1, t) + targetMouseY;
        camZ = THREE.MathUtils.lerp(6.8, 3.2, t);
        lookX = THREE.MathUtils.lerp(0.5, 0, t);
        lookY = THREE.MathUtils.lerp(-0.4, 0, t);
      } else if (p < 0.74) {
        // Mill stream tracking
        const t = (p - 0.56) / 0.18;
        camX = THREE.MathUtils.lerp(-0.2, 1.2, t) + targetMouseX;
        camY = THREE.MathUtils.lerp(0.1, -0.6, t) + targetMouseY;
        camZ = THREE.MathUtils.lerp(3.2, 4.4, t);
        lookY = THREE.MathUtils.lerp(0, -1.5, t);
      } else {
        // The Table & Smooth Storefront transition
        const t = (p - 0.74) / 0.26;
        camX = THREE.MathUtils.lerp(1.2, 0, t) + targetMouseX;
        camY = THREE.MathUtils.lerp(-0.6, 1.4, t) + targetMouseY;
        camZ = THREE.MathUtils.lerp(4.4, 5.8, t);
        lookY = THREE.MathUtils.lerp(-1.5, -0.4, t);
      }

      camera.position.set(camX, camY, camZ);
      camera.lookAt(lookX, lookY, lookZ);

      // 2. HERO GRAIN TRANSFORMATION
      heroGrain.rotation.y = time * 0.25 + p * Math.PI * 4;
      heroGrain.rotation.x = 0.35 + Math.sin(time * 0.5) * 0.1 + p * 0.6;
      heroGrain.rotation.z = -0.25 + Math.cos(time * 0.4) * 0.08;

      // Husk peeling animation during Scene 2 -> Scene 3
      if (p < 0.18) {
        huskLeft.position.set(0, 0, 0);
        huskRight.position.set(0, 0, 0);
        huskLeft.visible = false;
        huskRight.visible = false;
        heroGrain.scale.setScalar(1.4);
      } else if (p < 0.38) {
        // Golden paddy stalk focus
        huskLeft.visible = true;
        huskRight.visible = true;
        huskLeft.position.set(0, 0, 0);
        huskRight.position.set(0, 0, 0);
      } else if (p < 0.56) {
        // Peel open to reveal pearly aged grain!
        const peelT = (p - 0.38) / 0.18;
        huskLeft.visible = true;
        huskRight.visible = true;
        huskLeft.position.x = -peelT * 1.2;
        huskLeft.position.z = -peelT * 0.6;
        huskLeft.rotation.z = -peelT * 0.8;
        huskRight.position.x = peelT * 1.2;
        huskRight.position.z = -peelT * 0.6;
        huskRight.rotation.z = peelT * 0.8;
        heroGrain.scale.setScalar(1.4 + peelT * 0.4);
      } else {
        huskLeft.visible = false;
        huskRight.visible = false;
      }

      // Hide hero grain in mill & table scenes to focus on cascade and bowl
      if (p > 0.65) {
        heroGrain.position.y = -10;
      } else {
        heroGrain.position.set(0, 0.2, 0);
      }

      // 3. INSTANCED SWARM INTERPOLATION
      for (let i = 0; i < swarmCount; i++) {
        const g = grainsData[i];
        let currentPos = new THREE.Vector3();

        if (p < 0.22) {
          // Floating space + subtle harmonic oscillation
          currentPos.copy(g.origin);
          currentPos.y += Math.sin(time * 1.5 + i) * 0.12;
          currentPos.x += Math.cos(time * 1.2 + i * 2) * 0.08;
        } else if (p < 0.48) {
          // Harvest field formation
          const t = (p - 0.22) / 0.26;
          currentPos.lerpVectors(g.origin, g.fieldPos, t);
          currentPos.y += Math.sin(time * 2.2 + g.fieldPos.x) * 0.15; // wind sway
        } else if (p < 0.74) {
          // Milling cascade
          const t = (p - 0.48) / 0.26;
          currentPos.lerpVectors(g.fieldPos, g.millPos, t);
          currentPos.y -= ((time * 2 + i * 0.2) % 3.5); // continuous falling stream
        } else {
          // Table bowl mound
          const t = Math.min(1, (p - 0.74) / 0.16);
          currentPos.lerpVectors(g.millPos, g.tablePos, t);
        }

        dummy.position.copy(currentPos);
        dummy.rotation.x = g.rotation.x + time * g.rotSpeed.x;
        dummy.rotation.y = g.rotation.y + time * g.rotSpeed.y;
        dummy.rotation.z = g.rotation.z + time * g.rotSpeed.z;
        dummy.scale.setScalar(g.scale);
        dummy.updateMatrix();

        instancedGrains.setMatrixAt(i, dummy.matrix);
      }
      instancedGrains.instanceMatrix.needsUpdate = true;

      // 4. PADDY STALKS WIND ANIMATION (Scene 2 visibility)
      if (p > 0.12 && p < 0.48) {
        stalksGroup.visible = true;
        stalksGroup.children.forEach((s, idx) => {
          s.rotation.z = Math.sin(time * 2.5 + idx * 0.4) * 0.08;
        });
      } else {
        stalksGroup.visible = false;
      }

      // 5. MILLING BASIN (Scene 4 visibility)
      if (p > 0.52 && p < 0.78) {
        millGroup.visible = true;
        millTop.rotation.y = time * 0.8;
      } else {
        millGroup.visible = false;
      }

      // 6. STEAM IN TABLE SCENE (Scene 5)
      if (p > 0.70) {
        tableGroup.visible = true;
        const posAttr = steamGeom.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < steamCount; i++) {
          let y = posAttr.getY(i) + 0.012;
          if (y > 1.6) y = -0.2;
          posAttr.setY(i, y);
          posAttr.setX(i, posAttr.getX(i) + Math.sin(time * 3 + i) * 0.003);
        }
        posAttr.needsUpdate = true;
      } else {
        tableGroup.visible = false;
      }

      // 7. ATMOSPHERIC COLOR & FOG BLEND
      const color1 = new THREE.Color(0x061510); // Scene 1 Forest Studio
      const color2 = new THREE.Color(0xb37a34); // Scene 2 Harvest Gold
      const color3 = new THREE.Color(0x1a1208); // Scene 3 Macro Studio
      const color4 = new THREE.Color(0x382212); // Scene 4 Millhouse
      const color5 = new THREE.Color(0x180f08); // Scene 5 Table

      let targetBg = new THREE.Color();
      if (p < 0.2) {
        targetBg.copy(color1);
      } else if (p < 0.4) {
        targetBg.lerpColors(color1, color2, (p - 0.2) / 0.2);
      } else if (p < 0.6) {
        targetBg.lerpColors(color2, color3, (p - 0.4) / 0.2);
      } else if (p < 0.8) {
        targetBg.lerpColors(color3, color4, (p - 0.6) / 0.2);
      } else {
        targetBg.lerpColors(color4, color5, (p - 0.8) / 0.2);
      }

      if (scene.fog) scene.fog.color.copy(targetBg);

      renderer.render(scene, camera);
    };

    render();

    const handleResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(animationFrameId);
      renderer.dispose();
      grainGeom.dispose();
      grainMat.dispose();
      huskGeom.dispose();
      huskMat.dispose();
      if (container && renderer.domElement) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [scrollProgress, mousePos]);

  // Storefront transition opacity: as user scrolls past 0.88, smoothly reveal warm ivory store
  const canvasOpacity = Math.max(0, Math.min(1, 1 - (scrollProgress - 0.88) * 8));

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 pointer-events-none z-0 transition-opacity duration-300"
      style={{
        opacity: canvasOpacity,
        background: 'radial-gradient(ellipse at 50% 40%, rgba(10, 42, 34, 0.4) 0%, rgba(3, 15, 12, 0.95) 100%)',
      }}
      aria-hidden="true"
    >
      {!webglSupported && (
        <div className="absolute inset-0 flex items-center justify-center bg-stone-900 text-stone-200">
          <p className="text-xs">SNS Cinematic Experience (WebGL disabled, running in high-fidelity fallback mode)</p>
        </div>
      )}
    </div>
  );
};
