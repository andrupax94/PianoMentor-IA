// description: Controles base de los ajustes (input, select, switch, chips, botón y slider) en estado inerte.
// context: U-009.2; dan forma al esqueleto sin lógica de guardado. La funcionalidad llega en U-009.3 y siguientes.

import { playUiClick } from "../../../lib/ui-sounds";
import type {
  SettingsButtonProps,
  SettingsChipsProps,
  SettingsInputProps,
  SettingsSelectProps,
  SettingsSliderProps,
  SettingsSwitchProps,
} from "./SettingsControls.types";

const INPUT_BASE =
  "max-w-full rounded-lg border border-outline-variant/40 bg-surface-container-lowest px-3 py-2 text-sm text-on-surface placeholder:text-on-surface-variant/70 disabled:opacity-80";

export function SettingsInput({
  value,
  type = "text",
  placeholder,
  width = "md",
  disabled = false,
  maxLength,
  onChange,
}: SettingsInputProps) {
  return (
    <input
      type={type}
      value={value}
      placeholder={placeholder}
      disabled={disabled}
      maxLength={maxLength}
      onChange={(event) => onChange?.(event.target.value)}
      className={`${INPUT_BASE} ${width === "sm" ? "w-40" : "w-full sm:w-64"}`}
    />
  );
}

export function SettingsSelect({ value, options, onChange }: SettingsSelectProps) {
  if (!onChange) {
    return (
      <select defaultValue={value} disabled className={`${INPUT_BASE} w-full sm:w-56`}>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    );
  }
  return (
    <select
      value={value}
      onChange={(event) => {
        playUiClick();
        onChange(event.target.value);
      }}
      className={`${INPUT_BASE} w-full sm:w-56`}
    >
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  );
}

export function SettingsSwitch({ checked, onChange }: SettingsSwitchProps) {
  const visual = (
    <>
      <span
        aria-hidden="true"
        className={`inline-flex h-6 w-11 items-center rounded-full p-1 transition-colors ${
          checked ? "bg-primary/80" : "bg-outline-variant/50"
        }`}
      >
        <span
          className={`h-4 w-4 rounded-full bg-surface-container-lowest transition-transform ${
            checked ? "translate-x-5" : "translate-x-0"
          }`}
        />
      </span>
      <span className={`text-xs font-semibold ${checked ? "text-primary" : "text-on-surface-variant"}`}>
        {checked ? "Activado" : "Desactivado"}
      </span>
    </>
  );
  if (!onChange) {
    return <span className="flex items-center gap-2">{visual}</span>;
  }
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => {
        playUiClick();
        onChange(!checked);
      }}
      className="flex items-center gap-2"
    >
      {visual}
    </button>
  );
}

export function SettingsChips({ options, selected, onToggle }: SettingsChipsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const active = selected.includes(option);
        return (
          <button
            key={option}
            type="button"
            aria-pressed={active}
            disabled={!onToggle}
            onClick={() => {
              playUiClick();
              onToggle?.(option);
            }}
            className={`rounded-full border px-3 py-1 text-xs font-semibold disabled:cursor-default ${
              active
                ? "border-primary/40 bg-primary/15 text-primary"
                : "border-outline-variant/40 bg-surface-container-lowest text-on-surface-variant"
            }`}
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}

const BUTTON_STYLES: Record<NonNullable<SettingsButtonProps["variant"]>, string> = {
  primary: "border-primary bg-primary/90 text-on-primary",
  secondary: "border-outline-variant/50 bg-surface-container-high text-on-surface",
  danger: "border-error/50 bg-error/10 text-error",
};

export function SettingsButton({
  children,
  variant = "secondary",
  disabled,
  type = "button",
  onClick,
}: SettingsButtonProps) {
  // Los botones del esqueleto sin acción siguen deshabilitados; los que se
  // conectan a una acción real pasan onClick y se habilitan salvo disabled.
  const isDisabled = disabled ?? (!onClick && type !== "submit");
  return (
    <button
      type={type}
      disabled={isDisabled}
      onClick={() => {
        playUiClick();
        onClick?.();
      }}
      className={`rounded-lg border px-3 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-70 ${BUTTON_STYLES[variant]}`}
    >
      {children}
    </button>
  );
}

export function SettingsSlider({
  value,
  min = 0,
  max = 100,
  unit = "%",
  onChange,
}: SettingsSliderProps) {
  const sliderClass = "h-1 w-40 accent-primary disabled:opacity-70";
  return (
    <span className="flex items-center gap-3">
      {onChange ? (
        <input
          type="range"
          min={min}
          max={max}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          className={sliderClass}
        />
      ) : (
        <input
          type="range"
          min={min}
          max={max}
          defaultValue={value}
          disabled
          className={sliderClass}
        />
      )}
      <span className="font-mono text-xs text-on-surface-variant">
        {value}
        {unit}
      </span>
    </span>
  );
}
