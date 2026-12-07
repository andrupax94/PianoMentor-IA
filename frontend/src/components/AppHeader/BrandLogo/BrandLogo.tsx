// description: Logo de marca con barras de piano y nombre.
// context: B-006.4; armazón estático. Lleva el atributo data-mentor-target=logo para que el mentor pueda señalarlo con point_at (prueba de la señalización).

import styles from "./BrandLogo.module.css";
import type { BrandLogoProps } from "./BrandLogo.types";

export function BrandLogo({ brandName = "PianoMentor IA", brandNameP1 = "PianoMentor", brandNameP2 = "IA" }: BrandLogoProps) {
  return (
    <div className={styles.brand} aria-label={brandName} data-mentor-target="logo">
      <div className={styles.brandIcon}></div>
      <strong>
        <span>{brandNameP1}</span>
        <span>{brandNameP2}</span>
      </strong>
    </div>
  );
}
