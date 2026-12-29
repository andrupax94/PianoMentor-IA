// description: Props de los controles inertes del esqueleto: input, select, switch, chips, botón y slider.
// context: U-009.2; todos son presentacionales y no guardan estado todavía.

import type { ReactNode } from "react";

export interface SettingsInputProps {
  value: string;
  type?: "text" | "email" | "number" | "password";
  placeholder?: string;
  /** Ancho del campo en escritorio; en móvil siempre ocupa el 100 %. */
  width?: "sm" | "md";
  disabled?: boolean;
  maxLength?: number;
  onChange?: (value: string) => void;
}

export interface SettingsSelectProps {
  value: string;
  options: readonly string[];
}

export interface SettingsSwitchProps {
  /** Estado que muestra el interruptor. */
  checked: boolean;
}

export interface SettingsChipsProps {
  options: readonly string[];
  selected: readonly string[];
}

export interface SettingsButtonProps {
  children: ReactNode;
  variant?: "primary" | "secondary" | "danger";
  /** Si se omite, el botón queda inerte como en el esqueleto. */
  disabled?: boolean;
  type?: "button" | "submit";
  onClick?: () => void;
}

export interface SettingsSliderProps {
  value: number;
  min?: number;
  max?: number;
  unit?: string;
}
