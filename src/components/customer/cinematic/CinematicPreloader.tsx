import React, { useEffect, useState } from 'react';

export const CinematicPreloader: React.FC = () => {
  const [visible, setVisible] = useState(true);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    // Only show once per session
    const hasSeen = sessionStorage.getItem('sns_intro_seen');
    if (hasSeen) {
      setVisible(false);
      return;
    }

    const timer1 = setTimeout(() => {
      setFading(true);
    }, 1300);

    const timer2 = setTimeout(() => {
      setVisible(false);
      sessionStorage.setItem('sns_intro_seen', 'true');
    }, 1800);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#061510] transition-opacity duration-500 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-hidden="true"
    >
      <div className="flex flex-col items-center space-y-4">
        {/* SNS Seal with Rice Dewdrop Outline */}
        <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-600 to-amber-700 flex items-center justify-center text-white font-extrabold text-2xl shadow-2xl shadow-amber-600/40 animate-pulse">
          <span>SNS</span>
          <div className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-emerald-400/80 blur-2xs ring-2 ring-emerald-300/40" />
        </div>

        <div className="text-center">
          <span className="font-display text-lg tracking-wide text-[#fbf5e9] block font-semibold">
            SNS FOODS
          </span>
          <span className="text-[10px] tracking-widest uppercase text-amber-400 font-medium">
            Naturally Aged Grain Harvest
          </span>
        </div>
      </div>
    </div>
  );
};

