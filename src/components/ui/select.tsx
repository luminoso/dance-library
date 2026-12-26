import type { VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { fieldClass } from "./field";

/** The browser's own select: phones bring their picker, and moves group under their dance (ADR 0005). */
export const Select = ({
  look,
  active,
  className = "",
  ...rest
}: ComponentProps<"select"> & VariantProps<typeof fieldClass>) => (
  <select
    {...rest}
    // Counts live inside the option text, so the figures line up there.
    className={fieldClass({ look, active, className: `truncate tabular-nums ${className}` })}
  />
);
