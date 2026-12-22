import React from 'react';

interface Props {
  size?: number;
  withHeadphones?: boolean;
}

export const KuroLogo: React.FC<Props> = ({ size = 36, withHeadphones = false }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    style={{ display: 'block', flexShrink: 0 }}
  >
    <defs>
      <linearGradient id="kuroBg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#F5A623" />
        <stop offset="100%" stopColor="#E26D6D" />
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="16" fill="url(#kuroBg)" />
    {withHeadphones && (
      <>
        <path
          d="M11 35 C11 19 20 10 32 10 C44 10 53 19 53 35"
          stroke="#F3ECE9"
          strokeWidth="3.5"
          strokeLinecap="round"
          fill="none"
        />
        <rect x="6" y="30" width="7" height="14" rx="3.5" fill="#F3ECE9" />
        <rect x="51" y="30" width="7" height="14" rx="3.5" fill="#F3ECE9" />
      </>
    )}
    <path d="M16 30 L14 13 L28 22 Z" fill="#1E1918" />
    <path d="M48 30 L50 13 L36 22 Z" fill="#1E1918" />
    <path d="M18 26 L17 17 L25 22 Z" fill="#E26D6D" />
    <path d="M46 26 L47 17 L39 22 Z" fill="#E26D6D" />
    <ellipse cx="32" cy="36" rx="20" ry="17" fill="#1E1918" />
    <ellipse cx="24.5" cy="35" rx="3.4" ry="4" fill="#F5A623" />
    <ellipse cx="39.5" cy="35" rx="3.4" ry="4" fill="#F5A623" />
    <ellipse cx="24.5" cy="35" rx="1.4" ry="2.6" fill="#1E1918" />
    <ellipse cx="39.5" cy="35" rx="1.4" ry="2.6" fill="#1E1918" />
    <circle cx="25.6" cy="33.5" r="1" fill="#FFF" />
    <circle cx="40.6" cy="33.5" r="1" fill="#FFF" />
    <polygon points="32,41.5 29.8,39.2 34.2,39.2" fill="#E26D6D" />
    <path
      d="M32 41.5 Q30 44.5 27.5 43.2"
      stroke="#F3ECE9"
      strokeWidth="1.5"
      strokeLinecap="round"
      fill="none"
    />
    <path
      d="M32 41.5 Q34 44.5 36.5 43.2"
      stroke="#F3ECE9"
      strokeWidth="1.5"
      strokeLinecap="round"
      fill="none"
    />
    <path
      d="M10 37 L18 38 M10 41 L18 40.5"
      stroke="#F3ECE9"
      strokeWidth="1.4"
      strokeLinecap="round"
      opacity="0.85"
    />
    <path
      d="M54 37 L46 38 M54 41 L46 40.5"
      stroke="#F3ECE9"
      strokeWidth="1.4"
      strokeLinecap="round"
      opacity="0.85"
    />
  </svg>
);
