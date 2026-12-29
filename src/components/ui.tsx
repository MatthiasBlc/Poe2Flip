import type { ReactNode } from 'react'

export const Th = ({ children, right }: { children?: ReactNode; right?: boolean }) => (
  <th className={`px-4 py-3 text-xs font-medium text-muted-foreground ${right ? 'text-right' : 'text-left'}`}>
    {children}
  </th>
)

export const Td = ({ children, right }: { children?: ReactNode; right?: boolean }) => (
  <td className={`px-4 py-3 text-sm ${right ? 'whitespace-nowrap text-right tabular-nums' : ''}`}>{children}</td>
)

export const Table = ({ head, children }: { head: ReactNode; children: ReactNode }) => (
  <div className="relative overflow-x-auto rounded-lg border border-border">
    <table className="w-full">
      <thead className="border-b border-border bg-secondary/50"><tr>{head}</tr></thead>
      <tbody>{children}</tbody>
    </table>
  </div>
)

export const Note = ({ children }: { children: ReactNode }) => (
  <p className="max-w-3xl text-sm text-muted-foreground">{children}</p>
)

export const field =
  'rounded-md border border-border bg-secondary px-3 py-1.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring'
