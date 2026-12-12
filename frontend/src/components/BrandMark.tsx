interface BrandMarkProps {
  compact?: boolean;
}

export function BrandMark({ compact = false }: BrandMarkProps) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width="30"
        height="30"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="64" height="64" rx="14" fill="#141416" />
        <rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="12"
          stroke="#1ED760"
          strokeOpacity="0.4"
          strokeWidth="2"
        />
        <path
          d="M16 44L25 20H30L39 44H34.2L32.2 38.2H22.8L20.8 44H16ZM24.2 34.2H30.8L27.5 24.8L24.2 34.2Z"
          fill="#F5F3EE"
        />
        <rect x="43" y="20" width="4.5" height="24" rx="2" fill="#1ED760" />
        <rect x="49.5" y="27" width="4.5" height="17" rx="2" fill="#1ED760" fillOpacity="0.65" />
      </svg>
      {!compact && (
        <span className="font-display text-base font-extrabold tracking-[0.14em] text-warmwhite">
          AFTERHOURS
        </span>
      )}
    </span>
  );
}
