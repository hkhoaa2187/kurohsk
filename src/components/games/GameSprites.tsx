import React from 'react';

/* 1. Glossy Balloon SVG with knot & wavy string */
export const BalloonSvg: React.FC<{ color: string; label: string; keyNum?: number }> = ({
  color,
  label,
  keyNum,
}) => (
  <div className="svg-balloon-inner">
    <svg viewBox="0 0 110 148" width="108" height="142" fill="none">
      {/* Wavy string */}
      <path
        d="M55 106 Q48 118 56 128 Q63 137 53 147"
        stroke="rgba(255,255,255,0.55)"
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
      />
      {/* Knot */}
      <polygon points="55,100 48,108 62,108" fill={color} />
      {/* Balloon body */}
      <ellipse cx="55" cy="54" rx="44" ry="49" fill={color} />
      {/* Bottom shade */}
      <path
        d="M16 64 C22 92 40 103 55 103 C74 103 92 88 97 62 C88 82 70 92 52 92 C35 92 22 80 16 64 Z"
        fill="rgba(0,0,0,0.18)"
      />
      {/* Glossy highlight */}
      <ellipse
        cx="35"
        cy="34"
        rx="10"
        ry="18"
        transform="rotate(-24 35 34)"
        fill="rgba(255,255,255,0.34)"
      />
      <circle cx="28" cy="54" r="3.5" fill="rgba(255,255,255,0.28)" />
    </svg>
    <span className="svg-balloon-label hanzi">{label}</span>
    {keyNum !== undefined && <span className="kbd-corner-badge">{keyNum}</span>}
  </div>
);

/* 2. Kuro Cat in Fishing Boat SVG */
export const OceanBoatSvg: React.FC = () => (
  <svg viewBox="0 0 120 74" width="106" height="65" fill="none">
    {/* Fishing rod */}
    <path d="M78 36 L112 10" stroke="#d97706" strokeWidth="3" strokeLinecap="round" />
    {/* Kuro cat head */}
    <path d="M40 24 L37 11 L49 19 Z" fill="#1e1918" />
    <path d="M62 24 L65 11 L53 19 Z" fill="#1e1918" />
    <ellipse cx="51" cy="28" rx="14" ry="12" fill="#1e1918" />
    <circle cx="46" cy="27" r="2.2" fill="#f5a623" />
    <circle cx="56" cy="27" r="2.2" fill="#f5a623" />
    <polygon points="51,31 49,29 53,29" fill="#e26d6d" />
    {/* Straw hat */}
    <ellipse cx="51" cy="17" rx="17" ry="4" fill="#fbbf24" />
    <path d="M42 17 C42 10 60 10 60 17 Z" fill="#f59e0b" />
    {/* Boat hull */}
    <path d="M16 42 H94 L84 62 H26 Z" fill="#b45309" stroke="#f59e0b" strokeWidth="2" />
    <rect x="24" y="45" width="62" height="5" rx="2.5" fill="#fbbf24" opacity="0.65" />
  </svg>
);

/* 3. Vibrant Colorful Fish SVG */
export const FishSvg: React.FC<{ color: string; accent: string; flip?: boolean }> = ({
  color,
  accent,
  flip = false,
}) => (
  <svg
    viewBox="0 0 92 54"
    width="56"
    height="34"
    fill="none"
    style={{ transform: flip ? 'scaleX(-1)' : undefined, flexShrink: 0 }}
  >
    {/* Tail */}
    <path d="M18 27 L2 10 L7 27 L2 44 Z" fill={accent} />
    {/* Top fin */}
    <path d="M42 10 C48 1 60 3 62 12 Z" fill={accent} />
    {/* Body */}
    <ellipse cx="52" cy="27" rx="34" ry="20" fill={color} />
    {/* Stripes */}
    <path d="M44 9 C40 20 40 34 44 45" stroke={accent} strokeWidth="5" strokeLinecap="round" opacity="0.55" />
    <path d="M56 8 C52 20 52 34 56 46" stroke={accent} strokeWidth="4" strokeLinecap="round" opacity="0.45" />
    {/* Eye */}
    <circle cx="72" cy="22" r="5" fill="#fff" />
    <circle cx="73.5" cy="22" r="2.6" fill="#1e242b" />
    <circle cx="74.5" cy="21" r="1" fill="#fff" />
    {/* Smile */}
    <path d="M78 32 Q83 34 85 30" stroke="rgba(0,0,0,0.35)" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

/* 4. Sleek Racing Car SVG (Kuro vs Bot) with Nitro Flame */
export const RaceCarSvg: React.FC<{
  variant: 'kuro' | 'bot';
  nitro?: boolean;
}> = ({ variant, nitro = false }) => {
  const body = variant === 'kuro' ? '#e25555' : '#3b82f6';
  const roof = variant === 'kuro' ? '#ff8585' : '#93c5fd';
  return (
    <svg viewBox="0 0 116 48" width="84" height="36" fill="none">
      {/* Nitro exhaust flame */}
      {nitro && (
        <g className="nitro-flame-svg">
          <path d="M22 25 L2 19 L10 26 L0 31 L22 33 Z" fill="#f59e0b" />
          <path d="M22 27 L9 24 L14 28 L8 31 L22 31 Z" fill="#fef08a" />
        </g>
      )}
      {/* Spoiler */}
      <path d="M22 22 L16 14 H26 L28 22 Z" fill={body} />
      {/* Chassis */}
      <path
        d="M22 24 C24 19 36 12 52 12 H74 C86 12 96 19 104 24 C109 26 111 31 108 35 H22 C19 35 19 27 22 24 Z"
        fill={body}
      />
      {/* Cockpit glass */}
      <path d="M44 15 H72 L84 24 H38 Z" fill={roof} opacity="0.85" />
      {/* Racing stripe */}
      <rect x="26" y="27" width="76" height="3" rx="1.5" fill="#fff" opacity="0.4" />
      {/* Wheels */}
      <circle cx="38" cy="36" r="8.5" fill="#18181b" stroke="#71717a" strokeWidth="2" />
      <circle cx="38" cy="36" r="3" fill="#e4e4e7" />
      <circle cx="88" cy="36" r="8.5" fill="#18181b" stroke="#71717a" strokeWidth="2" />
      <circle cx="88" cy="36" r="3" fill="#e4e4e7" />
      {/* Headlight */}
      <ellipse cx="105" cy="28" rx="3" ry="2" fill="#fef08a" />
    </svg>
  );
};

/* 5. Kuro Warrior Hero SVG */
export const KuroWarriorSvg: React.FC<{ attacking?: boolean; hurt?: boolean }> = ({
  attacking = false,
  hurt = false,
}) => (
  <svg
    viewBox="0 0 96 96"
    width="82"
    height="82"
    fill="none"
    className={`rpg-sprite ${attacking ? 'rpg-lunge-right' : ''} ${hurt ? 'rpg-hit-flash' : ''}`}
  >
    {/* Aura */}
    <circle cx="48" cy="52" r="38" fill="rgba(245,166,35,0.12)" />
    {/* Staff */}
    <line x1="76" y1="22" x2="72" y2="82" stroke="#d97706" strokeWidth="4.5" strokeLinecap="round" />
    <circle cx="76" cy="20" r="8" fill="#52c48a" />
    <circle cx="74" cy="18" r="2.5" fill="#d1fae5" />
    {/* Cape */}
    <path d="M26 56 L12 82 H44 Z" fill="#c54848" />
    {/* Body */}
    <rect x="30" y="54" width="32" height="28" rx="12" fill="#231f1e" />
    {/* Ears */}
    <path d="M28 34 L24 14 L41 24 Z" fill="#1e1918" />
    <path d="M64 34 L68 14 L51 24 Z" fill="#1e1918" />
    <path d="M30 30 L28 19 L38 25 Z" fill="#e26d6d" />
    <path d="M62 30 L64 19 L54 25 Z" fill="#e26d6d" />
    {/* Head */}
    <ellipse cx="46" cy="40" rx="22" ry="18" fill="#1e1918" />
    {/* Warrior headband */}
    <rect x="25" y="27" width="42" height="6" rx="3" fill="#e25555" />
    <path d="M25 30 L12 24 L15 34 Z" fill="#e25555" />
    {/* Determined eyes */}
    <ellipse cx="38" cy="40" rx="3.8" ry="4.4" fill="#f5a623" />
    <ellipse cx="54" cy="40" rx="3.8" ry="4.4" fill="#f5a623" />
    <circle cx="39" cy="39" r="1.4" fill="#fff" />
    <circle cx="55" cy="39" r="1.4" fill="#fff" />
    {/* Nose */}
    <polygon points="46,46 43.5,43.5 48.5,43.5" fill="#e26d6d" />
  </svg>
);

/* 6. Dragon-Turtle Boss SVG */
export const TurtleBossSvg: React.FC<{ attacking?: boolean; hurt?: boolean }> = ({
  attacking = false,
  hurt = false,
}) => (
  <svg
    viewBox="0 0 110 96"
    width="92"
    height="82"
    fill="none"
    className={`rpg-sprite ${attacking ? 'rpg-lunge-left' : ''} ${hurt ? 'rpg-hit-flash' : ''}`}
  >
    {/* Aura */}
    <circle cx="56" cy="52" r="40" fill="rgba(226,109,109,0.14)" />
    {/* Shell spikes */}
    <polygon points="56,14 64,26 48,26" fill="#f59e0b" />
    <polygon points="78,22 84,35 69,31" fill="#f59e0b" />
    <polygon points="88,42 96,52 82,53" fill="#f59e0b" />
    {/* Heavy Shell */}
    <path d="M36 62 C36 30 88 26 90 62 Z" fill="#166534" stroke="#4ade80" strokeWidth="2.5" />
    <path d="M52 34 L60 58 M72 36 L68 58" stroke="#22c55e" strokeWidth="2" opacity="0.6" />
    {/* Legs */}
    <rect x="42" y="62" width="14" height="16" rx="6" fill="#15803d" />
    <rect x="70" y="62" width="14" height="16" rx="6" fill="#15803d" />
    {/* Boss Head */}
    <ellipse cx="28" cy="46" rx="18" ry="15" fill="#22c55e" />
    {/* Angry eyebrows */}
    <line x1="16" y1="36" x2="26" y2="41" stroke="#14532d" strokeWidth="3.5" strokeLinecap="round" />
    <line x1="38" y1="37" x2="30" y2="41" stroke="#14532d" strokeWidth="3.5" strokeLinecap="round" />
    {/* Glowing red eyes */}
    <circle cx="22" cy="44" r="3.5" fill="#ef4444" />
    <circle cx="33" cy="44" r="3.5" fill="#ef4444" />
    <circle cx="21" cy="43" r="1.2" fill="#fff" />
    <circle cx="32" cy="43" r="1.2" fill="#fff" />
    {/* Fangs */}
    <path d="M16 54 H36" stroke="#14532d" strokeWidth="2.5" strokeLinecap="round" />
    <polygon points="20,54 23,59 26,54" fill="#fff" />
    <polygon points="30,54 33,59 35,54" fill="#fff" />
  </svg>
);
