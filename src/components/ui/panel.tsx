import type { ComponentProps } from "react";

export const Panel = ({ className = "p-6", ...rest }: ComponentProps<"div">) => (
  <div {...rest} className={`rounded-control border border-hairline bg-surface ${className}`} />
);

const BADGE_TONE = {
  neutral: "bg-raised text-ink-muted",
  strong: "bg-raised text-ink",
  ok: "bg-ok/15 text-ok",
  error: "bg-error/15 text-error",
};

type BadgeProps = ComponentProps<"span"> & { tone?: keyof typeof BADGE_TONE };

/** A label, never a control. */
export const Badge = ({ tone = "neutral", className = "", ...rest }: BadgeProps) => (
  <span
    {...rest}
    className={`inline-block rounded-full px-3 py-1 text-micro ${BADGE_TONE[tone]} ${className}`}
  />
);

/** A bar of the page that is loading. */
export const Bar = ({ className }: { className: string }) => (
  <div className={`max-w-full rounded-control bg-skeleton ${className}`} />
);
