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
  /** Si se omite, el select queda inerte como en el esqueleto. */
  onChange?: (value: string) => void;
}

export interface SettingsSwitchProps {
  /** Estado que muestra el interruptor. */
  checked: boolean;
  /** Si se omite, el interruptor queda inerte como en el esqueleto. */
  onChange?: (checked: boolean) => void;
}

export interface SettingsChipsProps {
  options: readonly string[];
  selected: readonly string[];
  /** Si se omite, los chips quedan inertes como en el esqueleto. */
  onToggle?: (option: string) => void;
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
  /** Si se omite, el slider queda inerte como en el esqueleto. */
  onChange?: (value: number) => void;
}
