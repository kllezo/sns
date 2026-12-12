import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export interface ChapterData {
  id: string;
  badge: string;
  primary: string;
  supporting: string;
  startTime: number;
  endTime: number;
  containerAlignClass: string;
  contentMaxWidth: string;
  textAlignClass: string;
  backdropClass?: string;
  hasCtas?: boolean;
  isFinal?: boolean;
}

export const CHAPTERS: ChapterData[] = [
  {
    id: 'ch-01-origin',
    badge: 'Origin',
    primary: 'Every grain begins somewhere.',
    supporting:
      'Rice, dals and oils from Telangana farms, aged and milled in Nizamabad.',
    startTime: 0.0,
    endTime: 3.9,
    // Bottom-left positioning: sits below the arched stalk & leaves hanging grain in clear center view
    containerAlignClass: 'justify-end items-start pb-24 sm:pb-24 lg:pb-28',
    contentMaxWidth: 'max-w-md sm:max-w-lg lg:max-w-xl',
    textAlignClass: 'text-left items-start',
    backdropClass: '',
    hasCtas: true,
  },
  {
    id: 'ch-02-harvest',
    badge: 'Harvest',
    primary: 'Grown in Telangana.',
    supporting:
      'Paddy from the black-soil belt around Nizamabad, cut when it is ready.',
    startTime: 3.9,
    endTime: 9.7,
    // Upper-right positioning: sits in open soft bokeh field sky, away from central basket
    containerAlignClass: 'justify-start sm:justify-center items-end pt-28 sm:pt-0',
    contentMaxWidth: 'max-w-md sm:max-w-lg lg:max-w-xl',
    textAlignClass: 'text-right items-end',
    backdropClass: '',
  },
  {
    id: 'ch-03-grain',
    badge: 'Sorting',
    primary: 'Sorted before it is milled.',
    supporting:
      'Each lot is checked for moisture and broken grains before it goes to the mill.',
    startTime: 9.7,
    endTime: 15.5,
    // Far-left positioning: sits over dark machine wall, completely clear of center conveyor
    containerAlignClass: 'justify-start sm:justify-center items-start pt-28 sm:pt-0',
    contentMaxWidth: 'max-w-sm sm:max-w-md lg:max-w-lg',
    textAlignClass: 'text-left items-start',
    backdropClass: '',
  },
  {
    id: 'ch-04-craft',
    badge: 'Milling',
    primary: 'Milled, not polished.',
    supporting:
      'No chemical polish, so the grain keeps its natural oils and aroma.',
    startTime: 16.0,
    endTime: 21.7,
    // Upper-left positioning: sits over solid casing, away from cascading white rice chute below
    containerAlignClass: 'justify-start items-start pt-24 sm:pt-28 lg:pt-32',
    contentMaxWidth: 'max-w-sm sm:max-w-md lg:max-w-lg',
    textAlignClass: 'text-left items-start',
    backdropClass: '',
  },
  {
    id: 'ch-05-purity',
    badge: 'Ageing',
    primary: 'Aged 12 to 24 months.',
    supporting:
      'Old rice cooks long, separate and fluffy. So we wait 12 to 24 months.',
    startTime: 21.7,
    endTime: 26.7,
    // Far-left positioning: sits away from the vibrating output chute
    containerAlignClass: 'justify-start sm:justify-center items-start pt-28 sm:pt-0',
    contentMaxWidth: 'max-w-sm sm:max-w-md lg:max-w-lg',
    textAlignClass: 'text-left items-start',
    backdropClass: '',
  },
  {
    id: 'ch-06-table',
    badge: 'Your kitchen',
    primary: 'From our mill to your kitchen.',
    supporting:
      'Order online. Free delivery on orders above ₹499.',
    startTime: 26.7,
    endTime: 29.08,
    // Placed in upper-left negative space above bowl rim — clears navbar and leaves bowl 100% exposed
    containerAlignClass: 'justify-start items-start pt-36 sm:pt-40 lg:pt-44',
    contentMaxWidth: 'max-w-xs sm:max-w-sm lg:max-w-md',
    textAlignClass: 'text-left items-start',
    backdropClass: '',
    hasCtas: true,
    isFinal: true,
  },
];

const TOTAL_VIDEO_DURATION = 29.083333;

interface CinematicScrollVideoExperienceProps {
  onExploreStore: () => void;
  onDiscoverStory?: () => void;
}

export const CinematicScrollVideoExperience: React.FC<CinematicScrollVideoExperienceProps> = ({
  onExploreStore,
  onDiscoverStory,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const chapterRefs = useRef<(HTMLDivElement | null)[]>([]);
  // Poster stays on top until the video can actually paint frames (iOS shows black otherwise).
  const [videoReady, setVideoReady] = useState(false);
  // Phones get a lighter 540p/30fps file with a keyframe every 0.2s, so scrubbing stays smooth.
  const [isMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 900px), (pointer: coarse)').matches,
  );

  // iOS Safari won't fetch/decode a video until it has played once, so seeking shows black.
  // Prime it with a muted play/pause, and retry on the first tap if autoplay is blocked (Low Power Mode).
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let primed = false;
    const markReady = () => {
      if (video.readyState >= 2) setVideoReady(true);
    };
    const prime = () => {
      if (primed) return;
      video.muted = true;
      const p = video.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          primed = true;
          video.pause();
          markReady();
          removeGestures();
        }).catch(() => {
          /* blocked until a user gesture */
        });
      }
    };
    const gestures = ['touchend', 'click', 'keydown'] as const;
    const removeGestures = () => gestures.forEach((g) => window.removeEventListener(g, prime));
    gestures.forEach((g) => window.addEventListener(g, prime, { passive: true }));
    const events = ['loadeddata', 'canplay', 'seeked'] as const;
    events.forEach((e) => video.addEventListener(e, markReady));
    prime();
    markReady();
    return () => {
      removeGestures();
      events.forEach((e) => video.removeEventListener(e, markReady));
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    const container = containerRef.current;
    if (!video || !container) return;

    let ctx: gsap.Context | null = null;
    let pendingTime: number | null = null;
    const applySeek = () => {
      if (pendingTime === null) return;
      if (Math.abs(video.currentTime - pendingTime) > 0.04) video.currentTime = pendingTime;
      pendingTime = null;
    };
    video.addEventListener('seeked', applySeek);

    const setupTimeline = () => {
      // loadedmetadata and loadeddata both fire; build the scroll timeline only once.
      if (ctx) return;
      const duration =
        video.duration && !isNaN(video.duration) ? video.duration : TOTAL_VIDEO_DURATION;

      ctx = gsap.context(() => {
        const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        // Master Timeline mapped across container scroll distance
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: container,
            start: 'top top',
            end: 'bottom bottom',
            scrub: prefersReducedMotion ? false : 0.8,
            invalidateOnRefresh: true,
          },
        });

        // 1. VIDEO CURRENTTIME SCRUBBING
        // Seamlessly scrubs the exact video asset forwards and backwards
        const videoProxy = { currentTime: 0 };
        tl.to(
          videoProxy,
          {
            currentTime: duration - 0.05,
            ease: 'none',
            duration: duration,
            onUpdate: () => {
              // Only one seek in flight: queuing a seek per animation frame stalls mobile decoders.
              pendingTime = videoProxy.currentTime;
              if (!video.seeking) applySeek();
            },
          },
          0,
        );

        // 2. CONTENT-AWARE CHAPTER REVEALS & RETRACTIONS
        // Synchronized precisely to scene timestamps with smooth bidirectional opacity and drift
        CHAPTERS.forEach((chapter, index) => {
          const el = chapterRefs.current[index];
          if (!el) return;

          const fadeInDuration = 0.45;
          const fadeOutDuration = 0.45;
          const isFirst = index === 0;
          const isLast = index === CHAPTERS.length - 1;

          if (isFirst) {
            // Chapter 1 is visible immediately on landing
            gsap.set(el, { autoAlpha: 1, y: 0 });
            tl.to(
              el,
              {
                autoAlpha: 0,
                y: -24,
                duration: fadeOutDuration,
                ease: 'power1.in',
              },
              chapter.endTime - fadeOutDuration,
            );
          } else if (isLast) {
            // Final chapter (Table) fades in and stays visible until the pinned runway completes
            gsap.set(el, { autoAlpha: 0, y: 24 });
            tl.fromTo(
              el,
              { autoAlpha: 0, y: 24 },
              {
                autoAlpha: 1,
                y: 0,
                duration: fadeInDuration,
                ease: 'power1.out',
              },
              chapter.startTime,
            );
          } else {
            // Intermediate chapters smoothly fade in, hold stably, then fade out
            gsap.set(el, { autoAlpha: 0, y: 24 });
            tl.fromTo(
              el,
              { autoAlpha: 0, y: 24 },
              {
                autoAlpha: 1,
                y: 0,
                duration: fadeInDuration,
                ease: 'power1.out',
              },
              chapter.startTime,
            );
            tl.to(
              el,
              {
                autoAlpha: 0,
                y: -24,
                duration: fadeOutDuration,
                ease: 'power1.in',
              },
              chapter.endTime - fadeOutDuration,
            );
          }
        });
      }, container);
    };

    if (video.readyState >= 1) {
      setupTimeline();
    } else {
      const handleReady = () => setupTimeline();
      video.addEventListener('loadedmetadata', handleReady, { once: true });
      video.addEventListener('loadeddata', handleReady, { once: true });
    }

    const handleResize = () => {
      ScrollTrigger.refresh();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      video.removeEventListener('seeked', applySeek);
      window.removeEventListener('resize', handleResize);
      if (ctx) ctx.revert();
      ScrollTrigger.getAll().forEach((st) => {
        if (st.trigger === container) st.kill();
      });
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[4300px] bg-[#040e0a] text-stone-100"
    >
      {/* 
        ======================================================== 
        1. THE VIDEO IS THE WEBSITE FULL-BLEED BACKGROUND
        100vw x 100svh, zero player cards, zero margins, no sound controls
        ======================================================== 
      */}
      <div className="sticky top-0 left-0 w-full h-screen min-h-[100svh] overflow-hidden select-none bg-[#040e0a]">
        {/* FULL-VIEWPORT VIDEO CANVAS */}
        <video
          ref={videoRef}
          className="absolute inset-0 w-full h-full object-cover object-center  pointer-events-none"
          playsInline
          muted
          preload="auto"
          poster="/cinematic/homepage-vid-poster.jpg"
          aria-label="SNS Foods cinematic rice journey from Telangana paddies to your home"
        >
          {isMobile ? (
            <source src="/cinematic/homepage-final-vid-mobile.mp4" type="video/mp4" />
          ) : (
            <>
              <source src="/cinematic/homepage-final-vid-h264.mp4" type='video/mp4; codecs="avc1.42E01E"' />
              <source src="/cinematic/homepage-final-vid.mp4" type='video/mp4; codecs="hvc1"' />
            </>
          )}
        </video>
        <img
          src="/cinematic/homepage-vid-poster.jpg"
          alt=""
          aria-hidden="true"
          className={`absolute inset-0 w-full h-full object-cover object-center pointer-events-none transition-opacity duration-500 ${videoReady ? 'opacity-0' : 'opacity-100'}`}
        />

        {/* 
          ======================================================== 
          3. CONTENT-AWARE EDITORIAL TYPOGRAPHY CHAPTERS
          Pure editorial typography floating directly over footage in
          scene negative space without covering important focal points.
          ======================================================== 
        */}
        {CHAPTERS.map((chapter, index) => {
          return (
            <div
              key={chapter.id}
              ref={(el) => {
                chapterRefs.current[index] = el;
              }}
              className={`absolute inset-0 z-20 pointer-events-none flex flex-col px-6 sm:px-12 md:px-16 lg:px-24 ${chapter.containerAlignClass}`}
              style={{
                opacity: index === 0 ? 1 : 0,
                visibility: index === 0 ? 'visible' : 'hidden',
              }}
            >
              <div
                className={`w-full ${chapter.contentMaxWidth} flex flex-col space-y-3 sm:space-y-4 pointer-events-auto will-change-transform ${chapter.textAlignClass} p-5 sm:p-7 rounded-2xl bg-stone-950/55`}
              >
                {/* Chapter Label */}
                <span className="text-xs sm:text-sm font-medium uppercase tracking-wide text-amber-200 [text-shadow:0_1px_10px_rgba(0,0,0,0.8)]">
                  {String(index + 1).padStart(2, '0')} · {chapter.badge}
                </span>

                {/* Primary Editorial Headline */}
                <h1 className={`${chapter.isFinal ? 'text-2xl sm:text-4xl md:text-5xl' : 'text-2xl sm:text-5xl md:text-6xl lg:text-7xl'} font-bold font-['Playfair_Display',serif] text-[#fbf5e9] tracking-tight leading-[1.1] [text-shadow:0_2px_4px_rgba(0,0,0,0.6),0_4px_30px_rgba(0,0,0,0.7)] text-balance`}>
                  {chapter.primary}
                </h1>

                {/* Supporting Copy */}
                <p className="text-sm sm:text-lg md:text-xl text-[#fbf5e9] font-medium leading-relaxed [text-shadow:0_1px_2px_rgba(0,0,0,0.9),0_2px_18px_rgba(0,0,0,0.85)]">
                  {chapter.supporting}
                </p>

                {/* Interactive CTAs */}
                {chapter.hasCtas && !chapter.isFinal && (
                  <div className="pt-2 sm:pt-4 flex flex-wrap items-center gap-3 sm:gap-4">
                    <button
                      type="button"
                      onClick={onExploreStore}
                      className="h-12 sm:h-14 px-7 sm:px-9 rounded-full bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2.5 transition-all duration-200 hover:scale-105 active:scale-95 shadow-xl shadow-amber-950/70 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
                    >
                      <span>Shop rice</span>
                    </button>

                    {onDiscoverStory && (
                      <button
                        type="button"
                        onClick={onDiscoverStory}
                        className="h-12 sm:h-14 px-6 sm:px-8 rounded-full bg-white/10 hover:bg-white/20 text-[#fbf5e9] font-medium text-xs sm:text-sm border border-white/40 transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
                      >
                        Our story
                      </button>
                    )}
                  </div>
                )}

                {/* Final Chapter CTA */}
                {chapter.hasCtas && chapter.isFinal && (
                  <div className="pt-2 sm:pt-4 flex items-center justify-start">
                    <button
                      type="button"
                      onClick={onExploreStore}
                      className="h-12 sm:h-14 px-7 sm:px-9 rounded-full bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2.5 transition-all duration-200 hover:scale-105 active:scale-95 shadow-xl shadow-amber-950/70 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
                    >
                      <span>Shop now</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
