export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <path
        d="M14 24 32 14l18 10v18L32 52 14 42z M14 24l18 10 18-10 M32 34v18"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinejoin="round"
        className="text-primary"
      />
      <rect x="36" y="38" width="10" height="8" rx="1.5" className="fill-cab" />
    </svg>
  );
}
