import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';

interface BookCoverProps {
  src: string;
  fallbackSrc?: string;
  alt: string;
  title?: string;
  className?: string;
}

export function BookCover({
  src,
  fallbackSrc,
  alt,
  title,
  className = '',
}: BookCoverProps) {
  const [activeSrc, setActiveSrc] = useState(src || fallbackSrc || '');
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setActiveSrc(src || fallbackSrc || '');
    setHasError(false);
  }, [src, fallbackSrc]);

  if (hasError || !activeSrc) {
    return (
      <div
        className={`w-full h-full bg-gradient-to-br from-[#EFECE4] to-[#E2DDD2] flex flex-col items-center justify-center p-6 text-center ${className}`}
      >
        <BookOpen className="w-8 h-8 text-[#5C564E] mb-3" aria-hidden="true" />
        {title && (
          <span className="font-display text-sm font-medium text-[#1C1A17] line-clamp-3">
            {title}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => {
        if (fallbackSrc && activeSrc !== fallbackSrc) {
          setActiveSrc(fallbackSrc);
        } else {
          setHasError(true);
        }
      }}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}
