import { Tabs as Base } from "@base-ui/react/tabs";
import type { ReactNode } from "react";
import { TAB_ROW_CLASS, tabClass } from "./looks";

export function Tabs<Value extends string>({
  label,
  value,
  onChange,
  tabs,
  children,
}: {
  label: string;
  value: Value;
  onChange: (value: Value) => void;
  tabs: { value: Value; label: string }[];
  children: ReactNode;
}) {
  return (
    <Base.Root value={value} onValueChange={(next: Value) => onChange(next)}>
      <Base.List
        aria-label={label}
        activateOnFocus
        className={`mb-6 flex gap-2 overflow-x-auto ${TAB_ROW_CLASS}`}
      >
        {tabs.map((tab) => (
          <Base.Tab
            key={tab.value}
            value={tab.value}
            className={tabClass(
              tab.value === value,
              "min-h-11 px-4 py-2 whitespace-nowrap focus-visible:-outline-offset-2 lg:min-h-0",
            )}
          >
            {tab.label}
          </Base.Tab>
        ))}
      </Base.List>
      <Base.Panel value={value} tabIndex={-1}>
        {children}
      </Base.Panel>
    </Base.Root>
  );
}
