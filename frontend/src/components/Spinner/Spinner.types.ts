// description: Props del Spinner: solo el tamano en px del cuadrado que envuelve al circulo.
// context: El overlay mapea big/mid/small a 96/65/36; la franja de partitura usa 44.

export interface SpinnerProps {
  /** Tamaño en px del cuadrado que envuelve al círculo (big=96, mid=65, small=36 en el overlay). */
  size?: number;
}
