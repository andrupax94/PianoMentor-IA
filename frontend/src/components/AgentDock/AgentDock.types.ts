// description: Props del chat flotante (AgentDock).
// context: Solo forceShow

export interface AgentDockProps {
  /**
   * true para mostrarlo también en la página principal y en una sesión de
   * práctica (rutas que normalmente ocultan el dock porque ya está el panel
   * del mentor). Lo usa MentorColumn en vista tablet, donde el panel se
   * sustituye por esta burbuja.
   */
  forceShow?: boolean;
}
