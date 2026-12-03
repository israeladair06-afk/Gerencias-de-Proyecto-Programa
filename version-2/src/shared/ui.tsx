import { useEffect, useRef, useState, type ReactNode } from "react";
import type { NotificationItem } from "./types";

export function useLiveUpdates(
  enabled: boolean,
  role: string,
  userId: number | undefined,
  onUpdate: () => void,
  onSessionEnded?: () => void
) {
  const updateRef = useRef(onUpdate);
  const sessionEndedRef = useRef(onSessionEnded);

  useEffect(() => {
    updateRef.current = onUpdate;
  }, [onUpdate]);

  useEffect(() => {
    sessionEndedRef.current = onSessionEnded;
  }, [onSessionEnded]);

  useEffect(() => {
    if (!enabled || !role || !userId) return;

    let disposed = false;
    let source: EventSource | null = null;
    let fallbackTimer: number | undefined;
    let validationTimer: number | undefined;
    const refresh = () => updateRef.current();
    const startFallback = () => {
      if (fallbackTimer === undefined) {
        fallbackTimer = window.setInterval(refresh, 30000);
      }
      if (validationTimer === undefined) {
        validationTimer = window.setInterval(() => {
          void validateSession().catch(() => {});
        }, 30000);
      }
    };
    const endSession = () => {
      if (disposed) return;
      disposed = true;
      source?.close();
      sessionEndedRef.current?.();
    };
    const validateSession = async () => {
      const response = await fetch("/api/db/session", {
        headers: { "x-user-role": role },
      });
      if (response.status === 401 || response.status === 403) {
        endSession();
        return false;
      }
      if (!response.ok) throw new Error("No se pudo validar la sesión en tiempo real.");
      const data = await response.json();
      if (!data?.ok || data.userId !== userId || data.role !== role) {
        endSession();
        return false;
      }
      return true;
    };

    const connect = async () => {
      try {
        if (!(await validateSession()) || disposed) return;
        source = new EventSource(`/api/db/events?role=${encodeURIComponent(role)}`);
        source.addEventListener("refresh", refresh);
        source.addEventListener("session-ended", endSession);
        source.onopen = () => {
          if (fallbackTimer !== undefined) {
            window.clearInterval(fallbackTimer);
            fallbackTimer = undefined;
          }
          if (validationTimer !== undefined) {
            window.clearInterval(validationTimer);
            validationTimer = undefined;
          }
          refresh();
        };
        source.onerror = startFallback;
      } catch {
        startFallback();
      }
    };

    void connect();

    return () => {
      disposed = true;
      source?.close();
      if (fallbackTimer !== undefined) window.clearInterval(fallbackTimer);
      if (validationTimer !== undefined) window.clearInterval(validationTimer);
    };
  }, [enabled, role, userId]);
}

export async function logoutServerSession(role: string) {
  await fetch("/api/db/logout", {
    method: "POST",
    headers: { "x-user-role": role },
  }).catch(() => {});
}

export type IconName =
  | "home" | "monitor" | "search" | "chart" | "card" | "folder" | "edit"
  | "document" | "graduation" | "logout" | "calendar" | "clock" | "menu"
  | "help" | "user" | "mail" | "key" | "phone" | "info" | "list" | "check"
  | "download" | "send" | "alert" | "eye" | "eyeOff" | "megaphone" | "bell"
  | "shield" | "server" | "external" | "refresh" | "lock" | "chevronRight" | "x" | "sliders";

const paths: Record<IconName, ReactNode> = {
  home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-7h6v7" /></>,
  monitor: <><rect x="3" y="4" width="18" height="13" rx="1" /><path d="M8 21h8m-4-4v4" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
  chart: <><path d="M4 20V10m5 10V5m5 15v-8m5 8V3" /></>,
  card: <><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h4" /></>,
  folder: <path d="M3 7h7l2 3h9l-2 9H3zM3 7V5h7l2 2" />,
  edit: <><path d="M12 20H4V6h8" /><path d="m10 14 9-9 2 2-9 9-3 1z" /></>,
  document: <><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 12h7m-7 4h7" /></>,
  graduation: <><path d="m2 9 10-5 10 5-10 5z" /><path d="M6 11v5c3 3 9 3 12 0v-5M22 9v7" /></>,
  logout: <><path d="M12 2v10" /><path d="M18.4 6.6a9 9 0 1 1-12.8 0" /></>,
  calendar: <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4m8-4v4M4 10h16" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l4 2" /></>,
  menu: <path d="M5 7h14M5 12h14M5 17h14" />,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.8 9a2.4 2.4 0 1 1 3.1 2.3c-.9.4-.9 1-.9 1.7M12 17h.01" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M5 21c0-4 3-7 7-7s7 3 7 7" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="1" /><path d="m3 7 9 7 9-7" /></>,
  key: <><circle cx="8" cy="15" r="3" /><path d="m10 13 8-8m-2 2 2 2m-5 1 2 2" /></>,
  phone: <path d="M6 3h4l1 5-3 2c2 4 4 6 8 8l2-3 4 1v4c0 1-1 2-2 2C10 21 3 14 4 5c0-1 1-2 2-2z" />,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7h.01" /></>,
  list: <><path d="M9 7h11M9 12h11M9 17h11" /><circle cx="5" cy="7" r=".6" /><circle cx="5" cy="12" r=".6" /><circle cx="5" cy="17" r=".6" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  download: <><path d="M12 3v12m-5-5 5 5 5-5" /><path d="M5 19h14" /></>,
  send: <path d="m3 11 18-8-8 18-2-8zM11 13l10-10" />,
  alert: <><path d="M12 4 3 20h18z" /><path d="M12 9v5M12 17h.01" /></>,
  eye: <><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" /><circle cx="12" cy="12" r="2.5" /></>,
  eyeOff: <><path d="m3 3 18 18M10.6 6.2A10.7 10.7 0 0 1 12 6c6.5 0 10 6 10 6a16 16 0 0 1-3.1 3.6M6.2 6.3C3.5 8 2 12 2 12s3.5 6 10 6c1 0 2-.2 2.9-.5" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>,
  megaphone: <><path d="m3 11 18-5v12L3 13v-2z" /><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" /></>,
  bell: <><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></>,
  shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
  server: <><rect x="2" y="3" width="20" height="7" rx="2" /><rect x="2" y="14" width="20" height="7" rx="2" /><path d="M6 6.5h.01M6 17.5h.01" /></>,
  external: <><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" /><path d="M15 3h6v6M10 14 21 3" /></>,
  refresh: <><path d="M21 12a9 9 0 1 1-2.64-6.36L21 8" /><path d="M21 3v5h-5" /></>,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  chevronRight: <path d="m9 6 6 6-6 6" />,
  x: <path d="M18 6 6 18M6 6l12 12" />,
  sliders: <><path d="M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3" /><path d="M2 14h4m4-6h4m4 8h4" /></>,
};

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={size}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      style={{ flexShrink: 0 }}
      viewBox="0 0 24 24"
      width={size}
    >
      {paths[name]}
    </svg>
  );
}

/**
 * Compact, subtle floating toast anchored at bottom-right so it never blocks
 * top navigation bars, notification popovers, or primary action buttons.
 */
export function ToastBanner({
  message,
  type = "success",
  onClose,
}: {
  message: string;
  type?: "success" | "warning" | "error";
  onClose: () => void;
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setVisible(true));
    const timer = setTimeout(() => {
      setVisible(false);
      setTimeout(onClose, 180);
    }, 3600);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [message, onClose]);

  const palette =
    type === "error"
      ? { accent: "#dc2626", iconBg: "#fef2f2", iconColor: "#dc2626", border: "#fecaca" }
      : type === "warning"
        ? { accent: "#d97706", iconBg: "#fffbeb", iconColor: "#d97706", border: "#fde68a" }
        : { accent: "#16a34a", iconBg: "#f0fdf4", iconColor: "#16a34a", border: "#bbf7d0" };

  return (
    <div
      role="status"
      style={{
        alignItems: "center",
        background: "rgba(255, 255, 255, 0.97)",
        backdropFilter: "blur(8px)",
        border: `1px solid ${palette.border}`,
        borderLeft: `3.5px solid ${palette.accent}`,
        borderRadius: 8,
        bottom: 20,
        boxShadow: "0 8px 24px rgba(15, 23, 42, 0.12)",
        color: "#1e293b",
        display: "flex",
        fontSize: 12,
        fontWeight: 500,
        gap: 9,
        maxWidth: 340,
        opacity: visible ? 1 : 0,
        padding: "9px 12px",
        position: "fixed",
        right: 20,
        transform: visible ? "translateY(0)" : "translateY(8px)",
        transition: "opacity 180ms ease, transform 180ms ease",
        zIndex: 90,
      }}
    >
      <span
        style={{
          alignItems: "center",
          background: palette.iconBg,
          borderRadius: 6,
          color: palette.iconColor,
          display: "inline-flex",
          height: 24,
          justifyContent: "center",
          width: 24,
        }}
      >
        <Icon name={type === "error" ? "alert" : type === "warning" ? "info" : "check"} size={14} />
      </span>
      <span style={{ flex: 1, lineHeight: 1.38 }}>{message}</span>
      <button
        aria-label="Cerrar aviso"
        onClick={onClose}
        style={{
          alignItems: "center",
          background: "transparent",
          border: 0,
          borderRadius: 4,
          color: "#94a3b8",
          cursor: "pointer",
          display: "inline-flex",
          height: 22,
          justifyContent: "center",
          padding: 0,
          width: 22,
        }}
        type="button"
      >
        <Icon name="x" size={13} />
      </button>
    </div>
  );
}

export function NotificationBell({
  usuarioId,
  role,
  refreshKey = 0,
  onUnreadChange,
}: {
  usuarioId?: number;
  role: string;
  refreshKey?: number;
  onUnreadChange?: (count: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const load = () => {
    if (!usuarioId || !role) return;
    fetch("/api/db/notificaciones", { headers: { "x-user-role": role } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && Array.isArray(d.notificaciones)) {
          setItems(d.notificaciones);
          onUnreadChange?.(d.notificaciones.filter((n: NotificationItem) => !n.leida).length);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, [usuarioId, role, refreshKey]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const unread = items.filter((n) => !n.leida).length;
  const visibleItems = onlyUnread ? items.filter((n) => !n.leida) : items;

  const markRead = async (notificacionId?: number) => {
    await fetch("/api/db/notificaciones/leer", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-user-role": role },
      body: JSON.stringify(notificacionId ? { notificacion_id: notificacionId } : {}),
    }).catch(() => {});
    setItems((prev) =>
      prev.map((n) => (!notificacionId || n.notificacion_id === notificacionId ? { ...n, leida: true } : n))
    );
    onUnreadChange?.(notificacionId ? Math.max(0, unread - 1) : 0);
  };

  return (
    <div ref={containerRef} style={{ position: "relative" }}>
      <button
        aria-expanded={open}
        aria-label="Centro de notificaciones"
        onClick={() => {
          setOpen((v) => !v);
          load();
        }}
        style={{
          alignItems: "center",
          background: open ? "rgba(255,255,255,.12)" : "transparent",
          border: 0,
          borderRadius: 6,
          color: "inherit",
          cursor: "pointer",
          display: "inline-flex",
          height: 30,
          justifyContent: "center",
          padding: "0 7px",
          position: "relative",
          transition: "background 140ms ease",
        }}
        title="Notificaciones"
        type="button"
      >
        <Icon name="bell" size={16} />
        {unread > 0 && (
          <span
            style={{
              alignItems: "center",
              background: "#ef4444",
              borderRadius: 10,
              color: "#fff",
              display: "flex",
              fontSize: 9.5,
              fontWeight: 700,
              height: 15,
              justifyContent: "center",
              minWidth: 15,
              padding: "0 4px",
              position: "absolute",
              right: 1,
              top: 1,
            }}
          >
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          style={{
            background: "#fff",
            border: "1px solid #e2e8f0",
            borderRadius: 9,
            boxShadow: "0 14px 32px rgba(15, 23, 42, 0.16)",
            color: "#334155",
            overflow: "hidden",
            position: "absolute",
            right: 0,
            top: 36,
            width: 320,
            zIndex: 85,
          }}
        >
          <div
            style={{
              alignItems: "center",
              background: "#f8fafc",
              borderBottom: "1px solid #e2e8f0",
              display: "flex",
              justifyContent: "space-between",
              padding: "8px 12px",
            }}
          >
            <div style={{ alignItems: "center", display: "flex", gap: 6 }}>
              <strong style={{ fontSize: 11.5, color: "#0f172a" }}>Avisos</strong>
              {unread > 0 && (
                <span
                  style={{
                    background: "#dbeafe",
                    borderRadius: 10,
                    color: "#1d4ed8",
                    fontSize: 10,
                    fontWeight: 700,
                    padding: "1px 6px",
                  }}
                >
                  {unread} nuevos
                </span>
              )}
            </div>
            <div style={{ alignItems: "center", display: "flex", gap: 8 }}>
              <button
                onClick={() => setOnlyUnread((v) => !v)}
                style={{
                  background: onlyUnread ? "#e2e8f0" : "transparent",
                  border: 0,
                  borderRadius: 4,
                  color: "#475569",
                  cursor: "pointer",
                  fontSize: 10.5,
                  fontWeight: 600,
                  padding: "2px 6px",
                }}
                type="button"
              >
                {onlyUnread ? "Ver todos" : "No leídos"}
              </button>
              {unread > 0 && (
                <button
                  onClick={() => markRead()}
                  style={{
                    background: "transparent",
                    border: 0,
                    color: "#2563eb",
                    cursor: "pointer",
                    fontSize: 10.5,
                    fontWeight: 700,
                    padding: 0,
                  }}
                  type="button"
                >
                  Leer todos
                </button>
              )}
            </div>
          </div>
          <div style={{ maxHeight: 265, overflowY: "auto" }}>
            {visibleItems.length === 0 ? (
              <div style={{ color: "#94a3b8", fontSize: 11.5, padding: "22px 16px", textAlign: "center" }}>
                {onlyUnread ? "No tienes avisos pendientes por leer." : "Sin avisos recientes."}
              </div>
            ) : (
              visibleItems.map((n) => (
                <button
                  key={n.notificacion_id}
                  onClick={() => !n.leida && markRead(n.notificacion_id)}
                  style={{
                    background: n.leida ? "#fff" : "#f8fbff",
                    border: 0,
                    borderBottom: "1px solid #f1f5f9",
                    borderLeft: n.leida ? "2.5px solid transparent" : "2.5px solid #2563eb",
                    cursor: n.leida ? "default" : "pointer",
                    display: "block",
                    padding: "8px 11px",
                    textAlign: "left",
                    width: "100%",
                  }}
                  type="button"
                >
                  <div style={{ alignItems: "center", display: "flex", justifyContent: "space-between", marginBottom: 2 }}>
                    <strong style={{ color: "#1e40af", fontSize: 10.5 }}>{n.numero_solicitud}</strong>
                    <span style={{ color: "#94a3b8", fontSize: 9.5 }}>{n.fecha}</span>
                  </div>
                  <p
                    style={{
                      color: n.leida ? "#64748b" : "#1e293b",
                      fontSize: 11,
                      lineHeight: 1.38,
                      margin: 0,
                    }}
                  >
                    {n.mensaje}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
