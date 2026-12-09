import * as React from "react";

import { cn } from "@/lib/utils";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

// DS §17 — DataTable.
//
// A thin wrapper over the shadcn Table primitives that enforces the DS
// spec in one place:
//
//   - column headers: 12/600 uppercase, 0.1em tracking, violete-dark3
//   - row divider:    1 px violete-light
//   - row height:     48 px (py-3 @ text-sm)
//   - hover tint:     violete-light at 60% opacity
//   - sticky header:  optional via `stickyHeader` prop
//
// Exposes the same sub-components (Header / Body / Row / Head / Cell) so
// pages can lay out rows freely while still inheriting the DS classes.
const DataTable = React.forwardRef<
  HTMLTableElement,
  React.HTMLAttributes<HTMLTableElement> & { stickyHeader?: boolean }
>(({ className, stickyHeader, children, ...props }, ref) => (
  <Table
    ref={ref}
    className={cn(
      "border-separate border-spacing-0",
      stickyHeader && "[&_thead]:sticky [&_thead]:top-0 [&_thead]:z-10",
      className
    )}
    {...props}
  >
    {children}
  </Table>
));
DataTable.displayName = "DataTable";

const DataTableHeader = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <TableHeader
    ref={ref}
    className={cn("bg-[#F8F8FF]", className)}
    {...props}
  />
));
DataTableHeader.displayName = "DataTable.Header";

const DataTableHead = React.forwardRef<
  HTMLTableCellElement,
  React.ThHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <TableHead
    ref={ref}
    className={cn(
      // DS §17 — header typography: 12 px, 600, uppercase, 0.1em tracking.
      "h-10 border-b border-corp-violet-light text-[12px] font-[600] uppercase tracking-[0.1em] text-corp-violet-dark3",
      className
    )}
    {...props}
  />
));
DataTableHead.displayName = "DataTable.Head";

const DataTableBody = TableBody;

const DataTableRow = React.forwardRef<
  HTMLTableRowElement,
  React.HTMLAttributes<HTMLTableRowElement>
>(({ className, ...props }, ref) => (
  <TableRow
    ref={ref}
    className={cn(
      // DS §17 — row: 48 px tall, violete-light divider, violete-light
      // tint on hover, no bottom border on last row.
      "border-b-0 [&>td]:border-b [&>td]:border-corp-violet-light hover:bg-corp-violet-light/60 [&:last-child>td]:border-b-0",
      className
    )}
    {...props}
  />
));
DataTableRow.displayName = "DataTable.Row";

const DataTableCell = React.forwardRef<
  HTMLTableCellElement,
  React.TdHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <TableCell
    ref={ref}
    className={cn("py-3 text-corp-violet-black", className)}
    {...props}
  />
));
DataTableCell.displayName = "DataTable.Cell";

type DataTableComponent = typeof DataTable & {
  Header: typeof DataTableHeader;
  Body: typeof DataTableBody;
  Row: typeof DataTableRow;
  Head: typeof DataTableHead;
  Cell: typeof DataTableCell;
};

const TypedDataTable = DataTable as DataTableComponent;
TypedDataTable.Header = DataTableHeader;
TypedDataTable.Body = DataTableBody;
TypedDataTable.Row = DataTableRow;
TypedDataTable.Head = DataTableHead;
TypedDataTable.Cell = DataTableCell;

export {
  TypedDataTable as DataTable,
  DataTableHeader,
  DataTableBody,
  DataTableRow,
  DataTableHead,
  DataTableCell,
};
