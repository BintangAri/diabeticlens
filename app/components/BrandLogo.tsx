import { useId } from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export default function BrandLogo({ size = 36, className = '' }: BrandLogoProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `dl-bg-${uid}`;
  const dropId = `dl-drop-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="12" y1="8" x2="116" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2563EB" />
          <stop offset="55%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
        <linearGradient id={dropId} x1="58" y1="34" x2="58" y2="76" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#DBEAFE" />
        </linearGradient>
      </defs>

      <rect x="6" y="6" width="116" height="116" rx="28" fill={`url(#${bgId})`} />
      <path
        d="M26 40V30C26 27.79 27.79 26 30 26H40"
        stroke="#FFFFFF"
        strokeOpacity="0.55"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M88 26H98C100.21 26 102 27.79 102 30V40"
        stroke="#FFFFFF"
        strokeOpacity="0.55"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M26 88V98C26 100.21 27.79 102 30 102H40"
        stroke="#FFFFFF"
        strokeOpacity="0.55"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle
        cx="58"
        cy="56"
        r="27"
        stroke="#FFFFFF"
        strokeWidth="7.5"
        fill="#FFFFFF"
        fillOpacity="0.14"
      />
      <path d="M78 76L98 96" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" />
      <path
        d="M58 37C58 37 45 52.2 45 60.5C45 67.68 50.82 73.5 58 73.5C65.18 73.5 71 67.68 71 60.5C71 52.2 58 37 58 37Z"
        fill={`url(#${dropId})`}
      />
      <path
        d="M58 53.5V65.5M52 59.5H64"
        stroke="#2563EB"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
