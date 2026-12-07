// description: Props de estadísticas (timing, notes, weakPoint).
// context: B-006.4.

export interface PerformanceStatsProps {
  /** Porcentaje de timing. */
  timing?: number;
  /** Porcentaje de notas. */
  notes?: number;
  /** Punto débil detectado. */
  weakPoint?: string;
}
