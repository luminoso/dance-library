import React from 'react';

const VARIANT_CLASS = {
  primary: 'bg-signal text-base hover:bg-signal-pressed',
  secondary: 'bg-surface border border-hairline text-ink hover:border-ink-muted',
  danger: 'bg-surface border border-error text-error hover:bg-error/10',
};

const SIZE_CLASS = {
  sm: 'px-3 py-2 text-small',
  md: 'px-6 py-2 text-body',
};

// A loading indicator has to move, so this one animation is exempt from the
// reduced-motion rule the rest of the system honours.
const Spinner = () => (
  <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
  </svg>
);

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof VARIANT_CLASS;
  size?: keyof typeof SIZE_CLASS;
  pending?: boolean;
  icon?: React.ReactNode;
}

const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  pending = false,
  icon,
  disabled,
  type = 'button',
  className = '',
  children,
  ...rest
}) => (
  <button
    {...rest}
    type={type}
    disabled={disabled || pending}
    className={`inline-flex items-center justify-center gap-2 rounded-control font-semibold transition disabled:bg-raised disabled:text-ink-disabled disabled:border-hairline ${VARIANT_CLASS[variant]} ${SIZE_CLASS[size]} ${className}`}
  >
    {pending ? <Spinner /> : icon}
    {children}
  </button>
);

export default Button;
