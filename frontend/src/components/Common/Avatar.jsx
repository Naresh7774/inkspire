import React from 'react';
import { BadgeCheck } from 'lucide-react';
import { getInitials } from '../../utils/format';

export function Avatar({ src, name = '', size = 'md', verified = false, className = '' }) {
  const sizes = {
    xs: 'w-6 h-6 text-[10px]',
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-14 h-14 text-base',
    xl: 'w-20 h-20 text-xl',
  };

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {src ? (
        <img
          src={src}
          alt={name || 'Author avatar'}
          className={`${sizes[size] || sizes.md} rounded-full object-cover border border-[#E6DFD5] bg-[#F2EDE6]`}
        />
      ) : (
        <div
          className={`${sizes[size] || sizes.md} rounded-full bg-[#1A1816] text-[#FAF8F5] font-medium flex items-center justify-center border border-[#E6DFD5]`}
        >
          {getInitials(name)}
        </div>
      )}
      {verified && (
        <span
          title="Verified writer"
          className="absolute -bottom-0.5 -right-0.5 bg-[#FAF8F5] rounded-full p-0.5"
        >
          <BadgeCheck className="w-3.5 h-3.5 text-[#2A5C45] fill-[#2A5C45]/15" />
        </span>
      )}
    </div>
  );
}
