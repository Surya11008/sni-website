import { useId } from 'react';

export default function AttIcon({ className = 'w-6 h-6' }) {
  const uid = useId();
  const bgId = `att-bg-${uid}`;
  const bar1Id = `att-bar1-${uid}`;
  const bar2Id = `att-bar2-${uid}`;
  const bar3Id = `att-bar3-${uid}`;
  const badgeId = `att-badge-${uid}`;
  const glowId = `att-glow-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6366f1" />
          <stop offset="52%" stopColor="#8b5cf6" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
        <linearGradient id={bar1Id} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="100%" stopColor="#fbbf24" />
        </linearGradient>
        <linearGradient id={bar2Id} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#fbcfe8" />
          <stop offset="100%" stopColor="#f472b6" />
        </linearGradient>
        <linearGradient id={bar3Id} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#e0e7ff" />
        </linearGradient>
        <linearGradient id={badgeId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="100%" stopColor="#059669" />
        </linearGradient>
        <radialGradient id={glowId} cx="25%" cy="20%" r="65%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="512" height="512" rx="124" fill={`url(#${bgId})`} />
      <rect width="512" height="512" rx="124" fill={`url(#${glowId})`} />

      <rect
        x="64"
        y="96"
        width="384"
        height="344"
        rx="56"
        fill="#ffffff"
        fillOpacity="0.16"
        stroke="#ffffff"
        strokeOpacity="0.28"
        strokeWidth="4"
      />

      <circle cx="148" cy="144" r="12" fill="#fde68a" />
      <circle cx="192" cy="144" r="12" fill="#f9a8d4" />
      <circle cx="236" cy="144" r="12" fill="#67e8f9" />

      <rect x="114" y="286" width="66" height="110" rx="24" fill={`url(#${bar1Id})`} />
      <rect x="206" y="232" width="66" height="164" rx="24" fill={`url(#${bar2Id})`} />
      <rect x="298" y="180" width="66" height="216" rx="24" fill={`url(#${bar3Id})`} />

      <path
        d="M114 198 L121 214 L137 221 L121 228 L114 244 L107 228 L91 221 L107 214 Z"
        fill="#ffffff"
        fillOpacity="0.9"
      />

      <circle cx="388" cy="128" r="68" fill={`url(#${badgeId})`} stroke="#ffffff" strokeWidth="14" />
      <path
        d="M356 128 L378 150 L422 106"
        fill="none"
        stroke="#ffffff"
        strokeWidth="16"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
