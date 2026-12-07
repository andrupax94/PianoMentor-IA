// description: Props de la paginación (page, totalPages, shown, total, onPageChange).
// context: B-027.3.

export interface TablePaginationProps {
  page: number;
  totalPages: number;
  shown: number;
  total: number;
  onPageChange: (page: number) => void;
}
