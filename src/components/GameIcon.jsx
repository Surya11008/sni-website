export default function GameIcon({ className = 'w-6 h-6' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sni-game-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4f46e5" />
          <stop offset="100%" stopColor="#0ea5e9" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#sni-game-bg)" />
      <rect
        x="11"
        y="20"
        width="42"
        height="24"
        rx="12"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3.8"
        strokeLinejoin="round"
      />
      <path d="M22 27v10M17 32h10" stroke="#ffffff" strokeWidth="3.6" strokeLinecap="round" />
      <circle cx="42" cy="27.5" r="2.4" fill="#ffffff" />
      <circle cx="46.5" cy="32" r="2.4" fill="#ffffff" />
      <circle cx="42" cy="36.5" r="2.4" fill="#ffffff" />
      <circle cx="37.5" cy="32" r="2.4" fill="#ffffff" />
    </svg>
  );
}
