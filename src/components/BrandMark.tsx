export function BrandMark({ showWordmark = true }: { showWordmark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg
        width="34"
        height="34"
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="36" height="36" rx="9" fill="#153F35" />
        <circle cx="16.5" cy="16.5" r="7" stroke="#D5EBAC" strokeWidth="2.2" />
        <path
          d="M13.5 16.5L15.6 18.6L19.8 14.3"
          stroke="#D5EBAC"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M21.8 21.8L26.2 26.2"
          stroke="#D5EBAC"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
      {showWordmark && (
        <span className="font-display text-xl font-extrabold tracking-tight text-[#17251F]">
          reclaim<span className="text-[#153F35]">.</span>
        </span>
      )}
    </span>
  );
}
