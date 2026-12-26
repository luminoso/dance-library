import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

/** Every field takes its look from here. On a phone or tablet each stands 44px tall. */
export const fieldClass = cva(
  "min-h-11 rounded-control border transition disabled:text-ink-disabled",
  {
    variants: {
      look: {
        form: "bg-base px-4 py-2 text-body lg:min-h-10",
        /** Rows of the moves list, which have little room. */
        compact: "bg-base px-2 py-2 text-small lg:min-h-9",
        filter: "bg-raised px-4 py-2 text-body text-ink lg:min-h-10",
      },
      /** An applied filter. */
      active: { true: "border-signal", false: "border-hairline" },
    },
    defaultVariants: { look: "form", active: false },
  },
);

type Look = VariantProps<typeof fieldClass>;

export const Input = ({ look, active, className, ...rest }: ComponentProps<"input"> & Look) => (
  <input type="text" {...rest} className={fieldClass({ look, active, className })} />
);

export const Textarea = ({ className, ...rest }: ComponentProps<"textarea">) => (
  <textarea {...rest} className={fieldClass({ className })} />
);

const LABEL_CLASS = {
  form: "block text-small font-medium text-ink-muted",
  filter: "mb-1 block text-micro text-ink-muted",
};

type LabelProps = ComponentProps<"label"> & { htmlFor: string; look?: keyof typeof LABEL_CLASS };

export const Label = ({
  look = "form",
  className = "",
  htmlFor,
  children,
  ...rest
}: LabelProps) => (
  <label {...rest} htmlFor={htmlFor} className={`${LABEL_CLASS[look]} ${className}`}>
    {children}
  </label>
);
