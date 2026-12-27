import type { ReactNode } from "react";
import { Bar } from "./panel";

export const CELL_CLASS = "px-4 py-2";
/** For tables of names and numbers, which on a phone need the room for the names. */
export const COMPACT_CELL_CLASS = `${CELL_CLASS} max-md:px-2`;
export const TH_CLASS = "text-left text-micro font-medium text-ink-muted";
export const ROW_CLASS = "border-t border-hairline hover:bg-raised/50";

/** A column header that sorts. `direction` is set on the column the table is sorted by. */
export const SortHeader = ({
  direction,
  onSort,
  className = "",
  children,
}: {
  direction?: "ascending" | "descending";
  onSort: () => void;
  className?: string;
  children: ReactNode;
}) => (
  <th scope="col" aria-sort={direction} className={`${TH_CLASS} ${className}`}>
    <button
      type="button"
      onClick={onSort}
      className={`${CELL_CLASS} flex min-h-11 w-full items-center gap-1 text-left transition hover:text-ink focus-visible:-outline-offset-2 lg:min-h-0`}
    >
      {children}
      {direction && <span aria-hidden="true">{direction === "ascending" ? "↑" : "↓"}</span>}
    </button>
  </th>
);

/** Rows of bars while a table loads. `widths` has one width class for each column. */
export const TableSkeleton = ({ rows, widths }: { rows: number; widths: string[] }) => (
  <tbody aria-hidden="true">
    {Array.from({ length: rows }, (_, row) => (
      <tr key={row} className="border-t border-hairline">
        {widths.map((width, cell) => (
          <td key={cell} className={CELL_CLASS}>
            <Bar className={`h-4 ${width}`} />
          </td>
        ))}
      </tr>
    ))}
  </tbody>
);
