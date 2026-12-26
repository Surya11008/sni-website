import { useId } from 'react';

export default function CareIcon({ className = 'w-6 h-6' }) {
  const uid = useId();
  const bgId = `care-bg-${uid}`;
  const heartId = `care-heart-${uid}`;
  const shineId = `care-shine-${uid}`;
  const starId = `care-star-${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF5F8" />
          <stop offset="50%" stopColor="#F3EEFF" />
          <stop offset="100%" stopColor="#EBF7FF" />
        </linearGradient>
        <linearGradient id={heartId} x1="90" y1="100" x2="430" y2="430" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF5C8A" />
          <stop offset="52%" stopColor="#EC4899" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
        <linearGradient id={shineId} x1="140" y1="120" x2="260" y2="270" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={starId} x1="210" y1="195" x2="302" y2="305" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF4B8" />
          <stop offset="50%" stopColor="#FBBF24" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>

      <rect x="20" y="20" width="472" height="472" rx="116" fill={`url(#${bgId})`} />
      <rect x="26" y="26" width="460" height="460" rx="110" stroke="#FFFFFF" strokeWidth="8" fill="none" opacity="0.9" />

      <circle cx="104" cy="112" r="14" fill="#34D399" opacity="0.85" />
      <circle cx="414" cy="108" r="18" fill="#60A5FA" opacity="0.85" />
      <circle cx="426" cy="396" r="13" fill="#FBBF24" opacity="0.9" />
      <circle cx="96" cy="384" r="11" fill="#F472B6" opacity="0.75" />

      <path d="M396 156 L402 170 L416 176 L402 182 L396 196 L390 182 L376 176 L390 170 Z" fill="#A78BFA" />
      <path d="M116 320 L121 331 L132 336 L121 341 L116 352 L111 341 L100 336 L111 331 Z" fill="#34D399" />

      <path
        d="M256 414 C250 414 244 411 239 407 C160 344 104 290 104 214 C104 156 149 112 204 112 C228 112 246 122 256 135 C266 122 284 112 308 112 C363 112 408 156 408 214 C408 290 352 344 273 407 C268 411 262 414 256 414 Z"
        fill={`url(#${heartId})`}
      />
      <path
        d="M138 206 C138 166 168 138 204 138 C218 138 231 143 241 151 C215 162 191 187 182 224 C162 228 138 222 138 206 Z"
        fill={`url(#${shineId})`}
      />

      <path
        d="M256 184 C262 226 274 238 316 244 C274 250 262 262 256 304 C250 262 238 250 196 244 C238 238 250 226 256 184 Z"
        fill={`url(#${starId})`}
      />
      <circle cx="256" cy="244" r="14" fill="#FFFBEB" />
    </svg>
  );
}
