import React, { useState } from 'react';
import { Home } from 'lucide-react';

interface ArchImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
  decoding?: 'sync' | 'async' | 'auto';
  fetchPriority?: 'high' | 'low' | 'auto';
}

export const ArchImage: React.FC<ArchImageProps> = ({
  src,
  alt,
  className = '',
  loading = 'lazy',
  decoding = 'async',
  fetchPriority = 'auto',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#2B2621] via-[#3A3229] to-[#1D1A17] text-[#D4B47C]/80 p-6 text-center ${className}`}
      >
        <Home className="w-7 h-7 mb-2 stroke-[1.25]" aria-hidden="true" />
        <span className="font-serif text-base text-[#FBF9F5]/90 leading-snug max-w-[20ch]">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding={decoding}
      fetchPriority={fetchPriority}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
