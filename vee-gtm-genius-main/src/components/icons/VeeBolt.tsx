import React from 'react';

interface VeeBoltProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
}

export function VeeBolt({ size = 24, className, ...props }: VeeBoltProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      {...props}
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M11.3339 3.40762L4.9067 12.2605C4.44809 12.8919 4.89923 13.7765 5.67915 13.7765H10.9369V19.335C10.9369 20.2596 12.1222 20.6454 12.6658 19.8953L19.093 11.0434C19.5516 10.412 19.1005 9.52654 18.3205 9.52654H13.0619V3.96898C13.0619 3.04335 11.8774 2.65852 11.3339 3.40762Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="1.44"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
