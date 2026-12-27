import React, { useId } from 'react';

export type KuroMood = 'normal' | 'happy' | 'sleepy' | 'graduate';

interface Props {
  size?: number;
  withHeadphones?: boolean;
  mood?: KuroMood;
}

export const KuroLogo: React.FC<Props> = ({
  size = 36,
  withHeadphones = false,
  mood = 'normal',
}) => {
  const uid = useId().replace(/:/g, '');
  const gradId = `kuroBg-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ display: 'block', flexShrink: 0 }}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={mood === 'sleepy' ? '#7c8db5' : mood === 'graduate' ? '#52c48a' : '#F5A623'} />
          <stop offset="100%" stopColor={mood === 'sleepy' ? '#4a5568' : '#E26D6D'} />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${gradId})`} />

      {withHeadphones && mood !== 'graduate' && (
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

      {/* Ears */}
      <path d="M16 30 L14 13 L28 22 Z" fill="#1E1918" />
      <path d="M48 30 L50 13 L36 22 Z" fill="#1E1918" />
      <path d="M18 26 L17 17 L25 22 Z" fill="#E26D6D" />
      <path d="M46 26 L47 17 L39 22 Z" fill="#E26D6D" />

      {/* Head */}
      <ellipse cx="32" cy="36" rx="20" ry="17" fill="#1E1918" />

      {/* Graduation Cap for graduate mood */}
      {mood === 'graduate' && (
        <g>
          <polygon points="32,7 51,14 32,21 13,14" fill="#2A2422" stroke="#F5A623" strokeWidth="1.4" />
          <path d="M22 17.5 V23 C22 25 42 25 42 23 V17.5" fill="#2A2422" />
          <line x1="47" y1="15" x2="50" y2="24" stroke="#F5A623" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="50" cy="25" r="2" fill="#F5A623" />
        </g>
      )}

      {/* Eyes by mood */}
      {mood === 'happy' ? (
        <>
          <path d="M20.5 35.5 Q24.5 30 28.5 35.5" stroke="#F5A623" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <path d="M35.5 35.5 Q39.5 30 43.5 35.5" stroke="#F5A623" strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <ellipse cx="18.5" cy="40" rx="3" ry="1.8" fill="#E26D6D" opacity="0.6" />
          <ellipse cx="45.5" cy="40" rx="3" ry="1.8" fill="#E26D6D" opacity="0.6" />
        </>
      ) : mood === 'sleepy' ? (
        <>
          <path d="M20.5 35.5 Q24.5 38.5 28.5 35.5" stroke="#F5A623" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path d="M35.5 35.5 Q39.5 38.5 43.5 35.5" stroke="#F5A623" strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <text x="45" y="18" fill="#FFF" fontSize="10" fontWeight="800" fontFamily="sans-serif">z</text>
          <text x="51" y="12" fill="#FFF" fontSize="8" fontWeight="800" fontFamily="sans-serif" opacity="0.85">z</text>
        </>
      ) : (
        <>
          <ellipse cx="24.5" cy="35" rx="3.4" ry="4" fill="#F5A623" />
          <ellipse cx="39.5" cy="35" rx="3.4" ry="4" fill="#F5A623" />
          <ellipse cx="24.5" cy="35" rx="1.4" ry="2.6" fill="#1E1918" />
          <ellipse cx="39.5" cy="35" rx="1.4" ry="2.6" fill="#1E1918" />
          <circle cx="25.6" cy="33.5" r="1" fill="#FFF" />
          <circle cx="40.6" cy="33.5" r="1" fill="#FFF" />
        </>
      )}

      {/* Nose & Mouth */}
      <polygon points="32,41.5 29.8,39.2 34.2,39.2" fill="#E26D6D" />
      <path
        d={mood === 'happy' ? 'M32 41.5 Q29.5 46 26.5 43.5' : 'M32 41.5 Q30 44.5 27.5 43.2'}
        stroke="#F3ECE9"
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d={mood === 'happy' ? 'M32 41.5 Q34.5 46 37.5 43.5' : 'M32 41.5 Q34 44.5 36.5 43.2'}
        stroke="#F3ECE9"
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
      />

      {/* Whiskers */}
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
};
