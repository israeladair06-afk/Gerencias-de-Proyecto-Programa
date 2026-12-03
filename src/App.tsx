import { useEffect, useState, type ReactNode } from "react";
import utpLogo from "./imports/utp-logo.png";
import { openInstitutionalPdf } from "./services/pdfGenerator";

type IconName =
  | "home"
  | "monitor"
  | "search"
  | "chart"
  | "card"
  | "folder"
  | "edit"
  | "document"
  | "graduation"
  | "logout"
  | "calendar"
  | "clock"
  | "menu"
  | "help"
  | "user"
  | "mail"
  | "key"
  | "phone"
  | "info"
  | "list"
  | "check"
  | "download"
  | "send"
  | "alert"
  | "eye"
  | "eyeOff"
  | "megaphone"
  | "bell";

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
};

type NotificationItem = {
  notificacion_id: number;
  numero_solicitud: string;
  mensaje: string;
  leida: boolean;
  canal: string;
  fecha: string;
};

function ToastBanner({ message, type = "success", onClose }: { message: string; type?: "success" | "warning" | "error"; onClose: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onClose, 4500);
    return () => clearTimeout(timer);
  }, [message, onClose]);

  return (
    <div className={`toast-banner ${type}`} role="status">
      <Icon name={type === "error" ? "alert" : type === "warning" ? "info" : "check"} size={17} />
      <span>{message}</span>
      <button aria-label="Cerrar notificación" onClick={onClose} type="button">×</button>
    </div>
  );
}

function NotificationBell({
  usuarioId,
  refreshKey = 0,
  onUnreadCountChange,
}: {
  usuarioId?: number;
  refreshKey?: number;
  onUnreadCountChange?: (count: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);

  const loadNotifications = () => {
    if (!usuarioId) return;
    fetch(`/api/db/notificaciones?usuario_id=${usuarioId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.ok && Array.isArray(data.notificaciones)) {
          setItems(data.notificaciones);
          const unread = data.notificaciones.filter((n: NotificationItem) => !n.leida).length;
          onUnreadCountChange?.(unread);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadNotifications();
  }, [usuarioId, refreshKey]);

  const unreadCount = items.filter((n) => !n.leida).length;

  const markRead = async (notificacionId?: number) => {
    try {
      await fetch("/api/db/notificaciones/leer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(notificacionId ? { notificacion_id: notificacionId } : { usuario_id: usuarioId }),
      });
      setItems((prev) =>
        prev.map((n) => (!notificacionId || n.notificacion_id === notificacionId ? { ...n, leida: true } : n))
      );
      if (!notificacionId) {
        onUnreadCountChange?.(0);
      } else {
        const nextUnread = items.filter((n) => !n.leida && n.notificacion_id !== notificacionId).length;
        onUnreadCountChange?.(nextUnread);
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="notif-wrap">
      <button
        aria-label="Notificaciones"
        className="notif-bell-btn"
        onClick={() => {
          setOpen((v) => !v);
          loadNotifications();
        }}
        type="button"
      >
        <Icon name="bell" size={16} />
        {unreadCount > 0 && <span className="notif-badge">{unreadCount}</span>}
      </button>

      {open && (
        <div className="notif-dropdown" role="region" aria-label="Bandeja de notificaciones">
          <div className="notif-header">
            <strong>Notificaciones ({unreadCount} nuevas)</strong>
            {unreadCount > 0 && (
              <button onClick={() => markRead()} type="button">Marcar todas leídas</button>
            )}
          </div>
          <div className="notif-list">
            {items.length === 0 ? (
              <div className="notif-empty">No tiene notificaciones por el momento.</div>
            ) : (
              items.map((n) => (
                <button
                  className={`notif-item ${n.leida ? "read" : "unread"}`}
                  key={n.notificacion_id}
                  onClick={() => !n.leida && markRead(n.notificacion_id)}
                  type="button"
                >
                  <div className="notif-item-top">
                    <span className="notif-code">{n.numero_solicitud}</span>
                    <span className="notif-date">{n.fecha}</span>
                  </div>
                  <p>{n.mensaje}</p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height={size}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.8"
      viewBox="0 0 24 24"
      width={size}
    >
      {paths[name]}
    </svg>
  );
}

type MenuItemConfig = {
  label: string;
  icon: IconName;
  expandable?: boolean;
  subItems?: string[];
};

const menuItems: MenuItemConfig[] = [
  { label: "Inicio", icon: "home" },
  {
    label: "Matrícula",
    icon: "monitor",
    expandable: true,
    subItems: ["Matrícula", "Prematrícula"],
  },
  {
    label: "Consultas",
    icon: "search",
    expandable: true,
    subItems: [
      "Información de Matrícula",
      "Horario de Clase",
      "Listado de Grupos",
      "Estado de Solicitud de Cambio de Nota",
      "Estado de Solicitud de Créditos",
      "Estado de Solicitud de RI",
      "Estado de Solicitud de Asignatura",
      "Constancia de Matrícula",
      "Comprobante Banconal",
      "Tutor Académico",
      "Calendario de Exámenes",
      "Carné Digital Estudiantil",
      "Listado de Precalificación",
      "Estado de Solicitud de Certificación de Constancia",
      "Estado de Solicitud de Diploma",
    ],
  },
  {
    label: "Historial",
    icon: "chart",
    expandable: true,
    subItems: ["Historial Académico", "Avance del Plan de Estudio"],
  },
  {
    label: "Estado de cuenta",
    icon: "card",
    expandable: true,
    subItems: ["Estado de Cuenta", "Detalle de Pagos"],
  },
  {
    label: "Retiro e Inclusión",
    icon: "folder",
    expandable: true,
    subItems: [
      "Solicitud de RI",
      "Modificar Solicitud RI",
      "Solicitud de Retiro Fuera de Período o Total",
    ],
  },
  {
    label: "Solicitudes",
    icon: "edit",
    expandable: true,
    subItems: [
      "Cambio de Nota",
      "Historial Académico",
      "Autorización de Asignatura",
      "Certificación de Constancia de Matrícula",
      "Solicitud de título",
    ],
  },
  { label: "Solicitud de título", icon: "graduation" },
  { label: "Salir", icon: "logout" },
];

export type StudentProfileData = {
  estudiante_id?: number;
  usuario_id?: number;
  cedula: string;
  matricula: string;
  nombres: string;
  apellidos: string;
  correo: string;
  facultad: string;
  carrera: string;
  plan_estudio: string;
  sede: string;
  ano_estudio: number;
  turno: string;
  telefono: string;
  telefono_secundario: string;
  correo_secundario: string;
  direccion: string;
  creditos_aprobados: number;
  creditos_totales: number;
  horas_servicio_social: number;
  horas_voluntariado: number;
  indice_academico: number;
  ingles_cel: boolean;
  paz_y_salvo: boolean;
  capitulo_honor: boolean;
  habilitado_tecnico: boolean;
  habilitado_licenciatura: boolean;
  habilitado_ingenieria: boolean;
};

export type ReviewerUser = {
  usuario_id?: number;
  cedula: string;
  nombre: string;
  correo: string;
  rol: string;
  area_cargo: string;
};

const defaultStudentsList: StudentProfileData[] = [
  {
    estudiante_id: 1,
    usuario_id: 1,
    cedula: "3-749-2120",
    matricula: "2023-03-2120",
    nombres: "Israel",
    apellidos: "Vergara",
    correo: "israel.vergara@utp.ac.pa",
    facultad: "INGENIERÍA DE SISTEMAS COMPUTACIONALES",
    carrera: "LIC. EN DESAR. Y GEST. DE SOF.",
    plan_estudio: "LIC. EN DESARROLLO Y GESTIÓN DE SOFTWARE-2023",
    sede: "COLÓN",
    ano_estudio: 4,
    turno: "NOCTURNO",
    telefono: "63533040",
    telefono_secundario: "65882460",
    correo_secundario: "israel.vergara@gmail.com",
    direccion: "Barrio Norte, ciudad de Colón",
    creditos_aprobados: 132,
    creditos_totales: 148,
    horas_servicio_social: 60,
    horas_voluntariado: 25,
    indice_academico: 2.07,
    ingles_cel: true,
    paz_y_salvo: true,
    capitulo_honor: false,
    habilitado_tecnico: true,
    habilitado_licenciatura: true,
    habilitado_ingenieria: false,
  },
  {
    estudiante_id: 2,
    usuario_id: 2,
    cedula: "8-921-1843",
    matricula: "2022-08-1843",
    nombres: "María",
    apellidos: "González",
    correo: "maria.gonzalez@utp.ac.pa",
    facultad: "INGENIERÍA DE SISTEMAS COMPUTACIONALES",
    carrera: "LIC. EN DESAR. Y GEST. DE SOF.",
    plan_estudio: "LIC. EN DESARROLLO Y GESTIÓN DE SOFTWARE-2023",
    sede: "PANAMÁ",
    ano_estudio: 4,
    turno: "DIURNO",
    telefono: "6678-1442",
    telefono_secundario: "6611-2090",
    correo_secundario: "mariagonzalez@gmail.com",
    direccion: "San Francisco, ciudad de Panamá",
    creditos_aprobados: 148,
    creditos_totales: 148,
    horas_servicio_social: 60,
    horas_voluntariado: 25,
    indice_academico: 2.68,
    ingles_cel: true,
    paz_y_salvo: true,
    capitulo_honor: true,
    habilitado_tecnico: true,
    habilitado_licenciatura: true,
    habilitado_ingenieria: false,
  },
  {
    estudiante_id: 3,
    usuario_id: 3,
    cedula: "4-812-963",
    matricula: "2021-04-0963",
    nombres: "Carlos",
    apellidos: "Rodríguez",
    correo: "carlos.rodriguez@utp.ac.pa",
    facultad: "INGENIERÍA DE SISTEMAS COMPUTACIONALES",
    carrera: "INGENIERÍA DE SOFTWARE",
    plan_estudio: "INGENIERÍA DE SOFTWARE-2021",
    sede: "CHIRIQUÍ",
    ano_estudio: 5,
    turno: "DIURNO",
    telefono: "6214-9081",
    telefono_secundario: "6400-8812",
    correo_secundario: "carlos.r@email.com",
    direccion: "David, provincia de Chiriquí",
    creditos_aprobados: 178,
    creditos_totales: 178,
    horas_servicio_social: 60,
    horas_voluntariado: 30,
    indice_academico: 2.35,
    ingles_cel: true,
    paz_y_salvo: true,
    capitulo_honor: false,
    habilitado_tecnico: true,
    habilitado_licenciatura: true,
    habilitado_ingenieria: true,
  },
  {
    estudiante_id: 4,
    usuario_id: 4,
    cedula: "6-715-1094",
    matricula: "2023-06-1094",
    nombres: "Ana",
    apellidos: "Martínez",
    correo: "ana.martinez@utp.ac.pa",
    facultad: "INGENIERÍA DE SISTEMAS COMPUTACIONALES",
    carrera: "LIC. EN DESAR. Y GEST. DE SOF.",
    plan_estudio: "LIC. EN DESARROLLO Y GESTIÓN DE SOFTWARE-2023",
    sede: "VERAGUAS",
    ano_estudio: 3,
    turno: "VESPERTINO",
    telefono: "6992-5570",
    telefono_secundario: "6801-1209",
    correo_secundario: "anam@email.com",
    direccion: "Santiago, provincia de Veraguas",
    creditos_aprobados: 88,
    creditos_totales: 148,
    horas_servicio_social: 40,
    horas_voluntariado: 10,
    indice_academico: 1.89,
    ingles_cel: false,
    paz_y_salvo: true,
    capitulo_honor: false,
    habilitado_tecnico: false,
    habilitado_licenciatura: false,
    habilitado_ingenieria: false,
  },
];

const defaultReviewersList: ReviewerUser[] = [
  {
    usuario_id: 5,
    cedula: "8-710-1001",
    nombre: "Secretaría General UTP",
    correo: "secretaria.general@utp.ac.pa",
    rol: "Revisor",
    area_cargo: "Secretaría General",
  },
  {
    usuario_id: 6,
    cedula: "8-720-2002",
    nombre: "Finanzas UTP",
    correo: "finanzas@utp.ac.pa",
    rol: "Finanzas",
    area_cargo: "Área Financiera",
  },
  {
    usuario_id: 7,
    cedula: "8-730-3003",
    nombre: "Administrador DITIC",
    correo: "admin.ditic@utp.ac.pa",
    rol: "Administrador",
    area_cargo: "Administrador DITIC",
  },
];

function Sidebar({
  selected,
  activeParent,
  studentName,
  onSelect,
  onExit,
}: {
  selected: string;
  activeParent: string;
  studentName: string;
  onSelect: (label: string, parentLabel?: string) => void;
  onExit: () => void;
}) {
  const [openMenu, setOpenMenu] = useState<string | null>(null);

  const handleParentClick = (item: MenuItemConfig) => {
    if (item.label === "Salir") {
      onExit();
      return;
    }
    if (item.expandable && item.subItems) {
      setOpenMenu((prev) => (prev === item.label ? null : item.label));
      return;
    }
    setOpenMenu(null);
    onSelect(item.label, item.label);
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-profile">
        <div className="small-avatar">
          <Icon name="user" size={40} />
        </div>
        <div>
          <strong>Hola, {studentName.toUpperCase()}</strong>
          <span className="online"><i /> En línea</span>
          <span className="period">Periodo: II-2026</span>
        </div>
      </div>
      <nav aria-label="Menú principal">
        {menuItems.map((item) => {
          const isOpen = openMenu === item.label;
          const isCurrentParent = activeParent === item.label && !item.expandable;
          const isDarkParent = isOpen;

          return (
            <div className="nav-group" key={item.label}>
              <button
                aria-expanded={item.expandable ? isOpen : undefined}
                className={`nav-item ${isCurrentParent ? "active" : ""} ${isDarkParent ? "expanded-parent" : ""}`}
                onClick={() => handleParentClick(item)}
                type="button"
              >
                <Icon name={item.icon} size={15} />
                <span>{item.label}</span>
                {item.expandable && <b className={isOpen ? "open" : ""}>‹</b>}
              </button>

              {item.expandable && isOpen && item.subItems && (
                <div className="sub-menu">
                  {item.subItems.map((sub) => {
                    const isSubSelected = selected === sub && activeParent === item.label;
                    return (
                      <button
                        className={`sub-nav-item ${isSubSelected ? "active-sub" : ""}`}
                        key={sub}
                        onClick={() => onSelect(sub, item.label)}
                        type="button"
                      >
                        {sub}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}

function StudentHome({
  student,
  studentRequests,
  onGoToDiploma,
  onGoToConsultStatus,
}: {
  student: StudentProfileData;
  studentRequests: ServiceRequest[];
  onGoToDiploma: () => void;
  onGoToConsultStatus: () => void;
}) {
  const dynamicDetails: [string, string][] = [
    ["Sede", student.sede.toUpperCase()],
    ["Facultad", student.facultad.toUpperCase()],
    ["Carrera", student.carrera.toUpperCase()],
    ["Plan", student.plan_estudio.toUpperCase()],
    ["Año de Estudio", String(student.ano_estudio)],
    ["Indice", Number(student.indice_academico).toFixed(2)],
    ["Turno", student.turno.toUpperCase()],
    ["Activo", "SI"],
    ["Cita de Matrícula", "DESDE MARTES 4 DE AGOSTO DE 2026 A PARTIR DE LAS 03:10 PM"],
    ["Fecha del Servidor", "19/11/2026"],
    ["Hora del Servidor", "6:52:35 PM"],
  ];

  const totalHours = Number(student.horas_servicio_social) + Number(student.horas_voluntariado);
  const latestApproved = studentRequests.find((r) => formatStatusLabel(r.estado).css === "confirmado");
  const latestPending = !latestApproved ? studentRequests[0] : null;

  return (
    <>
      <div className="notice">
        <Icon name="info" size={18} />
        <div>
          <strong>Atención</strong>
          <p>Usted esta debidamente matriculado en este periodo <b>II-2026</b></p>
        </div>
        <button aria-label="Cerrar aviso" type="button">×</button>
      </div>

      {latestApproved && (
        <div className="diploma-approved-notice" role="status">
          <div className="diploma-notice-icon"><Icon name="check" size={18} /></div>
          <div className="diploma-notice-body">
            <strong>Solicitud de Diploma Aceptada — Orden de Retiro Emitida ({latestApproved.id})</strong>
            <p>
              Su solicitud de <b>{latestApproved.titulo}</b> fue aceptada por{" "}
              <b>{latestApproved.aprobadoPor || "Secretaría General UTP"}</b>. La fecha de entrega es el{" "}
              <b>{latestApproved.fechaEntrega || "Por confirmar"}</b>
              {latestApproved.lugarEntrega ? ` en ${latestApproved.lugarEntrega}` : ""}.
            </p>
            {latestApproved.observaciones && (
              <p style={{ marginTop: 4 }}>
                <b>Mensaje de Secretaría General:</b> {latestApproved.observaciones}
              </p>
            )}
          </div>
          <button className="diploma-notice-btn" onClick={onGoToConsultStatus} type="button">
            Ver detalle
          </button>
        </div>
      )}

      {!latestApproved && latestPending && (
        <div className={`diploma-status-notice ${formatStatusLabel(latestPending.estado).css}`} role="status">
          <Icon name={formatStatusLabel(latestPending.estado).css === "rechazado" ? "alert" : "clock"} size={18} />
          <div className="diploma-notice-body">
            <strong>Estado de Solicitud de Diploma ({latestPending.id}) — {formatStatusLabel(latestPending.estado).text}</strong>
            <p>
              Título: <b>{latestPending.titulo}</b>
              {latestPending.observaciones ? ` • ${latestPending.observaciones}` : ""}
            </p>
          </div>
          <button className="diploma-notice-btn" onClick={onGoToConsultStatus} type="button">
            Consultar estado
          </button>
        </div>
      )}

      <div className="schedule-banner">
        <div className="schedule-title">
          <Icon name="megaphone" size={16} />
          <strong>Programación de Matrícula</strong>
        </div>
        <p>
          • Conozca las actividades de matrícula para el <span className="semester-red">II SEMESTRE 2026</span>{" "}
          <button className="program-link" onClick={onGoToDiploma} type="button">
            <Icon name="eye" size={13} /> <b>Ver Programación</b>
          </button>
        </p>
      </div>

      <div className="dashboard-grid">
        <section className="student-card">
          <div className="large-avatar"><Icon name="user" size={95} /></div>
          <label><input defaultChecked type="checkbox" /> Omitir Fotografía</label>
          <h2>{student.apellidos.toUpperCase()}, {student.nombres.toUpperCase()}</h2>
          <p>{student.cedula === "3-749-2120" ? "03-0749-002120" : student.cedula}</p>
          <div className="contact">
            <h3>Información de Contacto:</h3>
            <p><Icon name="mail" size={14} /> Email: <b>{student.correo}</b></p>
            <p><Icon name="key" size={14} /> Contraseña Inicial: <b>Id60395eb!044*</b></p>
            <p><Icon name="phone" size={14} /> Teléfono 1: {student.telefono}</p>
            <p><Icon name="phone" size={14} /> Teléfono 2: {student.telefono_secundario || "65882460"}</p>
          </div>
        </section>

        <section className="details">
          {dynamicDetails.map(([label, value], index) => (
            <div className="detail-row" key={label}>
              <strong>{label}</strong>
              <span className={index === 2 ? "career-bold" : ""}>
                {index === 9 && <Icon name="calendar" size={13} />}
                {index === 10 && <Icon name="clock" size={13} />}
                {value}
              </span>
            </div>
          ))}
          <div className="stats">
            <div className="stat social">
              <b>{student.horas_servicio_social}</b>
              <strong>Horas Servicio Social</strong>
              <Icon name="clock" size={68} />
            </div>
            <div className="stat volunteer">
              <b>{student.horas_voluntariado}</b>
              <strong>Horas Voluntariado</strong>
              <span className="people">Ⅱ</span>
            </div>
            <div className="stat total">
              <b>{totalHours}</b>
              <strong>Horas Totales</strong>
              <Icon name="clock" size={68} />
              <span className="stat-link">Ir a Servicio Social Universitario ➔</span>
            </div>
          </div>
        </section>
      </div>
      <div className="preference"><Icon name="list" /> Preferencias de Matrícula</div>
    </>
  );
}

function DiplomaStatusConsultView({
  student,
  requests,
  onNewRequest,
}: {
  student: StudentProfileData;
  requests: ServiceRequest[];
  onNewRequest: () => void;
}) {
  const downloadOrder = (req: ServiceRequest) => {
    const fechaEnt = req.fechaEntrega || "15/12/2026";
    const lugarEnt = req.lugarEntrega || `Ventanilla de Secretaría Académica — Centro Regional de ${student.sede}`;
    const aprobador = req.aprobadoPor || "Secretaría General UTP";

    openInstitutionalPdf({
      documentTitle: "Orden de Retiro de Diploma Universitario",
      subtitle: "Secretaría General — Gestión de Títulos y Diplomas",
      code: req.id,
      issueDate: "29/11/2026",
      statusText: "Aprobada — Lista para retiro",
      statusTone: "approved",
      introText:
        "La Secretaría General de la Universidad Tecnológica de Panamá certifica que el estudiante abajo indicado ha cumplido satisfactoriamente con la Revisión Final de Créditos, Servicio Social Universitario, certificación de idioma inglés, Paz y Salvo institucional (SIPAF) y aranceles reglamentarios.",
      fields: [
        { label: "Estudiante", value: `${student.apellidos.toUpperCase()}, ${student.nombres.toUpperCase()}` },
        { label: "Cédula de identidad", value: student.cedula },
        { label: "Sede / Centro Regional", value: student.sede.toUpperCase() },
        { label: "Facultad", value: student.facultad },
        { label: "Carrera", value: student.carrera, fullWidth: true },
        { label: "Título aprobado", value: req.titulo, fullWidth: true },
        { label: "Nombre impreso en el diploma", value: req.nombreDiploma },
        { label: "Aceptado por", value: aprobador },
      ],
      highlightBox: {
        title: "Instrucciones y Fecha Programada de Entrega",
        lines: [
          `Fecha de entrega asignada: ${fechaEnt}`,
          `Lugar / Ventanilla de retiro: ${lugarEnt}`,
          ...(req.observaciones ? [`Mensaje de Secretaría General: ${req.observaciones}`] : []),
          "Requisitos para retirar: Presentar cédula de identidad personal vigente y esta Orden de Retiro impresa o digital.",
        ],
      },
      footerNote: "Orden oficial emitida por Secretaría General — Universidad Tecnológica de Panamá.",
    });
  };

  return (
    <section className="service-content">
      <div className="service-section-heading">
        <div>
          <h2>Estado de Solicitud de Diploma</h2>
          <p>Consulte el avance de sus solicitudes, la aprobación de Secretaría General y su fecha programada de entrega.</p>
        </div>
        <div className="service-heading-actions">
          <span>{requests.length} {requests.length === 1 ? "solicitud" : "solicitudes"}</span>
          <button className="primary-button" onClick={onNewRequest} type="button">
            Nueva solicitud
          </button>
        </div>
      </div>

      <div className="requests-table-wrap">
        <table className="requests-table">
          <thead>
            <tr>
              <th>N.º Solicitud</th>
              <th>Título solicitado</th>
              <th>Pago (Finanzas)</th>
              <th>Estado</th>
              <th>Aceptado por</th>
              <th>Fecha de entrega</th>
              <th>Lugar de retiro / Observaciones</th>
              <th>Orden</th>
            </tr>
          </thead>
          <tbody>
            {requests.map((req) => {
              const st = formatStatusLabel(req.estado);
              const pay = formatPaymentLabel(req.pagoEstado);
              const isApproved = st.css === "confirmado";
              return (
                <tr key={req.id}>
                  <td><strong>{req.id}</strong></td>
                  <td>{req.titulo}</td>
                  <td><span className={`table-status ${pay.css}`}>{pay.text}</span></td>
                  <td><span className={`table-status ${st.css}`}>{st.text}</span></td>
                  <td>{isApproved ? (req.aprobadoPor || "Secretaría General UTP") : "—"}</td>
                  <td>
                    {isApproved ? (
                      <strong>{req.fechaEntrega || "15/12/2026"}</strong>
                    ) : (
                      "Pendiente"
                    )}
                  </td>
                  <td>
                    {isApproved ? (
                      <div>
                        <div>{req.lugarEntrega || `Secretaría Académica — Sede ${student.sede}`}</div>
                        {req.observaciones && (
                          <div style={{ color: "#1f6038", fontSize: 11, marginTop: 3 }}>
                            <b>Mensaje:</b> {req.observaciones}
                          </div>
                        )}
                      </div>
                    ) : (
                      req.observaciones || "En proceso de verificación"
                    )}
                  </td>
                  <td>
                    {isApproved ? (
                      <button className="review-action-btn" onClick={() => downloadOrder(req)} type="button">
                        Descargar PDF
                      </button>
                    ) : (
                      <span style={{ color: "#8a949b", fontSize: 11 }}>En trámite</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {requests.length === 0 && (
              <tr>
                <td className="empty-results" colSpan={8}>
                  Aún no tiene solicitudes de diploma registradas. Puede iniciar una desde el menú "Solicitud de título".
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ConstanciaMatriculaView({ student }: { student: StudentProfileData }) {
  const handleDownloadMatriculaPdf = () => {
    openInstitutionalPdf({
      documentTitle: "Constancia de Matrícula Oficial",
      subtitle: "Vicerrectoría Académica — Dirección de Tecnología de la Información y Comunicaciones",
      code: `MAT-II-2026-${student.matricula || student.cedula}`,
      issueDate: "29/11/2026",
      statusText: "Matriculado — Período II-2026",
      statusTone: "info",
      introText:
        "Por medio de la presente se hace constar que el estudiante cuyos datos se detallan a continuación se encuentra debidamente matriculado y activo en la Universidad Tecnológica de Panamá para el Segundo Semestre del año académico 2026 (Período II-2026).",
      fields: [
        { label: "Estudiante", value: `${student.apellidos.toUpperCase()}, ${student.nombres.toUpperCase()}` },
        { label: "Cédula de identidad", value: student.cedula },
        { label: "Matrícula", value: student.matricula || "2023-03-2120" },
        { label: "Sede / Centro Regional", value: student.sede.toUpperCase() },
        { label: "Facultad", value: student.facultad, fullWidth: true },
        { label: "Carrera", value: student.carrera },
        { label: "Plan de estudio", value: student.plan_estudio },
        { label: "Año de estudio", value: `${student.ano_estudio}.º Año` },
        { label: "Turno", value: student.turno.toUpperCase() },
        { label: "Índice académico", value: Number(student.indice_academico).toFixed(2) },
        { label: "Horas de Servicio Social y Voluntariado", value: `${Number(student.horas_servicio_social) + Number(student.horas_voluntariado)} horas acumuladas` },
        { label: "Correo institucional", value: student.correo, fullWidth: true },
      ],
      highlightBox: {
        title: "Validez del Documento",
        lines: [
          "Estado de matrícula: ACTIVO y debidamente matriculado en el período II-2026.",
          "Esta constancia puede ser utilizada para trámites académicos, bancarios y administrativos internos.",
        ],
      },
      footerNote: "Constancia de Matrícula generada desde el Sitio de Estudiantes — Matrícula UTP.",
    });
  };

  return (
    <section className="service-content">
      <div className="service-section-heading">
        <div>
          <h2>Constancia de Matrícula — Período II-2026</h2>
          <p>Visualice sus datos de matrícula activa y descargue su constancia oficial en PDF con el sello institucional de la UTP.</p>
        </div>
        <div className="service-heading-actions">
          <button className="primary-button" onClick={handleDownloadMatriculaPdf} type="button">
            <Icon name="download" /> Descargar PDF con logo UTP
          </button>
        </div>
      </div>

      <div className="detail-form" style={{ padding: "22px 25px" }}>
        <label>Estudiante<input readOnly value={`${student.apellidos.toUpperCase()}, ${student.nombres.toUpperCase()}`} /></label>
        <label>Cédula<input readOnly value={student.cedula} /></label>
        <label>Sede / Centro Regional<input readOnly value={student.sede.toUpperCase()} /></label>
        <label>Período académico<input readOnly value="II SEMESTRE 2026 (ACTIVO)" /></label>
        <label className="wide-field">Facultad<input readOnly value={student.facultad} /></label>
        <label className="wide-field">Carrera y Plan<input readOnly value={`${student.carrera} — ${student.plan_estudio}`} /></label>
        <label>Año de estudio y Turno<input readOnly value={`${student.ano_estudio}.º Año • ${student.turno.toUpperCase()}`} /></label>
        <label>Índice académico<input readOnly value={Number(student.indice_academico).toFixed(2)} /></label>
      </div>
    </section>
  );
}

function MatriculaInactiveView() {
  return (
    <section className="inactive-wrapper">
      <div className="warning-notice">
        <Icon name="alert" size={18} />
        <div>
          <strong>Atención</strong>
          <p>El período de matrícula está inactivo</p>
        </div>
        <button aria-label="Cerrar aviso" type="button">×</button>
      </div>
      <div className="utp-copyright">© 2026 - Universidad Tecnológica de Panamá - DITIC</div>
    </section>
  );
}

type Degree = "tecnico" | "licenciatura" | "ingenieria";

const degreeLabels: Record<Degree, string> = {
  tecnico: "Técnico en Desarrollo de Software",
  licenciatura: "Licenciatura en Desarrollo y Gestión de Software",
  ingenieria: "Ingeniería de Software",
};

type RequirementRow = {
  requisito: string;
  detalle: string;
  estado: "Completo" | "En revisión" | "Pendiente";
};

function getStudentDegreeRequirements(student: StudentProfileData, degree: Degree): RequirementRow[] {
  const totalSocial = Number(student.horas_servicio_social) + Number(student.horas_voluntariado);
  const socialOk = Number(student.horas_servicio_social) >= 60;
  const pazOk = Boolean(student.paz_y_salvo);
  const inglesOk = Boolean(student.ingles_cel);

  if (degree === "tecnico") {
    const planTecOk = Boolean(student.habilitado_tecnico) && Number(student.creditos_aprobados) >= 105;
    return [
      {
        requisito: "Plan de estudios (I a III año)",
        detalle: planTecOk
          ? `Asignaturas del bloque técnico aprobadas (${student.creditos_aprobados} créditos • Índice: ${Number(student.indice_academico).toFixed(2)})`
          : `Posee asignaturas pendientes del bloque técnico (${student.creditos_aprobados} / 105 créditos requeridos)`,
        estado: planTecOk ? "Completo" : "Pendiente",
      },
      {
        requisito: "Servicio Social Universitario",
        detalle: `${student.horas_servicio_social} h de Servicio Social y ${student.horas_voluntariado} h de Voluntariado (${totalSocial} h registradas)`,
        estado: socialOk ? "Completo" : "Pendiente",
      },
      {
        requisito: "Paz y Salvo institucional (SIPAF)",
        detalle: pazOk
          ? "Sin saldos pendientes en Finanzas, Biblioteca ni Laboratorios"
          : "Mantiene saldo o préstamo pendiente en el sistema SIPAF",
        estado: pazOk ? "Completo" : "Pendiente",
      },
      {
        requisito: "Arancel de diploma e historial académico",
        detalle: student.capitulo_honor
          ? "Exonerado por pertenecer al Capítulo de Honor Sigma Lambda"
          : "Diploma B/. 63.00 + Historial académico de graduado B/. 10.00 (Total: B/. 73.00)",
        estado: "Completo",
      },
    ];
  }

  if (degree === "licenciatura") {
    const licCompleta = Boolean(student.habilitado_licenciatura) && Number(student.creditos_aprobados) >= 148;
    const licEnCurso = Boolean(student.habilitado_licenciatura) && Number(student.creditos_aprobados) >= 120;
    return [
      {
        requisito: "Plan de estudios de Licenciatura (I a IV año)",
        detalle: licCompleta
          ? `100% de asignaturas de Licenciatura aprobadas (${student.creditos_aprobados} / ${student.creditos_totales} créditos)`
          : licEnCurso
            ? `Cursando IV año (${student.creditos_aprobados} / ${student.creditos_totales} créditos) — Sujeto a cierre de actas`
            : `Créditos insuficientes para Licenciatura (${student.creditos_aprobados} / 148 créditos)`,
        estado: licCompleta ? "Completo" : licEnCurso ? "En revisión" : "Pendiente",
      },
      {
        requisito: "Opción de Trabajo de Graduación",
        detalle: licCompleta
          ? "Opción de trabajo de graduación registrada en expediente"
          : licEnCurso
            ? "Tesis, Práctica Profesional o Asignaturas de Postgrado en validación"
            : "Requiere aprobar las asignaturas de IV año para sustentar",
        estado: licCompleta ? "Completo" : licEnCurso ? "En revisión" : "Pendiente",
      },
      {
        requisito: "Certificación del Idioma Inglés (CEL)",
        detalle: inglesOk
          ? "Certificación emitida por el Centro Especializado en Lenguas"
          : "No registra certificación vigente del idioma inglés en el CEL UTP",
        estado: inglesOk ? "Completo" : "Pendiente",
      },
      {
        requisito: "Servicio Social Universitario y Paz y Salvo",
        detalle:
          socialOk && pazOk
            ? `${totalSocial} horas totales completadas y estado financiero al día`
            : `Servicio Social: ${student.horas_servicio_social}/60 h • Paz y Salvo: ${pazOk ? "Al día" : "Pendiente"}`,
        estado: socialOk && pazOk ? "Completo" : "Pendiente",
      },
      {
        requisito: "Arancel de diploma e historial académico",
        detalle: student.capitulo_honor
          ? "Exonerado por pertenecer al Capítulo de Honor Sigma Lambda"
          : "Diploma B/. 63.00 + Historial académico de graduado B/. 10.00 (Total: B/. 73.00)",
        estado: "Completo",
      },
    ];
  }

  const ingOk = Boolean(student.habilitado_ingenieria) && Number(student.creditos_aprobados) >= 175;
  return [
    {
      requisito: "Plan de estudios de Ingeniería (I a V año)",
      detalle: ingOk
        ? `100% de asignaturas de Ingeniería aprobadas (${student.creditos_aprobados} / ${student.creditos_totales} créditos)`
        : `Posee asignaturas pendientes correspondientes al V año del plan de Ingeniería (${student.creditos_aprobados} / 178 créditos)`,
      estado: ingOk ? "Completo" : "Pendiente",
    },
    {
      requisito: "Opción de Trabajo de Graduación de Ingeniería",
      detalle: ingOk
        ? "Trabajo de Graduación / Tesis de Ingeniería aprobada"
        : "Requiere culminar el plan de estudios de V año para habilitar la sustentación",
      estado: ingOk ? "Completo" : "Pendiente",
    },
    {
      requisito: "Certificación del Idioma Inglés (CEL)",
      detalle: inglesOk
        ? "Certificación emitida por el Centro Especializado en Lenguas"
        : "No registra certificación vigente del idioma inglés en el CEL UTP",
      estado: inglesOk ? "Completo" : "Pendiente",
    },
    {
      requisito: "Servicio Social Universitario y Paz y Salvo",
      detalle:
        socialOk && pazOk
          ? `${totalSocial} h registradas y Paz y Salvo verificado en SIPAF`
          : `Servicio Social: ${student.horas_servicio_social}/60 h • Paz y Salvo: ${pazOk ? "Al día" : "Pendiente"}`,
      estado: socialOk && pazOk ? "Completo" : "Pendiente",
    },
  ];
}

function TitleRequest({
  student,
  onNotify,
}: {
  student: StudentProfileData;
  onNotify?: (msg: string, type?: "success" | "warning" | "error") => void;
}) {
  const defaultDeg: Degree = student.habilitado_ingenieria
    ? "ingenieria"
    : student.creditos_aprobados >= 148
      ? "licenciatura"
      : "tecnico";
  const [degree, setDegree] = useState<Degree>(defaultDeg);
  const [view, setView] = useState<"form" | "status">("form");
  const [showRejection, setShowRejection] = useState(false);
  const [diplomaName, setDiplomaName] = useState(`${student.nombres} ${student.apellidos}`.toUpperCase());
  const [phone, setPhone] = useState(student.telefono || "6353-3040");
  const [secondaryEmail, setSecondaryEmail] = useState(
    student.correo_secundario || student.correo.replace("@utp.ac.pa", "@gmail.com")
  );
  const [address, setAddress] = useState(student.direccion || `Centro Regional de ${student.sede}`);
  const [graduationOption, setGraduationOption] = useState("Práctica Profesional");
  const [paymentMethod, setPaymentMethod] = useState("Banco Nacional de Panamá (Comprobante Banconal)");
  const [paymentReceipt, setPaymentReceipt] = useState("BNC-2026-04821");
  const [honorChapter, setHonorChapter] = useState(Boolean(student.capitulo_honor));
  const [idFileName, setIdFileName] = useState(`cedula_${student.cedula}.pdf`);
  const [receiptFileName, setReceiptFileName] = useState("recibo_arancel_secretaria.pdf");
  const [requestNumber, setRequestNumber] = useState("ST-2026-00482");
  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    setDiplomaName(`${student.nombres} ${student.apellidos}`.toUpperCase());
    setPhone(student.telefono || "6353-3040");
    setSecondaryEmail(student.correo_secundario || student.correo.replace("@utp.ac.pa", "@gmail.com"));
    setAddress(student.direccion || `Centro Regional de ${student.sede}`);
    setHonorChapter(Boolean(student.capitulo_honor));
    setIdFileName(`cedula_${student.cedula}.pdf`);
    setDegree(
      student.habilitado_ingenieria
        ? "ingenieria"
        : student.creditos_aprobados >= 148
          ? "licenciatura"
          : "tecnico"
    );
    setView("form");
  }, [student]);

  const requirements = getStudentDegreeRequirements(student, degree);
  const hasPendingRequirements = requirements.some((r) => r.estado === "Pendiente");
  const allRequirementsComplete = requirements.every((r) => r.estado === "Completo");

  const submitRequest = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setValidationError("");

    if (!diplomaName.trim() || !phone.trim() || !address.trim()) {
      setValidationError("Por favor complete todos los datos personales obligatorios antes de continuar.");
      return;
    }

    if (!honorChapter && !paymentReceipt.trim()) {
      setValidationError("Debe indicar el número de comprobante de pago del arancel (B/. 73.00) o marcar exoneración por Capítulo de Honor.");
      return;
    }

    if (hasPendingRequirements) {
      setShowRejection(true);
      return;
    }

    const estadoInicial = honorChapter ? "En revision" : "Pendiente";

    try {
      const response = await fetch("/api/db/solicitudes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cedula: student.cedula,
          titulo: degreeLabels[degree],
          nivel_academico: degree,
          enfoque_solicitud: degree === "tecnico" ? "curricular" : "graduacion",
          modalidad_graduacion: degree === "tecnico" ? "Culminación de plan técnico" : graduationOption,
          recibo_pago: honorChapter ? "EXONERADO-HONOR" : paymentReceipt.trim(),
          nombreDiploma: diplomaName.trim(),
          estado: estadoInicial,
          observaciones: honorChapter
            ? "Exonerado por Capítulo de Honor. En espera de Revisión Final en Secretaría General."
            : `Comprobante ${paymentReceipt.trim()} enviado a Área Financiera para validación de pago.`,
        }),
      });

      const data = await response.json();
      if (!response.ok || !data.ok) {
        setValidationError(data.error || "No se pudo registrar la solicitud. Intente nuevamente.");
        return;
      }

      if (data.numero_solicitud) {
        setRequestNumber(data.numero_solicitud);
        onNotify?.(
          honorChapter
            ? `Solicitud ${data.numero_solicitud} enviada a Secretaría General (Exonerado por Capítulo de Honor).`
            : `Solicitud ${data.numero_solicitud} registrada y enviada a Área Financiera para validar pago.`,
          "success"
        );
      }
      setView("status");
    } catch {
      setValidationError("No se pudo conectar con la base de datos local. Verifique que el servidor esté encendido.");
    }
  };

  const downloadCopy = () => {
    openInstitutionalPdf({
      documentTitle: "Constancia de Solicitud de Revisión Final y Diploma",
      subtitle: "Secretaría General — Trámite de Título Universitario",
      code: requestNumber,
      issueDate: "29/11/2026",
      statusText: honorChapter ? "En Revisión Final (Secretaría General)" : "Pendiente de Validación de Pago (Finanzas)",
      statusTone: "pending",
      introText:
        "Se deja constancia del registro de la solicitud de Revisión Final de Créditos y confección de diploma universitario correspondiente al estudiante abajo identificado en el Sistema de Matrícula UTP.",
      fields: [
        { label: "Estudiante", value: `${student.apellidos.toUpperCase()}, ${student.nombres.toUpperCase()}` },
        { label: "Cédula de identidad", value: student.cedula },
        { label: "Sede / Centro Regional", value: student.sede.toUpperCase() },
        { label: "Facultad", value: student.facultad },
        { label: "Carrera", value: student.carrera, fullWidth: true },
        { label: "Título solicitado", value: degreeLabels[degree], fullWidth: true },
        { label: "Nombre impreso en el diploma", value: diplomaName },
        {
          label: "Opción de graduación",
          value: degree === "tecnico" ? "Salida intermedia curricular (III año completado)" : graduationOption,
        },
        {
          label: "Arancel (Diploma B/. 63.00 + Historial B/. 10.00)",
          value: honorChapter ? "Exonerado (Capítulo de Honor Sigma Lambda)" : `B/. 73.00 — Recibo ${paymentReceipt}`,
          fullWidth: true,
        },
      ],
      highlightBox: {
        title: "Próximo Paso del Trámite",
        lines: honorChapter
          ? [
              "Su solicitud fue enviada directamente a Secretaría General para la Revisión Final de Créditos.",
              "Cuando sea aceptada, recibirá una notificación con la fecha y lugar de entrega de su diploma.",
            ]
          : [
              "1. Área Financiera validará su comprobante de pago y Paz y Salvo en SIPAF.",
              "2. Luego Secretaría General completará la Revisión Final y le asignará la fecha de entrega de su diploma.",
            ],
      },
      footerNote: "Constancia oficial generada por el módulo DIPLO-UTP — Universidad Tecnológica de Panamá.",
    });
  };

  if (view === "status") {
    return (
      <section className="request-wrapper">
        <div className="status-card">
          <div className="status-icon pending">
            <Icon name="clock" size={38} />
          </div>
          <span className="status-badge pending">
            {honorChapter ? "En revisión — Secretaría General" : "Pendiente — Validación de pago"}
          </span>
          <h2>Solicitud de Diploma registrada</h2>
          <p className="status-description">
            {honorChapter
              ? "Su solicitud fue registrada con exoneración por Capítulo de Honor y enviada a Secretaría General. Una vez aprobada, recibirá el mensaje con la fecha y lugar para retirar su diploma."
              : "Su solicitud fue registrada y enviada al Área Financiera para confirmar su pago y Paz y Salvo (SIPAF). Posteriormente, Secretaría General realizará la Revisión Final y le notificará la fecha de entrega."}
          </p>

          <div className="request-summary">
            <div><span>N.º de solicitud</span><strong>{requestNumber}</strong></div>
            <div><span>Título solicitado</span><strong>{degreeLabels[degree]}</strong></div>
            <div><span>Nombre en el diploma</span><strong>{diplomaName}</strong></div>
            <div><span>Arancel de Secretaría General</span><strong>{honorChapter ? "Exonerado (Capítulo de Honor)" : `B/. 73.00 — Recibo ${paymentReceipt}`}</strong></div>
          </div>

          <div className="status-actions">
            <button className="secondary-button" onClick={() => setView("form")} type="button">
              Regresar al formulario
            </button>
            <button className="primary-button" onClick={downloadCopy} type="button">
              <Icon name="download" /> Descargar constancia (PDF)
            </button>
          </div>
        </div>
      </section>
    );
  }

  const pendingList = requirements.filter((r) => r.estado === "Pendiente");

  return (
    <section className="request-wrapper">
      <form className="request-card" noValidate onSubmit={submitRequest}>
        <div className="request-heading">
          <div className="request-heading-icon"><Icon name="graduation" size={26} /></div>
          <div>
            <h2>Solicitud de Revisión Final y Diploma</h2>
            <p>Secretaría General — Verificación de requisitos académicos y solicitud de título universitario.</p>
          </div>
        </div>

        <div className="form-notice">
          <Icon name="info" />
          <span>
            El nombre que indique para el diploma debe coincidir exactamente con su cédula de identidad personal.
          </span>
        </div>

        <fieldset className="degree-fieldset">
          <legend>1. Seleccione el título a solicitar</legend>
          <div className="degree-options">
            {(Object.keys(degreeLabels) as Degree[]).map((value) => (
              <label className={`degree-option ${degree === value ? "selected" : ""}`} key={value}>
                <input
                  checked={degree === value}
                  name="degree"
                  onChange={() => {
                    setDegree(value);
                    setValidationError("");
                  }}
                  type="radio"
                  value={value}
                />
                <span className="degree-icon"><Icon name="graduation" size={23} /></span>
                <span>
                  <strong>
                    {value === "tecnico" ? "Técnico" : value === "licenciatura" ? "Licenciatura" : "Ingeniería"}
                  </strong>
                  <small>{degreeLabels[value]}</small>
                </span>
              </label>
            ))}
          </div>

          <div className="requirements-panel">
            <div className="requirements-panel-header">
              <strong>Verificación de requisitos en su expediente ({degreeLabels[degree]})</strong>
              <span className={`req-overall-badge ${hasPendingRequirements ? "no-cumple" : allRequirementsComplete ? "cumple" : "revision"}`}>
                {hasPendingRequirements
                  ? "Requisitos incompletos"
                  : allRequirementsComplete
                    ? "Habilitado para solicitud"
                    : "Sujeto a revisión final"}
              </span>
            </div>
            <table className="requirements-table">
              <thead>
                <tr>
                  <th>Requisito reglamentario UTP</th>
                  <th>Detalle en el expediente</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {requirements.map((item) => (
                  <tr key={item.requisito}>
                    <td><strong>{item.requisito}</strong></td>
                    <td>{item.detalle}</td>
                    <td>
                      <span
                        className={`req-status-pill ${
                          item.estado === "Completo"
                            ? "completo"
                            : item.estado === "En revisión"
                              ? "en-revision"
                              : "pendiente"
                        }`}
                      >
                        {item.estado}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </fieldset>

        <div className="section-subtitle">2. Datos del estudiante y confección del diploma</div>

        <div className="form-grid">
          <label htmlFor="sede">Sede o Centro Regional</label>
          <input id="sede" readOnly type="text" value={`CENTRO REGIONAL DE ${student.sede.toUpperCase()}`} />

          <label htmlFor="faculty">Facultad</label>
          <select id="faculty" value="sistemas" onChange={() => {}}>
            <option value="sistemas">{student.facultad}</option>
          </select>

          <label htmlFor="career">Carrera</label>
          <select id="career" value="software" onChange={() => {}}>
            <option value="software">{student.carrera}</option>
          </select>

          <label htmlFor="cedula-est">Cédula de identidad</label>
          <input id="cedula-est" readOnly type="text" value={student.cedula} />

          <label htmlFor="diploma-name">Nombre para el diploma *</label>
          <input
            id="diploma-name"
            name="diplomaName"
            onChange={(e) => setDiplomaName(e.target.value)}
            placeholder="Tal como aparece en su cédula"
            required
            type="text"
            value={diplomaName}
          />

          <label htmlFor="email">Correo institucional *</label>
          <input
            id="email"
            name="email"
            readOnly
            type="email"
            value={student.correo}
          />

          <label htmlFor="secondary-email">Correo personal</label>
          <input
            id="secondary-email"
            name="secondaryEmail"
            onChange={(e) => setSecondaryEmail(e.target.value)}
            placeholder="correo@ejemplo.com"
            type="email"
            value={secondaryEmail}
          />

          <label htmlFor="phone">Teléfono de contacto *</label>
          <input
            id="phone"
            inputMode="tel"
            name="phone"
            onChange={(e) => setPhone(e.target.value)}
            required
            type="tel"
            value={phone}
          />

          <label htmlFor="address">Dirección residencial *</label>
          <input
            id="address"
            name="address"
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Provincia, distrito, corregimiento, calle o barriada"
            required
            type="text"
            value={address}
          />
        </div>

        <div className="section-subtitle">3. Requisitos de graduación, aranceles y documentos</div>

        <div className="form-grid">
          <label htmlFor="grad-option">Opción de graduación</label>
          {degree === "tecnico" ? (
            <input
              id="grad-option"
              readOnly
              type="text"
              value="Culminación de asignaturas de I a III año (Salida intermedia de Técnico)"
            />
          ) : (
            <select
              id="grad-option"
              onChange={(e) => setGraduationOption(e.target.value)}
              value={graduationOption}
            >
              <option value="Práctica Profesional">Práctica Profesional</option>
              <option value="Trabajo de Graduación (Tesis)">Trabajo de Graduación (Tesis)</option>
              <option value="Asignaturas de Postgrado">Asignaturas de Postgrado</option>
              <option value="Certificación Internacional">Certificación Internacional</option>
            </select>
          )}

          <label htmlFor="arancel-info">Arancel reglamentario</label>
          <input
            id="arancel-info"
            readOnly
            type="text"
            value="B/. 73.00 (Diploma de Pregrado B/. 63.00 + Historial Académico de Graduado B/. 10.00)"
          />

          <label htmlFor="honor-check">Capítulo de Honor</label>
          <label className="inline-checkbox" htmlFor="honor-check">
            <input
              checked={honorChapter}
              id="honor-check"
              onChange={(e) => setHonorChapter(e.target.checked)}
              type="checkbox"
            />
            <span>Pertenezco al Capítulo de Honor Sigma Lambda (Exonerado de pago de diploma e historial)</span>
          </label>

          {!honorChapter && (
            <>
              <label htmlFor="payment-method">Modalidad de pago</label>
              <select
                id="payment-method"
                onChange={(e) => setPaymentMethod(e.target.value)}
                value={paymentMethod}
              >
                <option value="Banco Nacional de Panamá (Comprobante Banconal)">Banco Nacional de Panamá (Comprobante Banconal)</option>
                <option value="Caja de la Sede / Centro Regional UTP">Caja de la Sede / Centro Regional UTP</option>
                <option value="Banca en Línea / ACH">Banca en Línea / ACH</option>
              </select>

              <label htmlFor="payment-receipt">N.º de recibo o comprobante *</label>
              <input
                id="payment-receipt"
                onChange={(e) => setPaymentReceipt(e.target.value)}
                placeholder="Ingrese el número del recibo de pago"
                type="text"
                value={paymentReceipt}
              />
            </>
          )}

          <label htmlFor="doc-cedula">Copia de cédula vigente *</label>
          <div className="file-upload-row">
            <input
              accept=".pdf,.jpg,.jpeg,.png"
              id="doc-cedula"
              onChange={(e) => setIdFileName(e.target.files?.[0]?.name || idFileName)}
              type="file"
            />
            <span className="file-attached">Archivo: <b>{idFileName}</b> (PDF / Imagen, máx. 5 MB)</span>
          </div>

          <label htmlFor="doc-recibo">Comprobante de pago *</label>
          <div className="file-upload-row">
            <input
              accept=".pdf,.jpg,.jpeg,.png"
              id="doc-recibo"
              onChange={(e) => setReceiptFileName(e.target.files?.[0]?.name || receiptFileName)}
              type="file"
            />
            <span className="file-attached">
              Archivo: <b>{honorChapter ? "constancia_capitulo_honor.pdf" : receiptFileName}</b>
            </span>
          </div>
        </div>

        {validationError && (
          <div className="form-validation-error" role="alert">
            <Icon name="alert" size={16} />
            <span>{validationError}</span>
          </div>
        )}

        <div className="form-actions">
          <button className="primary-button" type="submit">
            <Icon name="send" /> {hasPendingRequirements ? "Validar requisitos y enviar" : "Enviar solicitud de revisión final"}
          </button>
        </div>
      </form>

      {showRejection && (
        <div className="modal-backdrop" role="presentation">
          <div aria-labelledby="rejection-title" aria-modal="true" className="rejection-modal" role="alertdialog">
            <div className="rejection-icon"><Icon name="alert" size={34} /></div>
            <h2 id="rejection-title">No cumple con los requisitos para este título</h2>
            <p>
              Según el expediente de <b>{student.nombres} {student.apellidos}</b> ({student.cedula}), no es posible procesar la solicitud para <b>{degreeLabels[degree]}</b> por los siguientes pendientes:
            </p>
            <div className="rejection-details">
              {pendingList.map((p) => (
                <div key={p.requisito} style={{ marginBottom: 6 }}>
                  • <b>{p.requisito}:</b> {p.detalle}
                </div>
              ))}
            </div>
            <button className="primary-button" onClick={() => setShowRejection(false)} type="button">
              Entendido
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

type ServiceRequest = {
  id: string;
  cedula: string;
  nombre: string;
  apellido: string;
  centro: string;
  estado: string;
  titulo: string;
  correo: string;
  telefono: string;
  facultad: string;
  carrera: string;
  nombreDiploma: string;
  correoSecundario: string;
  direccion: string;
  fecha: string;
  indice?: string;
  creditos?: string;
  horasSocial?: string;
  inglesCel?: string;
  pazYSalvo?: string;
  modalidadGraduacion?: string;
  arancelRecibo?: string;
  arancelMonto?: string;
  pagoEstado?: string;
  pagoObservaciones?: string;
  pagoMonto?: number;
  capituloHonor?: boolean;
  paz_salvo_ok?: boolean;
  ingles_ok?: boolean;
  social_ok?: boolean;
  plan_ok?: boolean;
  docCedula?: string;
  docComprobante?: string;
  observaciones?: string;
  fechaEntrega?: string;
  lugarEntrega?: string;
  aprobadoPor?: string;
};

type AdminUserRow = {
  usuario_id: number;
  cedula: string;
  nombre: string;
  correo: string;
  rol: "Estudiante" | "Revisor" | "Finanzas" | "Administrador";
  area_cargo: string;
  activo: boolean;
  fecha_creacion: string;
};

type AuditLogRow = {
  historial_id: number;
  numero_solicitud: string;
  usuario: string;
  rol: string;
  estado_anterior: string;
  estado_nuevo: string;
  comentario: string;
  fecha: string;
};

const fallbackServiceRequests: ServiceRequest[] = [
  {
    id: "ST-2026-00482",
    cedula: "3-749-2120",
    nombre: "Israel",
    apellido: "Vergara",
    centro: "Colón",
    estado: "Confirmado",
    titulo: "Técnico en Desarrollo de Software",
    correo: "israel.vergara@utp.ac.pa",
    telefono: "6353-3040",
    facultad: "Ingeniería de Sistemas Computacionales",
    carrera: "Lic. en Desarrollo y Gestión de Software",
    nombreDiploma: "ISRAEL VERGARA",
    correoSecundario: "israel.vergara@gmail.com",
    direccion: "Barrio Norte, ciudad de Colón",
    fecha: "27/09/2026",
    indice: "2.07",
    creditos: "105 / 105 créditos (I a III año aprobados)",
    horasSocial: "85 horas completadas (60 h Servicio Social + 25 h Voluntariado)",
    inglesCel: "Certificado CEL UTP aprobado",
    pazYSalvo: "Paz y Salvo (Finanzas, Biblioteca y Laboratorios)",
    modalidadGraduacion: "Culminación de plan técnico (Salida intermedia)",
    arancelRecibo: "BNC-2026-04821",
    arancelMonto: "B/. 73.00 (Diploma B/. 63.00 + Historial B/. 10.00)",
    pagoEstado: "Confirmado",
    pagoMonto: 73,
    paz_salvo_ok: true,
    ingles_ok: true,
    social_ok: true,
    plan_ok: true,
    docCedula: "cedula_3-749-2120.pdf",
    docComprobante: "recibo_arancel_secretaria.pdf",
    observaciones: "Expediente verificado conforme al plan de estudio. Orden de retiro de diploma emitida.",
  },
  {
    id: "ST-2026-00483",
    cedula: "8-921-1843",
    nombre: "María",
    apellido: "González",
    centro: "Panamá",
    estado: "En espera",
    titulo: "Licenciatura en Desarrollo y Gestión de Software",
    correo: "maria.gonzalez@utp.ac.pa",
    telefono: "6678-1442",
    facultad: "Ingeniería de Sistemas Computacionales",
    carrera: "Lic. en Desarrollo y Gestión de Software",
    nombreDiploma: "MARÍA GONZÁLEZ",
    correoSecundario: "mariagonzalez@gmail.com",
    direccion: "San Francisco, ciudad de Panamá",
    fecha: "28/09/2026",
    indice: "2.68",
    creditos: "148 / 148 créditos (IV año culminado)",
    horasSocial: "85 horas completadas (60 h Servicio Social + 25 h Voluntariado)",
    inglesCel: "Certificado CEL UTP aprobado",
    pazYSalvo: "Paz y Salvo (SIPAF sin saldo pendiente)",
    modalidadGraduacion: "Práctica Profesional",
    arancelRecibo: "BNC-2026-05190",
    arancelMonto: "B/. 73.00 (Diploma B/. 63.00 + Historial B/. 10.00)",
    pagoEstado: "En verificacion",
    pagoMonto: 73,
    paz_salvo_ok: true,
    ingles_ok: true,
    social_ok: true,
    plan_ok: true,
    docCedula: "cedula_8-921-1843.pdf",
    docComprobante: "comprobante_banconal_05190.pdf",
    observaciones: "Pendiente validación de pago en Finanzas y revisión final en Secretaría General.",
  },
  {
    id: "ST-2026-00484",
    cedula: "4-812-963",
    nombre: "Carlos",
    apellido: "Rodríguez",
    centro: "Chiriquí",
    estado: "En espera",
    titulo: "Ingeniería de Software",
    correo: "carlos.rodriguez@utp.ac.pa",
    telefono: "6214-9081",
    facultad: "Ingeniería de Sistemas Computacionales",
    carrera: "Ingeniería de Software",
    nombreDiploma: "CARLOS RODRÍGUEZ",
    correoSecundario: "carlos.r@email.com",
    direccion: "David, provincia de Chiriquí",
    fecha: "29/09/2026",
    indice: "2.35",
    creditos: "178 / 178 créditos (V año culminado)",
    horasSocial: "90 horas completadas (60 h Servicio Social + 30 h Voluntariado)",
    inglesCel: "Certificado CEL UTP aprobado",
    pazYSalvo: "Paz y Salvo (SIPAF verificado)",
    modalidadGraduacion: "Trabajo de Graduación (Tesis)",
    arancelRecibo: "BNC-2026-05312",
    arancelMonto: "B/. 73.00 (Diploma B/. 63.00 + Historial B/. 10.00)",
    pagoEstado: "Pendiente",
    pagoMonto: 73,
    paz_salvo_ok: true,
    ingles_ok: true,
    social_ok: true,
    plan_ok: true,
    docCedula: "cedula_4-812-963.pdf",
    docComprobante: "recibo_caja_chiriqui.pdf",
    observaciones: "En revisión de documentos y firma de acta de sustentación de Tesis.",
  },
  {
    id: "ST-2026-00485",
    cedula: "6-715-1094",
    nombre: "Ana",
    apellido: "Martínez",
    centro: "Veraguas",
    estado: "Rechazado",
    titulo: "Técnico en Desarrollo de Software",
    correo: "ana.martinez@utp.ac.pa",
    telefono: "6992-5570",
    facultad: "Ingeniería de Sistemas Computacionales",
    carrera: "Lic. en Desarrollo y Gestión de Software",
    nombreDiploma: "ANA MARTÍNEZ",
    correoSecundario: "anam@email.com",
    direccion: "Santiago, provincia de Veraguas",
    fecha: "29/09/2026",
    indice: "1.89",
    creditos: "88 / 105 créditos (Asignaturas pendientes de III año)",
    horasSocial: "40 / 60 horas de Servicio Social (Incompleto)",
    inglesCel: "Pendiente certificación CEL",
    pazYSalvo: "Paz y Salvo en Biblioteca",
    modalidadGraduacion: "Culminación de plan técnico",
    arancelRecibo: "BNC-2026-05401",
    arancelMonto: "B/. 73.00 (Diploma B/. 63.00 + Historial B/. 10.00)",
    pagoEstado: "Rechazado",
    pagoMonto: 73,
    paz_salvo_ok: false,
    ingles_ok: false,
    social_ok: false,
    plan_ok: false,
    docCedula: "cedula_6-715-1094.pdf",
    docComprobante: "recibo_arancel_05401.pdf",
    observaciones: "No cumple requisitos: faltan 17 créditos del bloque técnico y 20 horas de Servicio Social.",
  },
];

function formatStatusLabel(estado: string) {
  if (estado === "Aprobada" || estado === "Confirmado" || estado === "Lista para entrega" || estado === "Entregada") {
    return { text: "Confirmado", css: "confirmado" };
  }
  if (estado === "Rechazada" || estado === "Rechazado") {
    return { text: "Rechazado", css: "rechazado" };
  }
  if (estado === "Requiere correccion" || estado === "Corrección requerida") {
    return { text: "Requiere corrección", css: "en-espera" };
  }
  return { text: "En espera", css: "en-espera" };
}

function formatPaymentLabel(estadoPago?: string) {
  if (estadoPago === "Confirmado") return { text: "Pago confirmado", css: "confirmado" };
  if (estadoPago === "Rechazado") return { text: "Pago rechazado", css: "rechazado" };
  if (estadoPago === "En verificacion") return { text: "En verificación", css: "en-espera" };
  return { text: "Pendiente", css: "en-espera" };
}

type AcademicChecklistKeys = "planEstudios" | "servicioSocial" | "inglesCel" | "cedulaIdentidad";

const academicChecklistLabels: { key: AcademicChecklistKeys; label: string; area: string }[] = [
  {
    key: "planEstudios",
    label: "100% de créditos del plan de estudio y opción de graduación aprobados",
    area: "Secretaría Académica",
  },
  {
    key: "servicioSocial",
    label: "Horas de Servicio Social Universitario y Voluntariado completadas",
    area: "Servicio Social",
  },
  {
    key: "inglesCel",
    label: "Certificación del idioma inglés emitida por el CEL UTP",
    area: "Centro de Lenguas",
  },
  {
    key: "cedulaIdentidad",
    label: "Nombre para el diploma coincide exactamente con la copia de cédula adjunta",
    area: "Secretaría General",
  },
];

function enrichRequestDefaults(req: ServiceRequest): ServiceRequest {
  const match = fallbackServiceRequests.find((f) => f.cedula === req.cedula || f.id === req.id);
  return {
    indice: match?.indice || "2.07",
    creditos: match?.creditos || "Plan de estudios verificado en expediente",
    horasSocial: match?.horasSocial || "85 horas registradas (60 h Servicio Social + 25 h Voluntariado)",
    inglesCel: match?.inglesCel || "Certificado CEL UTP aprobado",
    pazYSalvo: match?.pazYSalvo || "Paz y Salvo en sistema SIPAF",
    modalidadGraduacion: match?.modalidadGraduacion || "Práctica Profesional",
    arancelRecibo: match?.arancelRecibo || "BNC-2026-04821",
    arancelMonto: match?.arancelMonto || "B/. 73.00 (Diploma B/. 63.00 + Historial B/. 10.00)",
    pagoEstado: match?.pagoEstado || "En verificacion",
    pagoMonto: match?.pagoMonto ?? 73,
    docCedula: match?.docCedula || `cedula_${req.cedula}.pdf`,
    docComprobante: match?.docComprobante || `comprobante_pago_${req.id}.pdf`,
    ...match,
    ...req,
  };
}

function FinanzasPortal({
  reviewer,
  onLogout,
}: {
  reviewer: ReviewerUser;
  onLogout: () => void;
}) {
  const [requests, setRequests] = useState<ServiceRequest[]>(fallbackServiceRequests);
  const [searchFilter, setSearchFilter] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("Todos");
  const [openRequest, setOpenRequest] = useState<ServiceRequest | null>(null);
  const [pazSalvoChecked, setPazSalvoChecked] = useState(true);
  const [financeComment, setFinanceComment] = useState("");
  const [toast, setToast] = useState<{ msg: string; type: "success" | "warning" | "error" } | null>(null);
  const [notifRefresh, setNotifRefresh] = useState(0);

  const fetchRequests = () => {
    fetch("/api/db/solicitudes")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.ok && Array.isArray(data.solicitudes) && data.solicitudes.length > 0) {
          setRequests(data.solicitudes.map(enrichRequestDefaults));
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleOpenPayment = (req: ServiceRequest) => {
    const enriched = enrichRequestDefaults(req);
    setPazSalvoChecked(enriched.paz_salvo_ok ?? true);
    setFinanceComment(enriched.pagoObservaciones || "");
    setOpenRequest(enriched);
  };

  const handleValidatePayment = async (estadoPago: "Confirmado" | "Rechazado") => {
    if (!openRequest) return;
    const defaultMsg =
      estadoPago === "Confirmado"
        ? "Pago de arancel (B/. 73.00) y Paz y Salvo SIPAF confirmados por Área Financiera."
        : "Comprobante de pago inválido o saldo pendiente en SIPAF.";
    const comentarioFinal = financeComment.trim() || defaultMsg;

    try {
      await fetch("/api/db/validar-pago", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-role": reviewer.rol,
        },
        body: JSON.stringify({
          id: openRequest.id,
          estadoPago,
          pazYSalvo: estadoPago === "Confirmado" ? pazSalvoChecked : false,
          comentario: comentarioFinal,
        }),
      });
    } catch {
      // ignore
    }

    const updated: ServiceRequest = {
      ...openRequest,
      pagoEstado: estadoPago,
      pagoObservaciones: comentarioFinal,
      paz_salvo_ok: estadoPago === "Confirmado" ? pazSalvoChecked : false,
      pazYSalvo:
        estadoPago === "Confirmado" && pazSalvoChecked
          ? "Paz y Salvo verificado en SIPAF"
          : "Pendiente Paz y Salvo en SIPAF",
      estado: estadoPago === "Rechazado" ? "Requiere correccion" : openRequest.estado,
    };
    setRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    setOpenRequest(null);
    setNotifRefresh((n) => n + 1);
    setToast({
      msg:
        estadoPago === "Confirmado"
          ? `Pago de ${updated.nombre} ${updated.apellido} (${updated.id}) confirmado. Se notificó al estudiante y a Secretaría General.`
          : `Comprobante de ${updated.nombre} ${updated.apellido} (${updated.id}) rechazado. Se notificó al estudiante.`,
      type: estadoPago === "Confirmado" ? "success" : "warning",
    });
  };

  const visible = requests.filter((r) => {
    const text = `${r.id} ${r.cedula} ${r.nombre} ${r.apellido} ${r.arancelRecibo || ""}`.toLowerCase();
    const matchesText = text.includes(searchFilter.trim().toLowerCase());
    const payLabel = formatPaymentLabel(r.pagoEstado).text;
    const matchesPay = paymentFilter === "Todos" || payLabel === paymentFilter;
    return matchesText && matchesPay;
  });

  const confirmedPayments = requests.filter((r) => r.pagoEstado === "Confirmado").length;
  const pendingPayments = requests.filter((r) => r.pagoEstado !== "Confirmado" && r.pagoEstado !== "Rechazado").length;
  const rejectedPayments = requests.filter((r) => r.pagoEstado === "Rechazado").length;

  return (
    <div className="app-shell service-shell">
      <header className="topbar">
        <div className="brand">
          <img alt="" className="brand-mark" src={utpLogo} />
          <span>Finanzas UTP</span>
        </div>
        <div className="top-actions">
          <NotificationBell refreshKey={notifRefresh} usuarioId={reviewer.usuario_id || 6} />
          <Icon name="calendar" />
          <Icon name="clock" />
          <Icon name="help" />
          <button aria-label="Cerrar sesión" className="user-menu" onClick={onLogout} type="button">
            <Icon name="user" /> ÁREA FINANCIERA ▾
          </button>
        </div>
      </header>
      {toast && <ToastBanner message={toast.msg} onClose={() => setToast(null)} type={toast.type} />}

      <aside className="sidebar">
        <div className="sidebar-profile">
          <div className="small-avatar"><Icon name="card" size={32} /></div>
          <div>
            <strong>{reviewer.nombre}</strong>
            <span className="online"><i /> {reviewer.area_cargo}</span>
            <span className="period">Periodo: II-2026</span>
          </div>
        </div>
        <nav aria-label="Menú de Finanzas">
          <button className="nav-item active" type="button">
            <Icon name="card" size={16} /><span>Verificación de pagos</span>
          </button>
          <button className="nav-item" onClick={onLogout} type="button">
            <Icon name="logout" size={16} /><span>Salir</span>
          </button>
        </nav>
      </aside>

      <main>
        <h1>Verificación de Aranceles y Paz y Salvo (SIPAF)</h1>
        <div className="breadcrumb">
          <Icon name="home" size={14} /><span>Inicio</span><i>/</i><span>Área Financiera</span><i>/</i><span>Verificación de pagos</span>
        </div>

        <div className="service-kpi-grid">
          <div className="service-kpi-card">
            <span>Total comprobantes</span>
            <strong>{requests.length}</strong>
            <small>Aranceles de diploma e historial</small>
          </div>
          <div className="service-kpi-card pending">
            <span>Por verificar</span>
            <strong>{pendingPayments}</strong>
            <small>Pendientes de validación bancaria</small>
          </div>
          <div className="service-kpi-card confirmed">
            <span>Pagos confirmados</span>
            <strong>{confirmedPayments}</strong>
            <small>Habilitados para Secretaría General</small>
          </div>
          <div className="service-kpi-card rejected">
            <span>Pagos rechazados</span>
            <strong>{rejectedPayments}</strong>
            <small>Devueltos para corrección</small>
          </div>
        </div>

        <section className="service-content">
          <div className="service-section-heading">
            <div>
              <h2>Control de Pagos y Paz y Salvo Financiero</h2>
              <p>Valide los comprobantes del Banco Nacional / Caja UTP y confirme el estado Paz y Salvo en SIPAF para habilitar el trámite en Secretaría General.</p>
            </div>
            <div className="service-heading-actions">
              <span>{visible.length} registros</span>
            </div>
          </div>

          <div className="service-filters">
            <div className="filter-field">
              <label htmlFor="fin-search">Estudiante, cédula o N.º de recibo</label>
              <div className="filter-input">
                <Icon name="search" />
                <input
                  id="fin-search"
                  onChange={(e) => setSearchFilter(e.target.value)}
                  placeholder="Buscar por nombre, cédula o recibo Banconal"
                  type="search"
                  value={searchFilter}
                />
              </div>
            </div>
            <div className="filter-field">
              <label htmlFor="fin-status">Estado del pago</label>
              <select id="fin-status" onChange={(e) => setPaymentFilter(e.target.value)} value={paymentFilter}>
                <option>Todos</option>
                <option>En verificación</option>
                <option>Pendiente</option>
                <option>Pago confirmado</option>
                <option>Pago rechazado</option>
              </select>
            </div>
          </div>

          <div className="requests-table-wrap">
            <table className="requests-table">
              <thead>
                <tr>
                  <th>N.º Solicitud</th>
                  <th>Cédula</th>
                  <th>Estudiante</th>
                  <th>Recibo / Referencia</th>
                  <th>Monto</th>
                  <th>Paz y Salvo (SIPAF)</th>
                  <th>Estado de Pago</th>
                  <th>Fecha</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((req) => {
                  const enriched = enrichRequestDefaults(req);
                  const paySt = formatPaymentLabel(enriched.pagoEstado);
                  const esExonerado = enriched.arancelRecibo === "EXONERADO-HONOR" || enriched.capituloHonor;
                  return (
                    <tr
                      className="clickable-row"
                      key={enriched.id}
                      onClick={() => handleOpenPayment(enriched)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleOpenPayment(enriched);
                        }
                      }}
                      tabIndex={0}
                      title="Haga clic en cualquier parte de la fila para verificar el pago"
                    >
                      <td><strong>{enriched.id}</strong></td>
                      <td>{enriched.cedula}</td>
                      <td>{enriched.nombre} {enriched.apellido}</td>
                      <td><span className="receipt-code">{enriched.arancelRecibo}</span></td>
                      <td>{esExonerado ? "Exonerado (Honor)" : `B/. ${Number(enriched.pagoMonto ?? 73).toFixed(2)}`}</td>
                      <td>
                        <span className={`req-status-pill ${enriched.paz_salvo_ok !== false ? "completo" : "pendiente"}`}>
                          {enriched.paz_salvo_ok !== false ? "Al día" : "Con saldo"}
                        </span>
                      </td>
                      <td><span className={`table-status ${paySt.css}`}>{paySt.text}</span></td>
                      <td>{enriched.fecha}</td>
                      <td>
                        <button
                          className="review-action-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenPayment(enriched);
                          }}
                          type="button"
                        >
                          Verificar pago
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {visible.length === 0 && (
                  <tr><td className="empty-results" colSpan={9}>No se encontraron comprobantes con estos filtros.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
      <footer><Icon name="card" /> Área Financiera • Validación de aranceles SIPAF</footer>

      {openRequest && (
        <div className="modal-backdrop" role="presentation">
          <section aria-labelledby="fin-modal-title" aria-modal="true" className="request-detail-modal" role="dialog">
            <div className="detail-modal-heading">
              <div>
                <span>Verificación Financiera • {openRequest.id}</span>
                <h2 id="fin-modal-title">{openRequest.nombre} {openRequest.apellido} ({openRequest.cedula})</h2>
              </div>
              <div className="detail-heading-right">
                <span className={`table-status ${formatPaymentLabel(openRequest.pagoEstado).css}`}>
                  {formatPaymentLabel(openRequest.pagoEstado).text}
                </span>
                <button aria-label="Cerrar" onClick={() => setOpenRequest(null)} type="button">×</button>
              </div>
            </div>

            <div className="detail-modal-body">
              <div className="detail-section-title">1. Detalle del arancel de Secretaría General</div>
              <form className="detail-form">
                <label>N.º de recibo / referencia<input readOnly value={openRequest.arancelRecibo} /></label>
                <label>Desglose del monto<input readOnly value={openRequest.arancelMonto} /></label>
                <label>Centro regional<input readOnly value={openRequest.centro} /></label>
                <label>Título solicitado<input readOnly value={openRequest.titulo} /></label>
              </form>

              <div className="detail-section-title">2. Comprobante adjunto y verificación SIPAF</div>
              <div className="documents-review-grid">
                <div className="doc-review-card">
                  <div className="doc-review-icon"><Icon name="card" size={20} /></div>
                  <div className="doc-review-info">
                    <strong>Comprobante Banconal / Caja UTP</strong>
                    <span>Archivo: {openRequest.docComprobante}</span>
                  </div>
                  <span className={`req-status-pill ${openRequest.pagoEstado === "Confirmado" ? "completo" : openRequest.pagoEstado === "Rechazado" ? "pendiente" : "en-revision"}`}>
                    {formatPaymentLabel(openRequest.pagoEstado).text}
                  </span>
                </div>
                <div className="doc-review-card">
                  <label className="inline-checkbox" style={{ width: "100%" }}>
                    <input
                      checked={pazSalvoChecked}
                      onChange={(e) => setPazSalvoChecked(e.target.checked)}
                      type="checkbox"
                    />
                    <span><b>Paz y Salvo verificado en SIPAF</b> (Sin deudas en Caja, Biblioteca ni Laboratorios)</span>
                  </label>
                </div>
              </div>

              <div className="detail-section-title">3. Observaciones de Finanzas</div>
              <div className="reviewer-notes-box">
                <textarea
                  onChange={(e) => setFinanceComment(e.target.value)}
                  placeholder="Indique número de verificación bancaria o motivo de rechazo del comprobante..."
                  rows={3}
                  value={financeComment}
                />
              </div>
            </div>

            <div className="detail-modal-actions">
              <button className="secondary-button" onClick={() => setOpenRequest(null)} type="button">Cerrar</button>
              <button className="reject-button" onClick={() => handleValidatePayment("Rechazado")} type="button">
                Rechazar comprobante
              </button>
              <button
                className="validate-button"
                disabled={!pazSalvoChecked}
                onClick={() => handleValidatePayment("Confirmado")}
                title={!pazSalvoChecked ? "Confirme el Paz y Salvo en SIPAF para aprobar el pago" : ""}
                type="button"
              >
                <Icon name="check" /> Confirmar pago y Paz y Salvo
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function SecretariaGeneralPortal({
  reviewer,
  onLogout,
}: {
  reviewer: ReviewerUser;
  onLogout: () => void;
}) {
  const [requests, setRequests] = useState<ServiceRequest[]>(fallbackServiceRequests);
  const [studentFilter, setStudentFilter] = useState("");
  const [centerFilter, setCenterFilter] = useState("Todos");
  const [statusFilter, setStatusFilter] = useState("Todos");
  const [openRequest, setOpenRequest] = useState<ServiceRequest | null>(null);
  const [checklist, setChecklist] = useState<Record<AcademicChecklistKeys, boolean>>({
    planEstudios: true,
    servicioSocial: true,
    inglesCel: true,
    cedulaIdentidad: true,
  });
  const [reviewComment, setReviewComment] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("2026-12-15");
  const [deliveryPlace, setDeliveryPlace] = useState("");
  const [toast, setToast] = useState<{ msg: string; type: "success" | "warning" | "error" } | null>(null);
  const [notifRefresh, setNotifRefresh] = useState(0);

  const fetchRequests = () => {
    fetch("/api/db/solicitudes")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.ok && Array.isArray(data.solicitudes) && data.solicitudes.length > 0) {
          setRequests(data.solicitudes.map(enrichRequestDefaults));
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const handleOpenRequest = (request: ServiceRequest) => {
    const enriched = enrichRequestDefaults(request);
    const isRejected = formatStatusLabel(enriched.estado).css === "rechazado";
    setChecklist({
      planEstudios: enriched.plan_ok ?? !isRejected,
      servicioSocial: enriched.social_ok ?? !isRejected,
      inglesCel: enriched.ingles_ok ?? !isRejected,
      cedulaIdentidad: true,
    });
    setReviewComment(enriched.observaciones || "");
    setDeliveryDate("2026-12-15");
    setDeliveryPlace(
      enriched.lugarEntrega || `Ventanilla de Secretaría Académica — Centro Regional de ${enriched.centro}`
    );
    setOpenRequest(enriched);
  };

  const visibleRequests = requests.filter((request) => {
    const student = `${request.cedula} ${request.nombre} ${request.apellido} ${request.id}`.toLowerCase();
    const matchesStudent = student.includes(studentFilter.trim().toLowerCase());
    const matchesCenter = centerFilter === "Todos" || request.centro.toUpperCase() === centerFilter.toUpperCase();
    const statusText = formatStatusLabel(request.estado).text;
    const matchesStatus = statusFilter === "Todos" || statusText === statusFilter;
    return matchesStudent && matchesCenter && matchesStatus;
  });

  const totalCount = requests.length;
  const confirmedCount = requests.filter((r) => formatStatusLabel(r.estado).css === "confirmado").length;
  const pendingCount = requests.filter((r) => formatStatusLabel(r.estado).css === "en-espera").length;
  const rejectedCount = requests.filter((r) => formatStatusLabel(r.estado).css === "rechazado").length;

  const formatDateForDisplay = (isoDate: string) => {
    if (!isoDate || !isoDate.includes("-")) return isoDate || "15/12/2026";
    const [y, m, d] = isoDate.split("-");
    return `${d}/${m}/${y}`;
  };

  const updateRequestStatus = async (
    nuevoEstadoDb: "Aprobada" | "Rechazada" | "Requiere correccion",
    estadoUi: string,
    defaultMsg: string
  ) => {
    if (!openRequest) return;
    if (nuevoEstadoDb === "Aprobada" && !deliveryDate.trim()) {
      setToast({
        msg: "Debe asignar una fecha de entrega del diploma antes de aprobar la solicitud.",
        type: "warning",
      });
      return;
    }

    const comentarioFinal = reviewComment.trim() || defaultMsg;
    const fechaEntregaFmt = nuevoEstadoDb === "Aprobada" ? formatDateForDisplay(deliveryDate) : "";
    const lugarEntregaFinal =
      nuevoEstadoDb === "Aprobada"
        ? deliveryPlace.trim() || `Ventanilla de Secretaría Académica — Centro Regional de ${openRequest.centro}`
        : "";

    try {
      await fetch("/api/db/validar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-role": reviewer.rol,
        },
        body: JSON.stringify({
          id: openRequest.id,
          estado: nuevoEstadoDb,
          comentario: comentarioFinal,
          fechaEntrega: fechaEntregaFmt,
          lugarEntrega: lugarEntregaFinal,
          aprobadoPor: reviewer.nombre,
        }),
      });
    } catch {
      // ignore
    }
    const updated: ServiceRequest = {
      ...openRequest,
      estado: estadoUi,
      observaciones: comentarioFinal,
      fechaEntrega: nuevoEstadoDb === "Aprobada" ? fechaEntregaFmt : openRequest.fechaEntrega,
      lugarEntrega: nuevoEstadoDb === "Aprobada" ? lugarEntregaFinal : openRequest.lugarEntrega,
      aprobadoPor: nuevoEstadoDb === "Aprobada" ? reviewer.nombre : openRequest.aprobadoPor,
    };
    setRequests((current) => current.map((request) => (request.id === updated.id ? updated : request)));
    setOpenRequest(null);
    setNotifRefresh((n) => n + 1);
    setToast({
      msg:
        nuevoEstadoDb === "Aprobada"
          ? `Solicitud ${updated.id} aceptada por ${reviewer.nombre}. Fecha de entrega: ${fechaEntregaFmt}. Mensaje enviado al estudiante.`
          : nuevoEstadoDb === "Requiere correccion"
            ? `Solicitud ${updated.id} devuelta para corrección. Mensaje enviado al estudiante.`
            : `Solicitud ${updated.id} rechazada. Mensaje enviado al estudiante.`,
      type: nuevoEstadoDb === "Aprobada" ? "success" : nuevoEstadoDb === "Requiere correccion" ? "warning" : "error",
    });
  };

  const allAcademicChecked = Object.values(checklist).every(Boolean);
  const financeApproved = openRequest?.pagoEstado === "Confirmado" || Boolean(openRequest?.capituloHonor);

  const exportToExcel = () => {
    const columns = ["N.º Solicitud", "Cédula", "Nombre", "Apellido", "Centro regional", "Título solicitado", "Pago Finanzas", "Estado", "Fecha"];
    const rows = visibleRequests.map((request) => [
      request.id,
      request.cedula,
      request.nombre,
      request.apellido,
      request.centro,
      request.titulo,
      formatPaymentLabel(request.pagoEstado).text,
      formatStatusLabel(request.estado).text,
      request.fecha,
    ]);
    const escapeCell = (value: string) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const csv = [columns, ...rows].map((row) => row.map(escapeCell).join(";")).join("\n");
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "revision-final-expedientes.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="app-shell service-shell">
      <header className="topbar">
        <div className="brand">
          <img alt="" className="brand-mark" src={utpLogo} />
          <span>Servicios UTP</span>
        </div>
        <div className="top-actions">
          <NotificationBell refreshKey={notifRefresh} usuarioId={reviewer.usuario_id || 5} />
          <Icon name="calendar" />
          <Icon name="clock" />
          <Icon name="help" />
          <button aria-label="Cerrar sesión" className="user-menu" onClick={onLogout} type="button">
            <Icon name="user" /> SECRETARÍA GENERAL ▾
          </button>
        </div>
      </header>
      {toast && <ToastBanner message={toast.msg} onClose={() => setToast(null)} type={toast.type} />}

      <aside className="sidebar">
        <div className="sidebar-profile">
          <div className="small-avatar"><Icon name="user" size={40} /></div>
          <div>
            <strong>{reviewer.nombre}</strong>
            <span className="online"><i /> {reviewer.area_cargo}</span>
            <span className="period">Periodo: II-2026</span>
          </div>
        </div>
        <nav aria-label="Menú de Secretaría General">
          <button className="nav-item active" type="button">
            <Icon name="document" size={16} /><span>Revisión de expedientes</span>
          </button>
          <button className="nav-item" onClick={onLogout} type="button">
            <Icon name="logout" size={16} /><span>Salir</span>
          </button>
        </nav>
      </aside>

      <main>
        <h1>Revisión Final de Créditos y Emisión de Diplomas</h1>
        <div className="breadcrumb">
          <Icon name="home" size={14} /><span>Inicio</span><i>/</i><span>Secretaría General</span><i>/</i><span>Revisión de expedientes</span>
        </div>

        <div className="service-kpi-grid">
          <div className="service-kpi-card">
            <span>Total de solicitudes</span>
            <strong>{totalCount}</strong>
            <small>Registradas en el período II-2026</small>
          </div>
          <div className="service-kpi-card pending">
            <span>Pendientes de revisión</span>
            <strong>{pendingCount}</strong>
            <small>En verificación académica</small>
          </div>
          <div className="service-kpi-card confirmed">
            <span>Órdenes de Retiro emitidas</span>
            <strong>{confirmedCount}</strong>
            <small>Expedientes aprobados</small>
          </div>
          <div className="service-kpi-card rejected">
            <span>Rechazadas / Observadas</span>
            <strong>{rejectedCount}</strong>
            <small>Con requisitos pendientes</small>
          </div>
        </div>

        <section className="service-content">
          <div className="service-section-heading">
            <div>
              <h2>Bandeja de Revisión Final Académica</h2>
              <p>Verifique el plan de estudios, Servicio Social, Inglés (CEL) y emita la Orden de Retiro una vez que Finanzas confirme el pago.</p>
            </div>
            <div className="service-heading-actions">
              <span>{visibleRequests.length} solicitudes</span>
              <button className="excel-button" disabled={visibleRequests.length === 0} onClick={exportToExcel} type="button">
                <Icon name="download" /> Exportar a Excel
              </button>
            </div>
          </div>

          <div className="service-filters service-filters-3">
            <div className="filter-field">
              <label htmlFor="student-filter">Estudiante o N.º de solicitud</label>
              <div className="filter-input">
                <Icon name="search" />
                <input
                  id="student-filter"
                  onChange={(event) => setStudentFilter(event.target.value)}
                  placeholder="Buscar por nombre, apellido, cédula o código"
                  type="search"
                  value={studentFilter}
                />
              </div>
            </div>
            <div className="filter-field">
              <label htmlFor="center-filter">Centro regional</label>
              <select id="center-filter" onChange={(event) => setCenterFilter(event.target.value)} value={centerFilter}>
                <option>Todos</option>
                <option>Panamá</option>
                <option>Colón</option>
                <option>Chiriquí</option>
                <option>Veraguas</option>
              </select>
            </div>
            <div className="filter-field">
              <label htmlFor="status-filter">Estado de revisión</label>
              <select id="status-filter" onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
                <option>Todos</option>
                <option>Confirmado</option>
                <option>En espera</option>
                <option>Requiere corrección</option>
                <option>Rechazado</option>
              </select>
            </div>
          </div>

          <div className="requests-table-wrap">
            <table className="requests-table">
              <thead>
                <tr>
                  <th>N.º Solicitud</th>
                  <th>Cédula</th>
                  <th>Estudiante</th>
                  <th>Centro regional</th>
                  <th>Título solicitado</th>
                  <th>Pago (Finanzas)</th>
                  <th>Estado</th>
                  <th>Fecha</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                {visibleRequests.map((request) => {
                  const enriched = enrichRequestDefaults(request);
                  const st = formatStatusLabel(enriched.estado);
                  const paySt = formatPaymentLabel(enriched.pagoEstado);
                  return (
                    <tr
                      className="clickable-row"
                      key={enriched.id}
                      onClick={() => handleOpenRequest(enriched)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleOpenRequest(enriched);
                        }
                      }}
                      tabIndex={0}
                      title="Haga clic en cualquier parte de la fila para revisar el expediente"
                    >
                      <td><strong>{enriched.id}</strong></td>
                      <td>
                        <button
                          className="request-link"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenRequest(enriched);
                          }}
                          type="button"
                        >
                          {enriched.cedula}
                        </button>
                      </td>
                      <td>{enriched.nombre} {enriched.apellido}</td>
                      <td>{enriched.centro}</td>
                      <td>{enriched.titulo}</td>
                      <td><span className={`table-status ${paySt.css}`}>{paySt.text}</span></td>
                      <td><span className={`table-status ${st.css}`}>{st.text}</span></td>
                      <td>{enriched.fecha}</td>
                      <td>
                        <button
                          className="review-action-btn"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenRequest(enriched);
                          }}
                          type="button"
                        >
                          Revisar expediente
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {visibleRequests.length === 0 && (
                  <tr><td className="empty-results" colSpan={9}>No se encontraron solicitudes con estos filtros.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
      <footer><Icon name="document" /> Secretaría General • Revisión Final de Créditos</footer>

      {openRequest && (
        <div className="modal-backdrop" role="presentation">
          <section aria-labelledby="request-detail-title" aria-modal="true" className="request-detail-modal" role="dialog">
            <div className="detail-modal-heading">
              <div>
                <span>Expediente de Revisión Final • {openRequest.id}</span>
                <h2 id="request-detail-title">{openRequest.nombre} {openRequest.apellido} ({openRequest.cedula})</h2>
              </div>
              <div className="detail-heading-right">
                <span className={`table-status ${formatStatusLabel(openRequest.estado).css}`}>
                  {formatStatusLabel(openRequest.estado).text}
                </span>
                <button aria-label="Cerrar detalle" onClick={() => setOpenRequest(null)} type="button">×</button>
              </div>
            </div>

            <div className="detail-modal-body">
              <div className="detail-section-title">1. Datos académicos y de confección del diploma</div>
              <form className="detail-form">
                <label>Nombre impreso en el diploma (Según cédula)<input readOnly value={openRequest.nombreDiploma} /></label>
                <label>Título solicitado<input readOnly value={openRequest.titulo} /></label>
                <label>Facultad<input readOnly value={openRequest.facultad} /></label>
                <label>Carrera<input readOnly value={openRequest.carrera} /></label>
                <label>Índice académico / Avance de créditos<input readOnly value={`Índice: ${openRequest.indice} — ${openRequest.creditos}`} /></label>
                <label>Opción de trabajo de graduación<input readOnly value={openRequest.modalidadGraduacion} /></label>
                <label>Servicio Social Universitario<input readOnly value={openRequest.horasSocial} /></label>
                <label>Certificación de Inglés (CEL)<input readOnly value={openRequest.inglesCel} /></label>
              </form>

              <div className="detail-section-title">2. Validación financiera (Área Financiera — Solo lectura)</div>
              <div className={`finance-gate-box ${financeApproved ? "ok" : "pending"}`}>
                <Icon name={financeApproved ? "check" : "alert"} size={17} />
                <div>
                  <strong>
                    {financeApproved
                      ? "Pago y Paz y Salvo confirmados por Área Financiera"
                      : "Pendiente de validación de pago por el Área Financiera"}
                  </strong>
                  <span>
                    Recibo {openRequest.arancelRecibo} • Estado de pago: <b>{formatPaymentLabel(openRequest.pagoEstado).text}</b>.{" "}
                    {!financeApproved && "No se puede emitir la Orden de Retiro hasta que Finanzas confirme el pago (RN-09)."}
                  </span>
                </div>
              </div>

              <div className="detail-section-title">3. Lista de comprobación académica (Secretaría General)</div>
              <div className="verification-checklist">
                {academicChecklistLabels.map((item) => (
                  <label className="checklist-row" key={item.key}>
                    <input
                      checked={checklist[item.key]}
                      onChange={(e) =>
                        setChecklist((prev) => ({
                          ...prev,
                          [item.key]: e.target.checked,
                        }))
                      }
                      type="checkbox"
                    />
                    <span className="checklist-text">{item.label}</span>
                    <span className="checklist-area">{item.area}</span>
                  </label>
                ))}
              </div>

              <div className="detail-section-title">4. Programación de entrega y dictamen de Secretaría General</div>
              <div className="delivery-schedule-grid">
                <label htmlFor="delivery-date-input">
                  Fecha de entrega del diploma
                  <input
                    id="delivery-date-input"
                    onChange={(e) => setDeliveryDate(e.target.value)}
                    type="date"
                    value={deliveryDate}
                  />
                </label>
                <label htmlFor="delivery-place-input">
                  Lugar / Ventanilla de retiro
                  <input
                    id="delivery-place-input"
                    onChange={(e) => setDeliveryPlace(e.target.value)}
                    placeholder="Ej. Ventanilla de Secretaría Académica — Sede Colón"
                    type="text"
                    value={deliveryPlace}
                  />
                </label>
              </div>
              <div className="reviewer-notes-box">
                <textarea
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Registre observaciones académicas o el dictamen final para el estudiante..."
                  rows={3}
                  value={reviewComment}
                />
              </div>
            </div>

            <div className="detail-modal-actions">
              <button className="secondary-button" onClick={() => setOpenRequest(null)} type="button">Cerrar</button>
              <button
                className="reject-button"
                onClick={() =>
                  updateRequestStatus(
                    "Rechazada",
                    "Rechazado",
                    "Solicitud rechazada por incumplimiento de requisitos académicos."
                  )
                }
                type="button"
              >
                Rechazar solicitud
              </button>
              <button
                className="correction-button"
                onClick={() =>
                  updateRequestStatus(
                    "Requiere correccion",
                    "Requiere corrección",
                    "Se solicita subsanar documentación académica pendiente."
                  )
                }
                type="button"
              >
                Solicitar corrección
              </button>
              <button
                className="validate-button"
                disabled={!allAcademicChecked || !financeApproved}
                onClick={() =>
                  updateRequestStatus(
                    "Aprobada",
                    "Confirmado",
                    "Revisión Final aprobada. Se emite Orden de Retiro de Diploma."
                  )
                }
                title={
                  !financeApproved
                    ? "Finanzas debe confirmar el pago primero"
                    : !allAcademicChecked
                      ? "Marque todos los requisitos académicos para aprobar"
                      : ""
                }
                type="button"
              >
                <Icon name="check" /> Aprobar y emitir Orden de Retiro
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function AdministradorDiticPortal({
  reviewer,
  onLogout,
  onProfilesChanged,
}: {
  reviewer: ReviewerUser;
  onLogout: () => void;
  onProfilesChanged: () => void;
}) {
  const [tab, setTab] = useState<"usuarios" | "auditoria">("usuarios");
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [showNewModal, setShowNewModal] = useState(false);
  const [newCedula, setNewCedula] = useState("");
  const [newNombre, setNewNombre] = useState("");
  const [newCorreo, setNewCorreo] = useState("");
  const [newRol, setNewRol] = useState<AdminUserRow["rol"]>("Revisor");
  const [formMsg, setFormMsg] = useState("");

  const loadAdminData = async () => {
    try {
      const [uRes, aRes] = await Promise.all([
        fetch("/api/db/usuarios", { headers: { "x-user-role": reviewer.rol } }),
        fetch("/api/db/auditoria", { headers: { "x-user-role": reviewer.rol } }),
      ]);
      if (uRes.ok) {
        const uData = await uRes.json();
        if (uData.ok && Array.isArray(uData.usuarios)) setUsers(uData.usuarios);
      }
      if (aRes.ok) {
        const aData = await aRes.json();
        if (aData.ok && Array.isArray(aData.logs)) setLogs(aData.logs);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleRoleChange = async (usuarioId: number, rol: AdminUserRow["rol"]) => {
    try {
      await fetch("/api/db/usuarios/actualizar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-role": reviewer.rol,
        },
        body: JSON.stringify({ usuario_id: usuarioId, rol }),
      });
      await loadAdminData();
      onProfilesChanged();
    } catch {
      // ignore
    }
  };

  const handleToggleActive = async (usuarioId: number, currentActive: boolean) => {
    try {
      await fetch("/api/db/usuarios/actualizar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-role": reviewer.rol,
        },
        body: JSON.stringify({ usuario_id: usuarioId, activo: !currentActive }),
      });
      await loadAdminData();
      onProfilesChanged();
    } catch {
      // ignore
    }
  };

  const handleCreateUser = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormMsg("");
    try {
      const res = await fetch("/api/db/usuarios", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-role": reviewer.rol,
        },
        body: JSON.stringify({
          cedula: newCedula,
          nombre: newNombre,
          correo: newCorreo,
          rol: newRol,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setFormMsg(data.error || "No se pudo crear el usuario (verifique que cédula y correo no estén repetidos).");
        return;
      }
      setNewCedula("");
      setNewNombre("");
      setNewCorreo("");
      setShowNewModal(false);
      await loadAdminData();
      onProfilesChanged();
    } catch {
      setFormMsg("Error al guardar usuario.");
    }
  };

  const activeUsersCount = users.filter((u) => u.activo).length;
  const staffCount = users.filter((u) => u.rol !== "Estudiante").length;
  const studentCount = users.filter((u) => u.rol === "Estudiante").length;

  return (
    <div className="app-shell service-shell">
      <header className="topbar">
        <div className="brand">
          <img alt="" className="brand-mark" src={utpLogo} />
          <span>Administración UTP</span>
        </div>
        <div className="top-actions">
          <Icon name="calendar" />
          <Icon name="clock" />
          <Icon name="help" />
          <button aria-label="Cerrar sesión" className="user-menu" onClick={onLogout} type="button">
            <Icon name="user" /> ADMIN DITIC ▾
          </button>
        </div>
      </header>

      <aside className="sidebar">
        <div className="sidebar-profile">
          <div className="small-avatar"><Icon name="key" size={30} /></div>
          <div>
            <strong>{reviewer.nombre}</strong>
            <span className="online"><i /> {reviewer.area_cargo}</span>
            <span className="period">Periodo: II-2026</span>
          </div>
        </div>
        <nav aria-label="Menú de Administrador DITIC">
          <button
            className={`nav-item ${tab === "usuarios" ? "active" : ""}`}
            onClick={() => setTab("usuarios")}
            type="button"
          >
            <Icon name="user" size={16} /><span>Gestión de usuarios</span>
          </button>
          <button
            className={`nav-item ${tab === "auditoria" ? "active" : ""}`}
            onClick={() => {
              setTab("auditoria");
              loadAdminData();
            }}
            type="button"
          >
            <Icon name="list" size={16} /><span>Bitácora de auditoría</span>
          </button>
          <button className="nav-item" onClick={onLogout} type="button">
            <Icon name="logout" size={16} /><span>Salir</span>
          </button>
        </nav>
      </aside>

      <main>
        <h1>{tab === "usuarios" ? "Gestión de Usuarios y Roles" : "Bitácora de Auditoría del Sistema"}</h1>
        <div className="breadcrumb">
          <Icon name="home" size={14} /><span>Inicio</span><i>/</i><span>Administración DITIC</span><i>/</i>
          <span>{tab === "usuarios" ? "Gestión de usuarios" : "Bitácora de auditoría"}</span>
        </div>

        {tab === "usuarios" ? (
          <>
            <div className="service-kpi-grid">
              <div className="service-kpi-card">
                <span>Total usuarios</span>
                <strong>{users.length}</strong>
                <small>Cuentas registradas</small>
              </div>
              <div className="service-kpi-card confirmed">
                <span>Cuentas activas</span>
                <strong>{activeUsersCount}</strong>
                <small>Con acceso habilitado</small>
              </div>
              <div className="service-kpi-card pending">
                <span>Personal administrativo</span>
                <strong>{staffCount}</strong>
                <small>Secretaría, Finanzas y Admin</small>
              </div>
              <div className="service-kpi-card">
                <span>Estudiantes</span>
                <strong>{studentCount}</strong>
                <small>Cuentas de portal estudiantil</small>
              </div>
            </div>

            <section className="service-content">
              <div className="service-section-heading">
                <div>
                  <h2>Control de Accesos y Perfiles (CU-10)</h2>
                  <p>Cree cuentas de personal, asigne roles y active o desactive accesos sin intervenir en la aprobación de diplomas.</p>
                </div>
                <div className="service-heading-actions">
                  <button className="primary-button" onClick={() => setShowNewModal(true)} type="button">
                    + Nuevo usuario
                  </button>
                </div>
              </div>

              <div className="requests-table-wrap">
                <table className="requests-table">
                  <thead>
                    <tr>
                      <th>Cédula</th>
                      <th>Nombre</th>
                      <th>Correo institucional</th>
                      <th>Rol asignado</th>
                      <th>Estado</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u.usuario_id}>
                        <td><strong>{u.cedula}</strong></td>
                        <td>{u.nombre}</td>
                        <td>{u.correo}</td>
                        <td>
                          <select
                            aria-label={`Rol de ${u.nombre}`}
                            className="role-inline-select"
                            onChange={(e) => handleRoleChange(u.usuario_id, e.target.value as AdminUserRow["rol"])}
                            value={u.rol}
                          >
                            <option value="Estudiante">Estudiante</option>
                            <option value="Revisor">Revisor (Secretaría General)</option>
                            <option value="Finanzas">Finanzas (Área Financiera)</option>
                            <option value="Administrador">Administrador (DITIC)</option>
                          </select>
                        </td>
                        <td>
                          <span className={`table-status ${u.activo ? "confirmado" : "rechazado"}`}>
                            {u.activo ? "Activo" : "Inactivo"}
                          </span>
                        </td>
                        <td>
                          <button
                            className="review-action-btn"
                            disabled={u.usuario_id === reviewer.usuario_id}
                            onClick={() => handleToggleActive(u.usuario_id, u.activo)}
                            type="button"
                          >
                            {u.activo ? "Desactivar" : "Activar"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        ) : (
          <section className="service-content">
            <div className="service-section-heading">
              <div>
                <h2>Historial de Movimientos y Trazabilidad (RF-12 / RNF-06)</h2>
                <p>Registro inmutable de todas las acciones realizadas por estudiantes, Finanzas y Secretaría General.</p>
              </div>
              <div className="service-heading-actions">
                <span>{logs.length} eventos</span>
              </div>
            </div>

            <div className="requests-table-wrap">
              <table className="requests-table">
                <thead>
                  <tr>
                    <th>Fecha y hora</th>
                    <th>N.º Solicitud</th>
                    <th>Usuario responsable</th>
                    <th>Rol</th>
                    <th>Estado anterior</th>
                    <th>Estado nuevo</th>
                    <th>Detalle</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((log) => (
                    <tr key={log.historial_id}>
                      <td>{log.fecha}</td>
                      <td><strong>{log.numero_solicitud}</strong></td>
                      <td>{log.usuario}</td>
                      <td><span className="receipt-code">{log.rol}</span></td>
                      <td>{log.estado_anterior}</td>
                      <td><span className={`table-status ${formatStatusLabel(log.estado_nuevo).css}`}>{log.estado_nuevo}</span></td>
                      <td>{log.comentario}</td>
                    </tr>
                  ))}
                  {logs.length === 0 && (
                    <tr><td className="empty-results" colSpan={7}>Aún no hay movimientos registrados en la bitácora.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
      <footer><Icon name="key" /> Administración DITIC • Control de roles y auditoría</footer>

      {showNewModal && (
        <div className="modal-backdrop" role="presentation">
          <section aria-labelledby="new-user-title" aria-modal="true" className="request-detail-modal" role="dialog" style={{ maxWidth: 540 }}>
            <div className="detail-modal-heading">
              <div>
                <span>Gestión de accesos</span>
                <h2 id="new-user-title">Registrar nuevo usuario</h2>
              </div>
              <button aria-label="Cerrar" onClick={() => setShowNewModal(false)} type="button">×</button>
            </div>
            <form onSubmit={handleCreateUser}>
              <div className="detail-form" style={{ gridTemplateColumns: "1fr" }}>
                <label>
                  Cédula *
                  <input onChange={(e) => setNewCedula(e.target.value)} placeholder="Ej. 8-750-1122" required value={newCedula} />
                </label>
                <label>
                  Nombre completo *
                  <input onChange={(e) => setNewNombre(e.target.value)} placeholder="Ej. Analista Secretaría" required value={newNombre} />
                </label>
                <label>
                  Correo institucional *
                  <input onChange={(e) => setNewCorreo(e.target.value)} placeholder="nombre@utp.ac.pa" required type="email" value={newCorreo} />
                </label>
                <label>
                  Rol del usuario *
                  <select className="role-inline-select" onChange={(e) => setNewRol(e.target.value as AdminUserRow["rol"])} style={{ height: 37, marginTop: 6, width: "100%" }} value={newRol}>
                    <option value="Revisor">Revisor (Secretaría General)</option>
                    <option value="Finanzas">Finanzas (Área Financiera)</option>
                    <option value="Administrador">Administrador (DITIC)</option>
                    <option value="Estudiante">Estudiante</option>
                  </select>
                </label>
              </div>
              {formMsg && <div className="form-validation-error" style={{ margin: "0 25px 14px" }}>{formMsg}</div>}
              <div className="detail-modal-actions">
                <button className="secondary-button" onClick={() => setShowNewModal(false)} type="button">Cancelar</button>
                <button className="primary-button" type="submit">Guardar usuario</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

function StudentServicesPortal({
  reviewer,
  onExit,
  onProfilesChanged,
}: {
  reviewer: ReviewerUser;
  onExit: () => void;
  onProfilesChanged: () => void;
}) {
  if (reviewer.rol === "Finanzas") {
    return <FinanzasPortal onLogout={onExit} reviewer={reviewer} />;
  }
  if (reviewer.rol === "Administrador") {
    return (
      <AdministradorDiticPortal
        onLogout={onExit}
        onProfilesChanged={onProfilesChanged}
        reviewer={reviewer}
      />
    );
  }
  return <SecretariaGeneralPortal onLogout={onExit} reviewer={reviewer} />;
}

function ProfileSelection({
  sessionRole,
  onStudentAccess,
  onServicesAccess,
  onLogout,
}: {
  sessionRole: "Estudiante" | "Revisor" | "Finanzas" | "Administrador";
  onStudentAccess: () => void;
  onServicesAccess: () => void;
  onLogout: () => void;
}) {
  const isStudent = sessionRole === "Estudiante";
  const staffLabel =
    sessionRole === "Finanzas"
      ? "ÁREA FINANCIERA"
      : sessionRole === "Administrador"
        ? "ADMINISTRACIÓN DEL SISTEMA"
        : "SERVICIOS ESTUDIANTILES";

  return (
    <div className="profile-page">
      <header className="portal-topbar">
        <div className="portal-brand">
          <img alt="" className="brand-mark" src={utpLogo} />
          <span>Matrícula UTP</span>
        </div>
        <button className="portal-logout" onClick={onLogout} type="button">Cerrar sesión</button>
      </header>
      <section className="profile-panel">
        <h1>Perfiles de Usuario</h1>
        <div className="profile-divider" />
        <div className="profile-options">
          <button disabled={!isStudent} onClick={onStudentAccess} type="button">
            <span className="profile-radio" />
            <span>ESTUDIANTES</span>
          </button>
          <button disabled type="button">
            <span className="profile-radio" />
            <span>ESTUDIANTE PREINGRESO</span>
          </button>
          <button disabled={isStudent} onClick={onServicesAccess} type="button">
            <span className="profile-radio" />
            <span>{staffLabel}</span>
          </button>
        </div>
      </section>
      <footer className="profile-footer">© 2026 - Universidad Tecnológica de Panamá - DITIC</footer>
    </div>
  );
}

function LoginScreen({
  studentsList,
  reviewersList,
  onAuthenticated,
  onGenerateRandomStudent,
}: {
  studentsList: StudentProfileData[];
  reviewersList: ReviewerUser[];
  onAuthenticated: (payload: {
    roleType: "student" | "reviewer";
    role: "Estudiante" | "Revisor" | "Finanzas" | "Administrador";
    student?: StudentProfileData;
    reviewer?: ReviewerUser;
  }) => void;
  onGenerateRandomStudent: (escenario: string) => Promise<StudentProfileData | null>;
}) {
  const [cedula, setCedula] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showRecoveryNotice, setShowRecoveryNotice] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loadingLogin, setLoadingLogin] = useState(false);
  const [generatingRandom, setGeneratingRandom] = useState(false);
  const [randomScenario, setRandomScenario] = useState("aleatorio");
  const [selectedTestAccount, setSelectedTestAccount] = useState("");
  const [simNotice, setSimNotice] = useState("");

  const submitLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginError("");
    setLoadingLogin(true);

    try {
      const response = await fetch("/api/db/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cedula: cedula.trim(), password }),
      });
      const data = await response.json();

      if (!response.ok || !data.ok) {
        setLoginError(data.error || "Credenciales inválidas. Verifique su cédula y contraseña.");
        setLoadingLogin(false);
        return;
      }

      if (data.user?.rol === "Estudiante" && data.studentProfile) {
        onAuthenticated({
          roleType: "student",
          role: "Estudiante",
          student: data.studentProfile,
        });
      } else if (data.user) {
        onAuthenticated({
          roleType: "reviewer",
          role: data.user.rol,
          reviewer: {
            usuario_id: data.user.usuario_id,
            cedula: data.user.cedula,
            nombre: data.user.nombre,
            correo: data.user.correo,
            rol: data.user.rol,
            area_cargo: data.user.area_cargo || data.user.rol,
          },
        });
      }
    } catch {
      const foundSt = studentsList.find(
        (s) => s.cedula === cedula.trim() || s.correo.toLowerCase() === cedula.trim().toLowerCase()
      );
      const foundRev = reviewersList.find(
        (r) => r.cedula === cedula.trim() || r.correo.toLowerCase() === cedula.trim().toLowerCase()
      );
      if (foundSt && (password === "123456" || password === "Israel0660")) {
        onAuthenticated({ roleType: "student", role: "Estudiante", student: foundSt });
      } else if (foundRev && (password === "123456" || password === "Israel0660")) {
        onAuthenticated({
          roleType: "reviewer",
          role: foundRev.rol as "Revisor" | "Finanzas" | "Administrador",
          reviewer: foundRev,
        });
      } else {
        setLoginError("Credenciales inválidas. Seleccione una cuenta de prueba o verifique su contraseña.");
      }
    } finally {
      setLoadingLogin(false);
    }
  };

  const handleSelectTestAccount = (value: string) => {
    setSelectedTestAccount(value);
    setLoginError("");
    setSimNotice("");
    if (!value) return;
    setCedula(value);
    setPassword("123456");
  };

  const handleQuickRandom = async () => {
    setGeneratingRandom(true);
    setLoginError("");
    setSimNotice("");
    try {
      const created = await onGenerateRandomStudent(randomScenario);
      if (created) {
        setCedula(created.cedula);
        setPassword("123456");
        setSelectedTestAccount(created.cedula);
        setSimNotice(`Estudiante creado: ${created.nombres} ${created.apellidos} (${created.cedula})`);
      }
    } finally {
      setGeneratingRandom(false);
    }
  };

  return (
    <div className="login-page">
      <header className="login-topbar">
        <div className="login-topbar-inner">
          <div className="portal-brand">
            <img alt="" className="brand-mark" src={utpLogo} />
            <span>Matrícula UTP</span>
          </div>
          <a href="https://utp.ac.pa" rel="noreferrer" target="_blank">Portal UTP</a>
        </div>
      </header>

      <main className="login-content">
        <div className="login-layout">
          <section className="login-card" aria-labelledby="login-title">
            <h1 id="login-title">Introduzca su cédula y clave para ingresar al sistema.</h1>
            <form onSubmit={submitLogin}>
              <label className="login-field" htmlFor="login-cedula">
                <span>Cédula</span>
                <span className="login-input-wrap">
                  <span className="input-icon"><Icon name="user" size={14} /></span>
                  <input
                    autoComplete="username"
                    id="login-cedula"
                    onChange={(event) => setCedula(event.target.value)}
                    placeholder="1-1-1"
                    required
                    value={cedula}
                  />
                </span>
              </label>
              <label className="login-field" htmlFor="login-password">
                <span>Contraseña</span>
                <span className="login-input-wrap">
                  <span className="input-icon"><Icon name="key" size={14} /></span>
                  <input
                    autoComplete="current-password"
                    id="login-password"
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Contraseña"
                    required
                    type={showPassword ? "text" : "password"}
                    value={password}
                  />
                </span>
              </label>
              <label className="show-password">
                <input checked={showPassword} onChange={(event) => setShowPassword(event.target.checked)} type="checkbox" />
                <Icon name={showPassword ? "eyeOff" : "eye"} size={14} />
                Mostrar contraseña
              </label>
              {loginError && (
                <div className="login-error-alert" role="alert">
                  {loginError}
                </div>
              )}
              <div className="login-actions">
                <button className="primary-button" disabled={!cedula.trim() || !password || loadingLogin} type="submit">
                  {loadingLogin ? "Verificando..." : "Iniciar sesión"}
                </button>
              </div>
            </form>
          </section>

          <aside className="recovery-card">
            <h2>¿Olvidó su contraseña del Sitio de Matrícula UTP?</h2>
            <p>Siga las instrucciones para recuperar su contraseña aquí.</p>
            <button onClick={() => setShowRecoveryNotice((visible) => !visible)} type="button">Recuperar acceso</button>
            {showRecoveryNotice && (
              <p className="recovery-notice" role="status">
                Para pruebas en entorno local, seleccione una cuenta en la barra inferior (clave: <b>123456</b>).
              </p>
            )}
          </aside>
        </div>

        <section className="login-news" aria-labelledby="news-title">
          <h2 id="news-title"><Icon name="document" size={15} /> Noticias</h2>
          <p><strong>¡ATENCIÓN!</strong> Los créditos de técnicos y licenciaturas tendrán un costo de B/.5.00; para postgrados y maestrías es de B/.10.00.</p>
        </section>

        <section className="sim-bar" aria-label="Simulador de cuentas de prueba">
          <div className="sim-bar-group">
            <label htmlFor="sim-account">Cuenta de prueba</label>
            <select
              id="sim-account"
              onChange={(e) => handleSelectTestAccount(e.target.value)}
              value={selectedTestAccount}
            >
              <option value="">-- Seleccionar usuario para rellenar --</option>
              <optgroup label="Estudiantes">
                {studentsList.map((st) => (
                  <option key={st.cedula} value={st.cedula}>
                    {st.nombres} {st.apellidos} ({st.cedula}) — {st.sede}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Personal Administrativo">
                {reviewersList.map((rev) => (
                  <option key={rev.cedula} value={rev.cedula}>
                    {rev.nombre} ({rev.cedula}) — {rev.area_cargo}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div className="sim-bar-group">
            <label htmlFor="sim-scenario">Nuevo estudiante aleatorio</label>
            <div className="sim-bar-inline">
              <select
                id="sim-scenario"
                onChange={(e) => setRandomScenario(e.target.value)}
                value={randomScenario}
              >
                <option value="aleatorio">Escenario aleatorio</option>
                <option value="tecnico_listo">Cumple Técnico</option>
                <option value="licenciatura_completa">Cumple Licenciatura</option>
                <option value="ingenieria_completa">Cumple Ingeniería</option>
                <option value="incompleto">Con requisitos pendientes</option>
              </select>
              <button
                className="sim-gen-btn"
                disabled={generatingRandom}
                onClick={handleQuickRandom}
                type="button"
              >
                {generatingRandom ? "Creando..." : "+ Generar"}
              </button>
            </div>
          </div>
          {simNotice && <div className="sim-bar-notice">{simNotice}</div>}
        </section>

        <footer className="login-footer">© 2026 - Universidad Tecnológica de Panamá - DITIC</footer>
      </main>
    </div>
  );
}

export default function App() {
  const [selected, setSelected] = useState("Inicio");
  const [activeParent, setActiveParent] = useState("Inicio");
  const [portal, setPortal] = useState<"login" | "profiles" | "student" | "services">("login");
  const [sessionRole, setSessionRole] = useState<"Estudiante" | "Revisor" | "Finanzas" | "Administrador">("Estudiante");
  const [studentsList, setStudentsList] = useState<StudentProfileData[]>(defaultStudentsList);
  const [reviewersList, setReviewersList] = useState<ReviewerUser[]>(defaultReviewersList);
  const [activeStudent, setActiveStudent] = useState<StudentProfileData>(defaultStudentsList[0]);
  const [activeReviewer, setActiveReviewer] = useState<ReviewerUser>(defaultReviewersList[0]);
  const [studentToast, setStudentToast] = useState<{ msg: string; type: "success" | "warning" | "error" } | null>(null);
  const [studentNotifRefresh, setStudentNotifRefresh] = useState(0);
  const [studentUnreadCount, setStudentUnreadCount] = useState(0);
  const [studentRequests, setStudentRequests] = useState<ServiceRequest[]>([]);

  const loadStudentRequests = async (cedula: string) => {
    try {
      const res = await fetch(`/api/db/solicitudes?cedula=${encodeURIComponent(cedula)}`);
      if (!res.ok) return;
      const data = await res.json();
      if (data?.ok && Array.isArray(data.solicitudes)) {
        setStudentRequests(data.solicitudes.map(enrichRequestDefaults));
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (portal === "student" && activeStudent?.cedula) {
      loadStudentRequests(activeStudent.cedula);
    }
  }, [portal, activeStudent?.cedula, studentNotifRefresh]);

  const loadProfilesFromDb = async () => {
    try {
      const res = await fetch("/api/db/perfiles");
      if (!res.ok) return;
      const data = await res.json();
      if (data.ok) {
        if (Array.isArray(data.estudiantes) && data.estudiantes.length > 0) {
          setStudentsList(data.estudiantes);
          setActiveStudent((prev) => data.estudiantes.find((s: StudentProfileData) => s.cedula === prev.cedula) || data.estudiantes[0]);
        }
        if (Array.isArray(data.revisores) && data.revisores.length > 0) {
          setReviewersList(data.revisores);
          setActiveReviewer((prev) => data.revisores.find((r: ReviewerUser) => r.cedula === prev.cedula) || data.revisores[0]);
        }
      }
    } catch {
      // mantiene lista por defecto
    }
  };

  useEffect(() => {
    loadProfilesFromDb();
  }, []);

  const handleGenerateRandomStudent = async (escenario: string): Promise<StudentProfileData | null> => {
    try {
      const res = await fetch("/api/db/generar-aleatorio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ escenario, crearSolicitud: false }),
      });
      const data = await res.json();
      if (data?.ok && data.estudiante) {
        const created: StudentProfileData = data.estudiante;
        setStudentsList((prev) => [...prev, created]);
        setActiveStudent(created);
        return created;
      }
    } catch {
      // ignore
    }
    return null;
  };

  const handleLogout = () => {
    setPortal("login");
    setSelected("Inicio");
    setActiveParent("Inicio");
  };

  const handleSelectMenu = (label: string, parentLabel?: string) => {
    setSelected(label);
    setActiveParent(parentLabel || label);
  };

  const isMatriculaView =
    activeParent === "Matrícula" && (selected === "Matrícula" || selected === "Prematrícula");
  const isDiplomaView = selected === "Solicitud de Diploma" || selected === "Solicitud de título";

  const title =
    selected === "Inicio"
      ? "Bienvenido al Sitio de Estudiantes"
      : isMatriculaView
        ? `${selected} del Período II/2026`
        : selected;

  if (portal === "login") {
    return (
      <LoginScreen
        onAuthenticated={({ roleType, role, student, reviewer }) => {
          setSessionRole(role);
          if (roleType === "student" && student) {
            setActiveStudent(student);
          }
          if (roleType === "reviewer" && reviewer) {
            setActiveReviewer(reviewer);
          }
          setPortal("profiles");
        }}
        onGenerateRandomStudent={handleGenerateRandomStudent}
        reviewersList={reviewersList}
        studentsList={studentsList}
      />
    );
  }

  if (portal === "profiles") {
    return (
      <ProfileSelection
        onLogout={handleLogout}
        onServicesAccess={() => {
          if (sessionRole === "Estudiante") return;
          setPortal("services");
        }}
        onStudentAccess={() => {
          if (sessionRole !== "Estudiante") return;
          setSelected("Inicio");
          setActiveParent("Inicio");
          setPortal("student");
        }}
        sessionRole={sessionRole}
      />
    );
  }

  if (portal === "services") {
    if (sessionRole === "Estudiante") {
      setPortal("student");
      return null;
    }
    return (
      <StudentServicesPortal
        onExit={handleLogout}
        onProfilesChanged={loadProfilesFromDb}
        reviewer={activeReviewer}
      />
    );
  }

  if (sessionRole !== "Estudiante") {
    setPortal("services");
    return null;
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <img alt="" className="brand-mark" src={utpLogo} />
          <span>Matrícula UTP</span>
        </div>
        <div className="top-actions">
          <NotificationBell
            onUnreadCountChange={setStudentUnreadCount}
            refreshKey={studentNotifRefresh}
            usuarioId={activeStudent.usuario_id || 1}
          />
          <Icon name="calendar" />
          <Icon name="clock" />
          <Icon name="menu" />
          <Icon name="help" />
          <button
            aria-label="Cerrar sesión"
            className="user-menu"
            onClick={handleLogout}
            type="button"
          >
            <Icon name="user" /> {activeStudent.nombres.toUpperCase()} ▾
          </button>
        </div>
      </header>
      {studentToast && (
        <ToastBanner
          message={studentToast.msg}
          onClose={() => setStudentToast(null)}
          type={studentToast.type}
        />
      )}
      <Sidebar
        activeParent={activeParent}
        onExit={handleLogout}
        onSelect={handleSelectMenu}
        selected={selected}
        studentName={activeStudent.nombres}
      />
      <main>
        <h1>{title}</h1>
        <div className="breadcrumb">
          <Icon name="home" size={14} /><span>Inicio</span><i>/</i>
          <span>{activeParent}</span><i>/</i>
          <span>{title}</span>
        </div>
        {selected === "Inicio" ? (
          <StudentHome
            onGoToConsultStatus={() => handleSelectMenu("Estado de Solicitud de Diploma", "Consultas")}
            onGoToDiploma={() => handleSelectMenu("Solicitud de título", "Solicitud de título")}
            student={activeStudent}
            studentRequests={studentRequests}
          />
        ) : selected === "Estado de Solicitud de Diploma" ? (
          <DiplomaStatusConsultView
            onNewRequest={() => handleSelectMenu("Solicitud de título", "Solicitud de título")}
            requests={studentRequests}
            student={activeStudent}
          />
        ) : selected === "Constancia de Matrícula" ? (
          <ConstanciaMatriculaView student={activeStudent} />
        ) : isMatriculaView ? (
          <MatriculaInactiveView />
        ) : isDiplomaView ? (
          <TitleRequest
            onNotify={(msg, type = "success") => {
              setStudentToast({ msg, type });
              setStudentNotifRefresh((n) => n + 1);
            }}
            student={activeStudent}
          />
        ) : (
          <MatriculaInactiveView />
        )}
      </main>
      <footer><Icon name="mail" /> Mensajes <b>{studentUnreadCount}</b></footer>
      <button className="chat" aria-label="Abrir chat" type="button">
        <span>•••</span>
      </button>
    </div>
  );
}
