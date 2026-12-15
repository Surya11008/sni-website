import { useId } from 'react';

export default function CountIcon({ className = 'w-6 h-6' }) {
  const maskId = useId();
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" fill="#16a34a" />
      <g transform="translate(10 10) scale(1.375)">
        <defs>
          <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="32">
            <rect width="32" height="32" fill="white" />
            <path d="M10.4 7.5H15.4M12.9 5V10" stroke="black" strokeWidth="2.1" strokeLinecap="round" />
            <path d="M18.2 6.2L19.9 4.8V10.2M18.2 10.2H21.6" stroke="black" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          </mask>
        </defs>
        <path
          d="M11 2H21C22.933 2 24.5 3.567 24.5 5.5V9.5C24.5 11.433 22.933 13 21 13H16.2L11.8 15.6L13.2 13H11C9.067 13 7.5 11.433 7.5 9.5V5.5C7.5 3.567 9.067 2 11 2Z"
          fill="#ffffff"
          mask={`url(#${maskId})`}
        />
        <circle cx="7.5" cy="19" r="3" fill="#ffffff" />
        <path d="M2 28.5C2 25.1 4.4 23.2 7.5 23.2C10.6 23.2 13 25.1 13 28.5C13 29.05 12.55 29.5 12 29.5H3C2.45 29.5 2 29.05 2 28.5Z" fill="#ffffff" />
        <circle cx="24.5" cy="19" r="3" fill="#ffffff" />
        <path d="M19 28.5C19 25.1 21.4 23.2 24.5 23.2C27.6 23.2 30 25.1 30 28.5C30 29.05 29.55 29.5 29 29.5H20C19.45 29.5 19 29.05 19 28.5Z" fill="#ffffff" />
      </g>
    </svg>
  );
}
