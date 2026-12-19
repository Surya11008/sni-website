import { useId } from 'react';

export default function InfoIcon({ className = 'w-6 h-6' }) {
  const uid = useId();
  const bgId = `info-bg-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={bgId} cx="50%" cy="46%" r="72%">
          <stop offset="0%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#172d75" />
        </radialGradient>
      </defs>
      <rect width="512" height="512" rx="108" fill={`url(#${bgId})`} />
      <circle cx="256" cy="140" r="30" fill="#f59e0b" />
      <rect x="228" y="198" width="56" height="176" rx="14" fill="#ffffff" />
      <path
        d="M148 346 Q256 436 364 346"
        fill="none"
        stroke="#f59e0b"
        strokeWidth="18"
        strokeLinecap="round"
      />
    </svg>
  );
}
