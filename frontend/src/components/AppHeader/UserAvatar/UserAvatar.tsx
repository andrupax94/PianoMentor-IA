// description: Avatar de usuario con inicial.
// context: B-006.4; sin autenticación todavía (B-029).

import styles from "./UserAvatar.module.css";
import type { UserAvatarProps } from "./UserAvatar.types";

export function UserAvatar({ initial = "A", color, src }: UserAvatarProps) {
  return (
    <span
      className={styles.avatar}
      style={
        src
          ? { backgroundImage: `url(${src})`, backgroundSize: "cover", backgroundPosition: "center" }
          : color
            ? { background: color }
            : undefined
      }
      aria-label={`Usuario ${initial}`}
    >
      {src ? null : initial}
    </span>
  );
}
