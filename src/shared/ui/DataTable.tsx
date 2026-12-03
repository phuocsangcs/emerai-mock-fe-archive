import { useState, type ReactNode } from 'react'
import {
  Box,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Typography,
} from '@mui/material'

const PAGE_SIZES = [10, 20, 50]

export type Column<T> = {
  key: string
  header: ReactNode
  render: (row: T) => ReactNode
  width?: number | string
  align?: 'left' | 'right' | 'center'
  /** Bold first column ("#C-1042", plate numbers...). */
  strong?: boolean
  /** Keep short values ("Bệnh nhân 1", "Chưa gán") on one line. */
  nowrap?: boolean
}

type Props<T> = {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  onRowClick?: (row: T) => void
  empty?: ReactNode
  /** Highlight a row (selected item). */
  selected?: (row: T) => boolean
  /** Render without its own border, when inside a SectionCard. */
  bare?: boolean
  dense?: boolean
  /** Rows per page; the pager shows only when there are more rows than this. 0 turns paging off. */
  pageSize?: number
}

/**
 * Table with paging: 20 rows per page by default (10, 20 or 50 to choose), and no pager at all
 * while everything fits on one page.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  onRowClick,
  empty,
  selected,
  bare,
  dense,
  pageSize = 20,
}: Props<T>) {
  const [size, setSize] = useState(pageSize)
  const [page, setPage] = useState(0)
  const paged = pageSize > 0 && (rows.length > pageSize || size !== pageSize)
  const last = Math.max(0, Math.ceil(rows.length / size) - 1)
  const current = Math.min(page, last)
  const shown = paged ? rows.slice(current * size, current * size + size) : rows
  const pager = paged && (
    <TablePagination
      component="div"
      count={rows.length}
      page={current}
      rowsPerPage={size}
      rowsPerPageOptions={PAGE_SIZES}
      onPageChange={(_, p) => setPage(p)}
      onRowsPerPageChange={(e) => {
        setSize(Number(e.target.value))
        setPage(0)
      }}
      labelRowsPerPage="Số dòng mỗi trang:"
      labelDisplayedRows={({ from, to, count }) => `Hiển thị ${from}–${to} trong ${count}`}
      getItemAriaLabel={(type) =>
        ({ first: 'Trang đầu', last: 'Trang cuối', next: 'Trang sau', previous: 'Trang trước' })[
          type
        ]
      }
      sx={{ borderTop: 1, borderColor: 'divider', flexShrink: 0 }}
    />
  )
  const table = (
    <Table size="small" stickyHeader>
      <TableHead>
        <TableRow>
          {columns.map((c) => (
            <TableCell
              key={c.key}
              align={c.align}
              sx={{ width: c.width, py: 1.25, whiteSpace: 'nowrap' }}
            >
              {c.header}
            </TableCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {shown.map((row) => (
          <TableRow
            key={rowKey(row)}
            hover={!!onRowClick}
            selected={selected?.(row)}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            sx={{
              cursor: onRowClick ? 'pointer' : undefined,
              '&:last-child td': { borderBottom: 0 },
            }}
          >
            {columns.map((c) => (
              <TableCell
                key={c.key}
                align={c.align}
                sx={{
                  py: dense ? 0.75 : 1.1,
                  fontWeight: c.strong ? 500 : undefined,
                  whiteSpace: c.nowrap ? 'nowrap' : undefined,
                }}
              >
                {c.render(row)}
              </TableCell>
            ))}
          </TableRow>
        ))}
        {rows.length === 0 && (
          <TableRow>
            <TableCell colSpan={columns.length} sx={{ py: 4, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">
                {empty ?? 'Không có dữ liệu phù hợp.'}
              </Typography>
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  )
  if (bare)
    return (
      <>
        <TableContainer>{table}</TableContainer>
        {pager}
      </>
    )
  if (!pager)
    return (
      <TableContainer component={Paper} sx={{ overflow: 'auto' }}>
        {table}
      </TableContainer>
    )
  return (
    <Paper sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
      <Box sx={{ overflow: 'auto', flex: 1, minHeight: 0 }}>{table}</Box>
      {pager}
    </Paper>
  )
}
