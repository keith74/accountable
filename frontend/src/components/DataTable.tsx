import {
  columnFilteringFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, Pencil, Search, Trash2 } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import type { Named } from "../api/queries";
import { cn } from "../lib/cn";
import { plural } from "../lib/money";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

// TanStack Table stays inside this file. The rest of the app only knows about Column.

export type Column<T> = {
  name: string;
  /** What it's sorted by, and searched by if it's text. Blank values always come last. */
  value: (row: T) => string | number | null;
  /** What it shows, if that's not the value itself */
  show?: (row: T) => ReactNode;
  /** Text columns are searched. Give false for one that isn't words, such as a date. */
  search?: boolean;
  /** The values in their natural order, if that isn't alphabetical */
  order?: readonly string[];
  className?: string;
  right?: boolean;
};

const features = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  filterFns: { includesString: filterFn_includesString },
});

const PAGE_SIZE = 50;

type Props<T> = {
  /** What a row is, such as "deal" */
  noun: string;
  rows: T[];
  columns: Column<T>[];
  sortedBy: string;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  /** More ways to narrow the rows down. They're already applied to `rows`. */
  filters?: ReactNode;
};

export function DataTable<T extends Named>({
  noun,
  rows,
  columns,
  sortedBy,
  onEdit,
  onDelete,
  filters,
}: Props<T>) {
  const [search, setSearch] = useState("");
  const [sorting, setSorting] = useState([{ id: sortedBy, desc: false }]);
  const [page, setPage] = useState(0);

  const definitions = useMemo(
    () =>
      columns.map(({ name, value, order, search }) => ({
        id: name,
        accessorFn: (row: T) => {
          const found = value(row);
          // Only undefined counts as blank to the table
          return found === null || found === "" ? undefined : found;
        },
        enableGlobalFilter: search ?? true,
        sortDescFirst: false,
        sortUndefined: "last" as const,
        sortFn: (
          a: { getValue: (id: string) => unknown },
          b: { getValue: (id: string) => unknown },
          id: string,
        ) =>
          compare(
            a.getValue(id) as string | number,
            b.getValue(id) as string | number,
            order,
          ),
      })),
    [columns],
  );

  const table = useTable({
    features,
    columns: definitions,
    data: rows,
    getRowId: (row: T) => String(row.id),
    state: {
      sorting,
      globalFilter: search.trim(),
      pagination: { pageIndex: page, pageSize: PAGE_SIZE },
    },
    onSortingChange: (update) => {
      setSorting(update);
      setPage(0);
    },
    onPaginationChange: () => {},
    globalFilterFn: "includesString",
    getColumnCanGlobalFilter: () => true,
    enableSortingRemoval: false,
    enableMultiSort: false,
    autoResetPageIndex: false,
  });

  const matches = table.getFilteredRowModel().rows.length;
  const pages = Math.max(1, Math.ceil(matches / PAGE_SIZE));
  // A deletion or a filter can leave fewer pages than there were
  if (page >= pages) setPage(pages - 1);
  const shown = table.getRowModel().rows;

  return (
    <div className="panel p-0">
      <div className="flex flex-wrap items-center gap-3 px-5 pt-4 pb-3">
        <label className="relative w-[280px]">
          <span className="sr-only">Search {noun}s</span>
          <Search
            size={16}
            className="pointer-events-none absolute top-3 left-3 text-quiet"
            aria-hidden
          />
          <Input
            type="search"
            className="pl-9"
            placeholder={`Search ${noun}s`}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
            }}
          />
        </label>
        {filters}
        <p role="status" className="ml-auto text-quiet">
          <span className="num text-ink">
            {matches.toLocaleString("en-US")}
          </span>{" "}
          {matches === 1 ? noun : `${noun}s`}
        </p>
      </div>

      <div className="relative overflow-x-auto px-2">
        <table className="w-full border-separate border-spacing-0">
          <thead>
            <tr>
              {table.getHeaderGroups()[0]!.headers.map((header, index) => {
                const sorted = header.column.getIsSorted();
                const { name, right } = columns[index]!;
                const Arrow = sorted === "desc" ? ArrowDown : ArrowUp;
                return (
                  <th
                    key={header.id}
                    aria-sort={
                      sorted === "asc"
                        ? "ascending"
                        : sorted === "desc"
                          ? "descending"
                          : undefined
                    }
                    className={cn(
                      "px-1 py-1 text-left font-semibold",
                      right && "text-right",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => header.column.toggleSorting()}
                      className={cn(
                        "inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[13px] whitespace-nowrap text-quiet hover:bg-page",
                        sorted && "text-ink",
                        right && "flex-row-reverse",
                      )}
                    >
                      {name}
                      <Arrow
                        size={14}
                        className={cn(!sorted && "invisible")}
                        aria-hidden
                      />
                    </button>
                  </th>
                );
              })}
              <th className="w-[84px]">
                <span className="sr-only">Edit or delete</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((row) => (
              <tr key={row.id} className="group">
                {columns.map((column, index) => (
                  <td
                    key={column.name}
                    className={cn(
                      "h-12 px-3 py-1.5 group-hover:bg-page/70",
                      index === 0 && "rounded-l-xl font-semibold",
                      column.right && "text-right",
                      column.className,
                    )}
                  >
                    {column.show
                      ? column.show(row.original)
                      : (column.value(row.original) ?? "")}
                  </td>
                ))}
                <td className="rounded-r-xl py-1.5 pr-2 text-right whitespace-nowrap group-hover:bg-page/70">
                  <Button
                    variant="quiet"
                    size="icon"
                    className="text-quiet hover:text-ink"
                    aria-label={`Edit ${row.original.name}`}
                    title="Edit"
                    onClick={() => onEdit(row.original)}
                  >
                    <Pencil size={16} aria-hidden />
                  </Button>
                  <Button
                    variant="quiet"
                    size="icon"
                    className="text-quiet hover:text-alert-dark"
                    aria-label={`Delete ${row.original.name}`}
                    title="Delete"
                    onClick={() => onDelete(row.original)}
                  >
                    <Trash2 size={16} aria-hidden />
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {matches === 0 && (
          <div className="grid justify-items-center gap-1 py-14 text-center">
            <p className="font-serif text-[26px]">Nothing matches</p>
            <p className="text-quiet">
              Try fewer letters{filters ? ", or a different filter" : ""}.
            </p>
          </div>
        )}
      </div>

      <div className="flex min-h-4 items-center justify-end gap-3 px-5 pb-4">
        {pages > 1 && (
          <>
            <span className="text-quiet">
              Page <span className="num text-ink">{page + 1}</span> of{" "}
              <span className="num text-ink">{pages}</span>
              <span className="sr-only">
                , {plural(shown.length, noun)} shown
              </span>
            </span>
            <Button
              variant="plain"
              size="small"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <Button
              variant="plain"
              size="small"
              disabled={page >= pages - 1}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

const alphabetical = new Intl.Collator("en", {
  sensitivity: "base",
  numeric: true,
});

function compare(
  a: string | number,
  b: string | number,
  order?: readonly string[],
) {
  if (order) return order.indexOf(String(a)) - order.indexOf(String(b));
  if (typeof a === "number" && typeof b === "number") return a - b;
  return alphabetical.compare(String(a), String(b));
}
