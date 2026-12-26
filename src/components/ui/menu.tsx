import { Menu as Base } from "@base-ui/react/menu";
import { EllipsisVertical } from "lucide-react";
import type { ReactNode } from "react";
import { iconButtonClass } from "./button";
import { POPUP_CLASS } from "./looks";

export type MenuItem = {
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  destructive?: boolean;
};

/** The actions of one row, behind three dots. */
export const RowMenu = ({ label, items }: { label: string; items: MenuItem[] }) => (
  <Base.Root>
    <Base.Trigger aria-label={label} title={label} className={iconButtonClass()}>
      <EllipsisVertical className="size-5" />
    </Base.Trigger>
    <Base.Portal>
      <Base.Positioner align="end" sideOffset={4} className="z-40 outline-hidden">
        <Base.Popup className={POPUP_CLASS}>
          {items.map((item) => (
            <Base.Item
              key={item.label}
              onClick={item.onSelect}
              className={`flex min-h-11 cursor-pointer items-center gap-2 px-3 py-2 text-small outline-hidden transition select-none lg:min-h-0 ${
                item.destructive
                  ? "text-error data-highlighted:bg-error/10"
                  : "text-ink data-highlighted:bg-surface"
              }`}
            >
              {item.icon}
              {item.label}
            </Base.Item>
          ))}
        </Base.Popup>
      </Base.Positioner>
    </Base.Portal>
  </Base.Root>
);
