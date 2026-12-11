// description: Overlay global de carga reutilizable (reemplaza SoundLoadingOverlay): estado del loading-service con barra real/indeterminada y el Spinner compartido girando.
// context: Consume loadingService y se monta una vez en el layout dentro de TransportProvider. Su spinner era un svg inline con clases spinner/path SIN keyframes (la regla global de globals.css se perdio en la migracion a Tailwind): desde el 2026-12-09 usa el componente Spinner y la animacion volvio.

"use client";
// Se monta una vez en el layout dentro de TransportProvider. El spinner es el
// componente compartido Spinner (animacion restaurada: las keyframes globales
// de globals.css se perdieron en la migracion a Tailwind).

import { useLoading } from "../../lib/loading-service";
import { Spinner } from "../Spinner/Spinner";

export function LoadingOverlay() {
  const { visible, percent, info, size, opacity } = useLoading();
  if (!visible) return null;

  const sizeMap = { big: 96, mid: 65, small: 36 };
  const sizeValue = sizeMap[size as keyof typeof sizeMap] || sizeMap.big;

  return (
    <div
      style={{
        position: "fixed",
        top: 64,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 9999,
        background: opacity ? "rgba(0,0,0,0.75)" : "rgba(0,0,0,0.55)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        color: "#fff",
      }}
      role="status"
      aria-live="polite"
    >
      <div style={{ fontSize: 16, fontWeight: 600 }}>{info}</div>
      <div
        style={{
          width: 320,
          height: 8,
          background: "rgba(255,255,255,0.2)",
          borderRadius: 4,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${percent}%`,
            height: "100%",
            background: "#d4af37",
            transition: "width 0.2s ease",
          }}
        />
      </div>
      <div style={{ fontSize: 12, opacity: 0.8 }}>{percent}%</div>
      <div style={{ opacity: 0.6 }}>
        <Spinner size={sizeValue} />
      </div>
    </div>
  );
}
