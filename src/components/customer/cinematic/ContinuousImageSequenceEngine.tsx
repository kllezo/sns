import React, { useEffect, useRef, useState, useCallback } from 'react';
import gsap from 'gsap';
import * as THREE from 'three';
import { Play, Pause, Volume2, VolumeX, Compass } from 'lucide-react';
import { createRiceGrainGeometry } from './riceGeometry';

interface KeyframeScene {
  id: string;
  chapter: string;
  title: string;
  startProgress: number;
  endProgress: number;
  imageSrc: string;
  alt: string;
  cameraNote: string;
}

const CINEMATIC_KEYFRAMES: KeyframeScene[] = [
  {
    id: 'frame-01',
    chapter: '01',
    title: 'Leaving the Harvest',
    startProgress: 0.0,
    endProgress: 0.25,
    imageSrc: '/cinematic/frame-01-leaving-harvest.jpg',
    alt: 'Camera tracking past sunlit golden Godavari paddy stalks with hero ivory grain floating in macro focus',
    cameraNote: 'Forward tracking shot through golden hour rice paddy',
  },
  {
    id: 'frame-02',
    chapter: '02',
    title: 'Moving Beyond the Vegetation',
    startProgress: 0.20,
    endProgress: 0.48,
    imageSrc: '/cinematic/frame-02-beyond-vegetation.jpg',
    alt: 'Camera pushing beyond the final paddy stalks blurring into periphery as hero grain tumbles naturally',
    cameraNote: 'Optical push past field boundary',
  },
  {
    id: 'frame-03',
    chapter: '03',
    title: 'Environmental Transition',
    startProgress: 0.42,
    endProgress: 0.68,
    imageSrc: '/cinematic/frame-03-environmental-transition.jpg',
    alt: 'Hero grain tumbling across rustic sunlit threshing yard with woven winnowing mora basket',
    cameraNote: 'Descent toward sunlit agricultural threshing yard',
  },
  {
    id: 'frame-04',
    chapter: '04',
    title: 'The Artisanal Craft',
    startProgress: 0.62,
    endProgress: 0.84,
    imageSrc: '/cinematic/frame-06-stone-mill-craft.jpg',
    alt: 'Artisanal stone chakki milling wheel grinding raw paddy into aged grain with wooden bowl cascade',
    cameraNote: 'Intimate macro orbit around stone milling chakki',
  },
  {
    id: 'frame-05',
    chapter: '05',
    title: 'The Culinary Destination',
    startProgress: 0.80,
    endProgress: 1.0,
    imageSrc: '/cinematic/frame-08-culinary-table.jpg',
    alt: 'Steaming fragrant bowl of cooked aged Sona Masoori rice served in traditional brass urli',
    cameraNote: 'Gentle elevation over steaming dining presentation',
  },
];

interface ContinuousImageSequenceEngineProps {
  scrollProgress: number;
  mousePos: { x: number; y: number };
  onNavigateChapter?: (targetProgress: number) => void;
}

export const ContinuousImageSequenceEngine: React.FC<ContinuousImageSequenceEngineProps> = ({
  scrollProgress,
  mousePos,
  onNavigateChapter,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const threeStateRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    heroGrain: THREE.Mesh;
    grainGeom: THREE.BufferGeometry;
    grainMat: THREE.MeshPhysicalMaterial;
  } | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [activeFrameIndex, setActiveFrameIndex] = useState(0);
  const [activeChapterTitle, setActiveChapterTitle] = useState('01 — LEAVING THE HARVEST');
  const autoPlayTimelineRef = useRef<gsap.core.Tween | null>(null);

  // Initialize Three.js Persistent 3D Hero Grain Scene
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const width = canvas.parentElement?.clientWidth || window.innerWidth;
    const height = canvas.parentElement?.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(0, 0, 4.6);

    const renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    // Organic Cinematic Lighting Rig matching the photographic stills
    const ambientLight = new THREE.AmbientLight(0xfff7ed, 0.9);
    scene.add(ambientLight);

    const keySunlight = new THREE.DirectionalLight(0xffedd5, 2.5);
    keySunlight.position.set(4, 4.5, 3.5);
    scene.add(keySunlight);

    const goldenRimLight = new THREE.DirectionalLight(0xd97706, 2.8);
    goldenRimLight.position.set(-4, 2, -3);
    scene.add(goldenRimLight);

    const softFill = new THREE.PointLight(0xfef3c7, 1.0, 10);
    softFill.position.set(0, -1.5, 2);
    scene.add(softFill);

    // Anatomical Sona Masoori Rice Geometry & Translucent Pearlescent Ivory Material
    const grainGeom = createRiceGrainGeometry('high');
    const grainMat = new THREE.MeshPhysicalMaterial({
      color: 0xfffaf2,
      emissive: 0x1f1406,
      roughness: 0.18,
      metalness: 0.03,
      transmission: 0.36,
      thickness: 0.8,
      ior: 1.48,
      clearcoat: 0.3,
      clearcoatRoughness: 0.15,
      transparent: true,
      opacity: 0,
    });

    const heroGrain = new THREE.Mesh(grainGeom, grainMat);
    heroGrain.scale.set(1.15, 1.15, 1.15);
    heroGrain.position.set(0.6, 0.1, 0);
    heroGrain.rotation.set(0.3, 0.7, -0.2);
    scene.add(heroGrain);

    threeStateRef.current = {
      scene,
      camera,
      renderer,
      heroGrain,
      grainGeom,
      grainMat,
    };

    const handleResize = () => {
      if (!canvas || !canvas.parentElement) return;
      const w = canvas.parentElement.clientWidth;
      const h = canvas.parentElement.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
      grainGeom.dispose();
      grainMat.dispose();
      threeStateRef.current = null;
    };
  }, []);

  // Update Three.js Hero Grain with Smooth Multi-Axis Organic Physics & Optical Parallax
  useEffect(() => {
    const state = threeStateRef.current;
    if (!state) return;

    const { heroGrain, grainMat, camera, renderer, scene } = state;
    const p = Math.max(0, Math.min(1, scrollProgress));

    // Determine current keyframe chapter label
    const currentFrame = CINEMATIC_KEYFRAMES.find(
      (f) => p >= f.startProgress && p <= f.endProgress,
    ) || CINEMATIC_KEYFRAMES[0];
    setActiveFrameIndex(CINEMATIC_KEYFRAMES.indexOf(currentFrame));
    setActiveChapterTitle(`${currentFrame.chapter} — ${currentFrame.title.toUpperCase()}`);

    // The photographic sequence features 100% authentic photorealistic cinematography
    // avoiding artificial 3D plastic CGI appearances.
    heroGrain.visible = false;
    grainMat.opacity = 0;

    // Camera perspective tracking
    camera.position.x = mousePos.x * 0.2;
    camera.position.y = -mousePos.y * 0.15;
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
  }, [scrollProgress, mousePos]);

  // Automated Cinematic Flight (Director's Tour)
  const togglePlay = useCallback(() => {
    if (isPlaying) {
      autoPlayTimelineRef.current?.kill();
      setIsPlaying(false);
    } else {
      setIsPlaying(true);
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const targetScroll = docHeight * 0.86;
      const currentScroll = window.scrollY;
      const remainingDistance = Math.max(0, targetScroll - currentScroll);
      const durationSeconds = Math.max(6, (remainingDistance / window.innerHeight) * 3.5);

      const scrollObj = { y: currentScroll };
      autoPlayTimelineRef.current = gsap.to(scrollObj, {
        y: targetScroll,
        duration: durationSeconds,
        ease: 'power1.inOut',
        onUpdate: () => {
          window.scrollTo(0, scrollObj.y);
        },
        onComplete: () => {
          setIsPlaying(false);
        },
      });
    }
  }, [isPlaying]);

  const jumpToChapter = (progress: number) => {
    if (onNavigateChapter) {
      onNavigateChapter(progress);
    } else {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo({
        top: docHeight * progress,
        behavior: 'smooth',
      });
    }
  };

  // Compute optical scale, opacity, and parallax transform for each image keyframe
  const getKeyframeStyle = (frame: KeyframeScene, index: number) => {
    const { startProgress, endProgress } = frame;
    const duration = endProgress - startProgress;
    const p = scrollProgress;

    // Relative progression inside this keyframe [0, 1]
    const localP = Math.max(0, Math.min(1, (p - startProgress) / duration));

    // Continuous camera push: scales from 1.0 to 1.18 as camera travels through
    const scale = 1.0 + localP * 0.16;

    // Optical panning with mouse tilt (parallax)
    const translateX = (mousePos.x * 12) + (localP - 0.5) * -16;
    const translateY = (mousePos.y * 8) + (localP - 0.5) * -12;

    // Smooth overlapping cross-dissolve
    let opacity = 0;
    if (p >= startProgress && p <= endProgress) {
      if (localP < 0.22 && index > 0) {
        opacity = localP / 0.22;
      } else if (localP > 0.80 && index < CINEMATIC_KEYFRAMES.length - 1) {
        opacity = 1 - (localP - 0.80) / 0.20;
      } else {
        opacity = 1;
      }
    }

    return {
      opacity,
      transform: `scale(${scale}) translate3d(${translateX}px, ${translateY}px, 0)`,
      transition: 'opacity 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
      willChange: 'transform, opacity',
    };
  };

  // Fade entire cinematic canvas as user enters storefront (0.88 - 1.0)
  const masterEngineOpacity = Math.max(0, Math.min(1, 1 - (scrollProgress - 0.88) * 8));

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden select-none bg-[#030d09]"
      style={{ opacity: masterEngineOpacity }}
      aria-hidden="true"
    >
      {/* 1. PHOTOREALISTIC KEYFRAME LAYERS (GSAP Continuous Camera Push) */}
      <div className="absolute inset-0 w-full h-full">
        {CINEMATIC_KEYFRAMES.map((frame, index) => {
          const style = getKeyframeStyle(frame, index);
          return (
            <div
              key={frame.id}
              className="absolute inset-0 w-full h-full overflow-hidden"
              style={{ opacity: style.opacity }}
            >
              <img
                src={frame.imageSrc}
                alt={frame.alt}
                loading={index <= 1 ? 'eager' : 'lazy'}
                className="w-full h-full object-cover object-center filter brightness-[0.88] contrast-[1.04]"
                style={{
                  transform: style.transform,
                  transformOrigin: '50% 45%',
                }}
              />
              {/* Subtle film grain & authentic camera lens vignette */}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0.1) 0%, rgba(3,12,8,0.5) 75%, rgba(2,8,6,0.85) 100%)',
                }}
              />
            </div>
          );
        })}
      </div>

      {/* 2. PERSISTENT 3D HERO GRAIN LAYER (Three.js WebGL Translucent Ivory Grain for Chapter Transitions) */}
      <div className="absolute inset-0 w-full h-full pointer-events-none z-10">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      {/* 3. OPTICAL ANAMORPHIC LETTERBOX & WARM LIGHT GLARE ACCENT */}
      <div className="absolute inset-0 pointer-events-none z-20 shadow-[inset_0_0_100px_rgba(0,0,0,0.65)]" />

      {/* 4. CINEMATIC DIRECTOR CONTROLS & CHAPTER HUD (Interactive UI Overlay) */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 pointer-events-auto z-30 flex items-center gap-2 sm:gap-4 px-4 py-2.5 rounded-full bg-stone-950/70 backdrop-blur-xl border border-stone-800/80 shadow-2xl text-stone-200 transition-all duration-300">
        {/* Play/Pause Auto-Tour Button */}
        <button
          type="button"
          onClick={togglePlay}
          className="w-9 h-9 rounded-full bg-amber-500 hover:bg-amber-400 text-stone-950 flex items-center justify-center transition-transform active:scale-95 cursor-pointer shadow-md focus-visible:outline-2 focus-visible:outline-amber-300"
          title={isPlaying ? 'Pause Continuous Journey' : 'Auto-Play Cinematic Journey'}
          aria-label={isPlaying ? 'Pause Continuous Journey' : 'Auto-Play Cinematic Journey'}
        >
          {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
        </button>

        {/* Current Chapter Indicator */}
        <div className="hidden sm:flex items-center gap-2 border-l border-stone-800 pl-3 pr-2">
          <Compass className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
          <span className="text-[11px] font-mono tracking-wider font-semibold text-stone-300 uppercase">
            {activeChapterTitle}
          </span>
        </div>

        {/* Chapter Quick Jumps */}
        <div className="flex items-center gap-1 border-l border-stone-800 pl-2">
          {CINEMATIC_KEYFRAMES.map((kf, i) => (
            <button
              key={kf.id}
              type="button"
              onClick={() => jumpToChapter(kf.startProgress + 0.05)}
              className={`px-2 py-1 rounded text-[10px] font-mono transition-colors cursor-pointer ${
                activeFrameIndex === i
                  ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40'
                  : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800/50'
              }`}
              title={kf.title}
            >
              {kf.chapter}
            </button>
          ))}
        </div>

        {/* Mute Ambience Toggle */}
        <button
          type="button"
          onClick={() => setIsMuted(!isMuted)}
          className="w-8 h-8 rounded-full hover:bg-stone-800/60 flex items-center justify-center text-stone-400 hover:text-amber-300 transition-colors cursor-pointer"
          title={isMuted ? 'Sound Muted' : 'Sound Active'}
          aria-label={isMuted ? 'Sound Muted' : 'Sound Active'}
        >
          {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
        </button>
      </div>
    </div>
  );
};
