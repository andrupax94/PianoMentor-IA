// description: Props de las pestañas del mentor: weakPoint (punto débil de rendimiento) y visibleTabs (qué pestañas existen hoy).
// context: B-012.8 / UI del mentor. B-032.10 añade visibleTabs; por defecto todas, para retrocompatibilidad.

import type { MentorTabId } from "../../../lib/mentor-tab-events";

export interface MentorTabsProps {
  /** Punto débil que se muestra en la pestaña de rendimiento. */
  weakPoint?: string;
  /** Pestañas visibles; por defecto todas (retrocompatibilidad). */
  visibleTabs?: MentorTabId[];
}
