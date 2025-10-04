import { useState, useMemo } from 'react';

type SortDirection = 'asc' | 'desc' | null;

interface SortState<T extends string> {
  column: T | null;
  direction: SortDirection;
}

export function useTableSort<T extends Record<string, any>, K extends keyof T>(
  data: T[],
  defaultColumn?: K
) {
  const [sortState, setSortState] = useState<SortState<K>>({
    column: defaultColumn || null,
    direction: null,
  });

  const sortedData = useMemo(() => {
    if (!sortState.column || !sortState.direction) {
      return data;
    }

    const sorted = [...data].sort((a, b) => {
      const aVal = a[sortState.column!];
      const bVal = b[sortState.column!];

      // Handle null/undefined
      if (aVal == null && bVal == null) return 0;
      if (aVal == null) return 1;
      if (bVal == null) return -1;

      // Handle different types
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        return aVal.localeCompare(bVal);
      }

      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return aVal - bVal;
      }

      // Fallback: convert to string
      return String(aVal).localeCompare(String(bVal));
    });

    return sortState.direction === 'desc' ? sorted.reverse() : sorted;
  }, [data, sortState]);

  const handleSort = (column: K) => {
    setSortState((prev) => {
      if (prev.column === column) {
        // Cycle: asc -> desc -> null
        if (prev.direction === 'asc') {
          return { column, direction: 'desc' };
        } else if (prev.direction === 'desc') {
          return { column: null, direction: null };
        }
      }
      return { column, direction: 'asc' };
    });
  };

  const getSortIcon = (column: K) => {
    if (sortState.column !== column) {
      return null;
    }
    return sortState.direction;
  };

  return {
    sortedData,
    handleSort,
    getSortIcon,
    sortState,
  };
}
