import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps, ReactNode } from "react";

/** Also for links that look like a button. On a phone or tablet every button stands 44px tall. */
export const buttonClass = cva(
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control font-semibold transition disabled:border-hairline disabled:bg-raised disabled:text-ink-disabled lg:min-h-0",
  {
    variants: {
      variant: {
        primary: "bg-signal text-base hover:bg-signal-pressed",
        secondary: "border border-hairline bg-surface text-ink hover:border-ink-muted",
        danger: "border border-error bg-surface text-error hover:bg-error/10",
      },
      size: { sm: "px-3 py-2 text-small", md: "px-6 py-2 text-body" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

// A loading indicator has to move, so this one animation is exempt from the reduced-motion rule the
// rest of the system honours.
const Spinner = () => (
  <svg className="size-4 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true">
    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    <path
      className="opacity-75"
      fill="currentColor"
      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
    />
  </svg>
);

type ButtonProps = ComponentProps<"button"> &
  VariantProps<typeof buttonClass> & { pending?: boolean; icon?: ReactNode };

export function Button({
  variant,
  size,
  pending = false,
  icon,
  disabled,
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || pending}
      className={buttonClass({ variant, size, className })}
    >
      {pending ? <Spinner /> : icon}
      {children}
    </button>
  );
}

type IconButtonProps = Omit<ComponentProps<"button">, "title"> & {
  label: string;
  destructive?: boolean;
};

export const iconButtonClass = (destructive = false) =>
  `inline-flex shrink-0 items-center justify-center rounded-control p-3 transition lg:p-2 ${
    destructive ? "text-error hover:bg-error/10" : "text-ink-muted hover:bg-raised hover:text-ink"
  }`;

export const IconButton = ({ label, destructive, className = "", ...rest }: IconButtonProps) => (
  <button
    type="button"
    {...rest}
    aria-label={label}
    title={label}
    className={`${iconButtonClass(destructive)} ${className}`}
  />
);
