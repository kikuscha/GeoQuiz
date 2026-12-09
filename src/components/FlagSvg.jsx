import { memo } from 'react';

export const FlagSvg = memo(function FlagSvg({ svg, name, className = '' }) {
  return (
    <div
      role="img"
      aria-label={`Flag of ${name}`}
      className={`overflow-hidden [&>svg]:w-full [&>svg]:h-full [&>svg]:block ${className}`}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
});

export const CountrySilhouette = memo(function CountrySilhouette({ path, name, className = '' }) {
  return (
    <svg
      role="img"
      aria-label={`Silhouette of ${name}`}
      viewBox="0 0 200 200"
      className={`block ${className}`}
    >
      <defs>
        <pattern id="atlas-grid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path
            d="M 20 0 L 0 0 0 20"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.6"
            opacity="0.1"
          />
        </pattern>
      </defs>
      <rect width="200" height="200" fill="url(#atlas-grid)" rx="16" />
      <path
        d={path}
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        className="text-indigo-500 dark:text-cyan-400 drop-shadow-[0_6px_14px_rgba(99,102,241,0.28)]"
      />
    </svg>
  );
});
