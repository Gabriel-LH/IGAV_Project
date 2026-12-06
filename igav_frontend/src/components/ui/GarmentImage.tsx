'use client';

import React, { useState } from 'react';
import Image from 'next/image';

const DEFAULT_FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1566174053879-31528523f8ae?q=80&w=800&auto=format&fit=crop';

interface GarmentImageProps {
  src?: string;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
}

/**
 * Imagen optimizada de prenda usando next/image con relleno responsivo,
 * soporte automático para URLs externas o data URIs y respaldo seguro ante errores de red.
 */
export const GarmentImage: React.FC<GarmentImageProps> = ({
  src,
  alt,
  className = 'object-cover object-center',
  sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw',
  priority = false,
}) => {
  const initialSrc = src && src.trim().length > 0 ? src.trim() : DEFAULT_FALLBACK_IMAGE;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const effectiveSrc = failedSrc === initialSrc ? DEFAULT_FALLBACK_IMAGE : initialSrc;
  const isInlineOrLocal =
    effectiveSrc.startsWith('data:') ||
    effectiveSrc.startsWith('blob:') ||
    effectiveSrc.startsWith('/');

  return (
    <Image
      src={effectiveSrc}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      unoptimized={isInlineOrLocal}
      className={className}
      onError={() => {
        if (effectiveSrc !== DEFAULT_FALLBACK_IMAGE) {
          setFailedSrc(initialSrc);
        }
      }}
    />
  );
};
