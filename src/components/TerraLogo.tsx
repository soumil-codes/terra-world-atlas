import React from 'react';

interface TerraLogoProps {
  size?: number;
  className?: string;
}

/**
 * Original Terra brand mark: a tilted orbital meridian cradling a compass-faceted globe.
 */
export const TerraLogo: React.FC<TerraLogoProps> = ({
  size = 28,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="terra-grad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#0EA5E9" />
        </linearGradient>
        <linearGradient id="terra-accent" x1="12" y1="10" x2="28" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#BAE6FD" />
        </linearGradient>
      </defs>

      <rect width="40" height="40" rx="11" fill="url(#terra-grad)" />

      {/* Outer tilted orbital meridian */}
      <ellipse
        cx="20"
        cy="20"
        rx="13.5"
        ry="7.5"
        transform="rotate(-28 20 20)"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth="1.6"
      />

      {/* Inner globe silhouette */}
      <circle
        cx="20"
        cy="20"
        r="9.2"
        stroke="url(#terra-accent)"
        strokeWidth="1.8"
      />

      {/* Stylized compass / prime meridian diamond */}
      <path
        d="M20 11.2L22.6 18.4L20 28.8L17.4 18.4L20 11.2Z"
        fill="url(#terra-accent)"
      />
      <path
        d="M11.2 20H28.8"
        stroke="rgba(255,255,255,0.75)"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <circle cx="20" cy="20" r="1.8" fill="#2563EB" />
    </svg>
  );
};
