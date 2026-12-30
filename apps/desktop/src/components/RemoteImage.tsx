import { useState } from "react";

interface RemoteImageProps {
  src: string;
  alt: string;
  className?: string;
  /** 실패했을 때 회색 자리에 붙일 test id */
  fallbackTestId?: string;
}

/** 외부 이미지. 못 받으면 같은 크기의 회색 자리를 둔다. */
export function RemoteImage({ src, alt, className = "", fallbackTestId }: RemoteImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  if (failedSrc === src) {
    return (
      <div
        aria-hidden="true"
        data-testid={fallbackTestId}
        className={`shrink-0 bg-air-surface-2 ${className}`}
      />
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      draggable={false}
      onError={() => setFailedSrc(src)}
      className={`shrink-0 object-cover ${className}`}
    />
  );
}
