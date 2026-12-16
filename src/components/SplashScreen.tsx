import React, { useEffect, useState } from 'react';
import { TerraLogo } from './TerraLogo';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setFadingOut(true), 1250);
    const doneTimer = window.setTimeout(() => onComplete(), 1700);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  const handleSkip = () => {
    setFadingOut(true);
    window.setTimeout(onComplete, 220);
  };

  return (
    <div
      className={`splash-screen ${fadingOut ? 'is-fading' : ''}`}
      role="status"
      aria-label="Loading Terra Interactive World Atlas"
      onClick={handleSkip}
    >
      <div className="splash-grid-bg" aria-hidden="true" />

      <div className="splash-content">
        <div className="splash-emblem-wrap">
          <div className="splash-orbit-ring" aria-hidden="true" />
          <TerraLogo size={68} className="splash-logo" />
        </div>

        <h1 className="splash-title">Terra</h1>
        <p className="splash-tagline">
          Every border, every region, every story on Earth.
        </p>

        <div className="splash-progress-track" aria-hidden="true">
          <div className="splash-progress-fill" />
        </div>
      </div>
    </div>
  );
};
