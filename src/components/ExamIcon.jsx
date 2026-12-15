export default function ExamIcon({ className = 'w-6 h-6' }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sni-exam-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#4f46e5" />
          <stop offset="100%" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#sni-exam-bg)" />
      <g
        fill="none"
        stroke="#ffffff"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M50 26L32 17L14 26L32 35L50 26Z" />
        <path d="M50 26V37" />
        <path d="M21 30V41C21 44.5 25.9 47.5 32 47.5C38.1 47.5 43 44.5 43 41V30" />
      </g>
    </svg>
  );
}
