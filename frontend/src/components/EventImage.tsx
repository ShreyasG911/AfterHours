import { useState } from 'react';

interface EventImageProps {
  src: string;
  alt: string;
  className?: string;
  loading?: 'eager' | 'lazy';
}

export function EventImage({ src, alt, className = '', loading = 'lazy' }: EventImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex items-end justify-between bg-gradient-to-br from-[#1b221e] via-[#141416] to-[#0b0b0c] p-4 ${className}`}
      >
        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-accent/80">
          AFTERHOURS LIVE
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
