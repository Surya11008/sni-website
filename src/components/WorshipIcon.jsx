import { useId } from 'react';

export default function WorshipIcon({ className = 'w-6 h-6' }) {
  const uid = useId();
  const bgId = `worship-bg-${uid}`;
  const handLightId = `worship-hl-${uid}`;
  const handShadowId = `worship-hs-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#8c582d" />
          <stop offset="100%" stopColor="#5a3314" />
        </linearGradient>
        <linearGradient id={handLightId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff8ee" />
          <stop offset="100%" stopColor="#edd5b8" />
        </linearGradient>
        <linearGradient id={handShadowId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f5e3cc" />
          <stop offset="100%" stopColor="#dfc09b" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="112" fill={`url(#${bgId})`} />
      <g stroke="#f6dfc0" strokeWidth="11" strokeLinecap="round" opacity="0.55">
        <line x1="256" y1="54" x2="256" y2="86" />
        <line x1="184" y1="74" x2="200" y2="102" />
        <line x1="328" y1="74" x2="312" y2="102" />
      </g>
      <path
        d="M252 114c-14 0-24 10-28 24l-36 130c-4 14-12 26-24 34l-36 24 32 54 68-36c16-9 24-24 24-44V114z"
        fill={`url(#${handLightId})`}
      />
      <path
        d="M260 114c14 0 24 10 28 24l36 130c4 14 12 26 24 34l36 24-32 54-68-36c-16-9-24-24-24-44V114z"
        fill={`url(#${handShadowId})`}
      />
      <path
        d="M252 178c-12 10-18 26-18 46v62"
        fill="none"
        stroke="#caa276"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M260 178c12 10 18 26 18 46v62"
        fill="none"
        stroke="#bc9266"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <line x1="256" y1="116" x2="256" y2="338" stroke="#b98a5b" strokeWidth="5" strokeLinecap="round" />
      <path
        d="M110 342c-10 6-14 20-7 30l24 38c6 10 19 13 29 7l44-27-38-64-52 16z"
        fill="#d8b58b"
      />
      <path
        d="M402 342c10 6 14 20 7 30l-24 38c-6 10-19 13-29 7l-44-27 38-64 52 16z"
        fill="#c7a074"
      />
    </svg>
  );
}
