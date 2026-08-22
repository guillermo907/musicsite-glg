import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

const vectorProps = {
  "aria-hidden": true,
  fill: "none",
  focusable: false,
  stroke: "currentColor",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  strokeWidth: 1.8
} as const;

export function ArrowUpRightIcon(props: IconProps) {
  return (
    <svg {...vectorProps} viewBox="0 0 24 24" {...props}>
      <path d="M7 17 17 7" />
      <path d="M8 7h9v9" />
    </svg>
  );
}

export function ChevronUpIcon(props: IconProps) {
  return (
    <svg {...vectorProps} viewBox="0 0 24 24" {...props}>
      <path d="m6.5 14.5 5.5-5 5.5 5" />
    </svg>
  );
}

export function ChevronDownIcon(props: IconProps) {
  return (
    <svg {...vectorProps} viewBox="0 0 24 24" {...props}>
      <path d="m6.5 9.5 5.5 5 5.5-5" />
    </svg>
  );
}

export function GripIcon(props: IconProps) {
  return (
    <svg {...vectorProps} viewBox="0 0 24 24" {...props}>
      <circle cx="8" cy="7" r="1" fill="currentColor" stroke="none" />
      <circle cx="16" cy="7" r="1" fill="currentColor" stroke="none" />
      <circle cx="8" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="16" cy="12" r="1" fill="currentColor" stroke="none" />
      <circle cx="8" cy="17" r="1" fill="currentColor" stroke="none" />
      <circle cx="16" cy="17" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function SunIcon(props: IconProps) {
  return (
    <svg {...vectorProps} viewBox="0 0 24 24" {...props}>
      <circle cx="12" cy="12" r="3.4" />
      <path d="M12 2.5v2.1M12 19.4v2.1M2.5 12h2.1M19.4 12h2.1" />
      <path d="m5.3 5.3 1.5 1.5m10.4 10.4 1.5 1.5M18.7 5.3l-1.5 1.5M6.8 17.2l-1.5 1.5" />
    </svg>
  );
}

export function MoonIcon(props: IconProps) {
  return (
    <svg {...vectorProps} viewBox="0 0 24 24" {...props}>
      <path d="M20 15.2A8.1 8.1 0 0 1 8.8 4a8.2 8.2 0 1 0 11.2 11.2Z" />
    </svg>
  );
}

export function PlayIcon(props: IconProps) {
  return (
    <svg
      {...vectorProps}
      fill="currentColor"
      stroke="none"
      viewBox="0 0 24 24"
      {...props}
    >
      <path d="M8.2 5.8c0-1 1.1-1.6 2-1.1l8.1 5.2c.8.5.8 1.7 0 2.2l-8.1 5.2c-.9.6-2-.1-2-1.1V5.8Z" />
    </svg>
  );
}

export function OrbitIcon(props: IconProps) {
  return (
    <svg {...vectorProps} viewBox="0 0 24 24" {...props}>
      <ellipse cx="12" cy="12" rx="9" ry="4.7" transform="rotate(-24 12 12)" />
      <circle cx="16.9" cy="8.5" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function NumberMarker({
  className,
  value
}: {
  className?: string;
  value: string;
}) {
  return (
    <span className={className} data-vector-marker>
      <svg
        aria-hidden="true"
        fill="none"
        focusable="false"
        viewBox="0 0 46 58"
      >
        <path
          d="M25.5 2.5C36 4.8 43.2 15.8 42.5 30.2 41.7 45.8 33.3 56 22.7 55.4 11.5 54.7 3.8 43.6 3.5 29.1 3.2 14.9 13.8-.1 25.5 2.5Z"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span>{value}</span>
    </span>
  );
}
