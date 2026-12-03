import React from 'react';

export function InkspireLogo({ showWordmark = true, size = 'md', className = '' }) {
  const dims = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const textSize = size === 'sm' ? 'text-xl' : size === 'lg' ? 'text-3xl' : 'text-2xl';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={dims}
        aria-hidden="true"
      >
        <rect x="2" y="2" width="36" height="36" rx="9" fill="#1A1816" />
        {/* Stylized fountain-pen nib & ink droplet */}
        <path
          d="M20 8.5L28.5 21.5L23.5 31.5H16.5L11.5 21.5L20 8.5Z"
          stroke="#FAF8F5"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <path d="M20 8.5V20.5" stroke="#FAF8F5" strokeWidth="1.9" strokeLinecap="round" />
        <circle cx="20" cy="22.5" r="2.4" fill="#B84A2F" />
      </svg>
      {showWordmark && (
        <span className={`font-serif font-semibold tracking-tight text-[#1A1816] ${textSize}`}>
          Inkspire
        </span>
      )}
    </span>
  );
}
