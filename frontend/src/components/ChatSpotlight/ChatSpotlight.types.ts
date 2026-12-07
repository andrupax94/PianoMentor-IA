// description: Props y tipos del bocadillo señalizado: estado del store, anclaje medido y tamaño del panel.
// context: El trío .tsx/.module.css/.types.ts de la casa.

import type { CSSProperties } from "react";

import type { SpotlightState } from "../../lib/spotlight-store";

/** Props de la vista interna: una fotografía ya decidida del bocadillo. */
export interface SpotlightViewProps {
  state: SpotlightState;
}

/** Estilo del bocadillo; `--arrow-offset` lo consume la flecha en el CSS. */
export interface SpotlightCalloutStyle extends CSSProperties {
  "--arrow-offset"?: string;
}
