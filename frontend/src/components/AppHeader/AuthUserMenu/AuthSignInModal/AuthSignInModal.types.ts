// description: Props del mini box: open y onClose (lo controla AuthUserMenu).
// context: U-005; triada de convención.

export interface AuthSignInModalProps {
  /** Abierto/cerrado lo controla AuthUserMenu al pulsar «Iniciar sesión». */
  open: boolean;
  onClose: () => void;
}
