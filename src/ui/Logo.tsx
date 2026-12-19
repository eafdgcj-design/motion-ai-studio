export const Logo: React.FC<{ size?: number }> = ({ size = 34 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <rect width="40" height="40" rx="12" fill="#173F5F" />
    <path d="M8 27c4.5 0 6-9 10.5-9S24 27 32 27" stroke="#55A99A" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M16.6 15.8v8.4c0 .8.9 1.3 1.6.9l6.4-4.2a1 1 0 0 0 0-1.8l-6.4-4.2a1 1 0 0 0-1.6.9Z" fill="#E9B96E" />
  </svg>
);

export default Logo;
