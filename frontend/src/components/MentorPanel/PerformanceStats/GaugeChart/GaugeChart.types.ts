// description: Props del medidor (value, label, color).
// context: B-006.4. B-032.10 añade color con default var(--accent).

export interface GaugeChartProps {
  /** Porcentaje de 0 a 100. */
  value?: number;
  /** Etiqueta bajo el medidor. */
  label?: string;
  /** CSS color del arco de valor; por defecto el acento de página. */
  color?: string;
}
