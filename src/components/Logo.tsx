interface BrandMarkProps {
  size?: number;
  className?: string;
  /** Декоративный знак рядом с текстом бренда — скрыт от скринридеров. */
  decorative?: boolean;
}

export function BrandMark({ size = 32, className, decorative = true }: BrandMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : "AI Coach"}
      aria-hidden={decorative ? "true" : undefined}
      focusable="false"
    >
      <rect width="64" height="64" rx="16" fill="#2563EB" />
      <path
        d="M10 34h10l5-14 8 26 6-18 4 6h11"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="50" cy="17" r="4" fill="#86EFAC" />
    </svg>
  );
}
