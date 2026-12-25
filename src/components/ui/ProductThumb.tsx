'use client';

import React, { useState } from 'react';

interface ProductThumbProps {
    src?: string;
    alt: string;
    className?: string;
    fallback?: React.ReactNode;
}

export const ProductThumb: React.FC<ProductThumbProps> = ({
    src,
    alt,
    className,
    fallback = '🛒',
}) => {
    const [failedSrc, setFailedSrc] = useState<string | null>(null);
    const failed = failedSrc === src;

    return (
        <div className={className}>
            {!src || failed ? (
                fallback
            ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                    src={src}
                    alt={alt}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={() => setFailedSrc(src)}
                />
            )}
        </div>
    );
};