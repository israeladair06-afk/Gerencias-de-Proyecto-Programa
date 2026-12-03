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

export type StaffUser = {
  usuario_id: number;
  cedula: string;
  nombre: string;
  correo: string;
  rol: "Revisor" | "Finanzas" | "Administrador";
  area_cargo: string;
};

export type DiplomaRequestItem = {
  solicitud_id?: number;
  id: string;
  estudiante_id?: number;
  cedula: string;
  matricula?: string;
  nombre: string;
  apellido: string;
  centro: string;
  estado: string;
  titulo: string;
  nivel_academico?: string;
  enfoque_solicitud?: string;
  correo: string;
  telefono: string;
  facultad: string;
  carrera: string;
  nombreDiploma: string;
  correoSecundario: string;
  direccion: string;
  fecha: string;
  observaciones: string;
  fechaEntrega: string;
  lugarEntrega: string;
  aprobadoPor: string;
  indice: string;
  creditos: string;
  horasSocial: string;
  inglesCel: string;
  pazYSalvo: string;
  modalidadGraduacion: string;
  arancelRecibo: string;
  arancelMonto: string;
  pagoEstado: string;
  pagoObservaciones: string;
  pagoMonto: number;
  capituloHonor: boolean;
  ingles_ok: boolean;
  paz_salvo_ok: boolean;
  social_ok: boolean;
  plan_ok: boolean;
};

export type NotificationItem = {
  notificacion_id: number;
  numero_solicitud: string;
  mensaje: string;
  leida: boolean;
  canal: string;
  fecha: string;
};

export function formatRequestStatus(estado: string) {
  if (estado === "Entregada") return { text: "Diploma entregado", css: "delivered" };
  if (estado === "Aprobada" || estado === "Confirmado" || estado === "Lista para entrega") {
    return { text: "Orden de Retiro emitida", css: "approved" };
  }
  if (estado === "Rechazada" || estado === "Rechazado") {
    return { text: "Rechazada", css: "rejected" };
  }
  if (estado === "Requiere correccion") {
    return { text: "Requiere subsanación", css: "warning" };
  }
  if (estado === "En revision") {
    return { text: "En revisión académica", css: "review" };
  }
  return { text: "Pendiente de pago", css: "pending" };
}

export function formatPaymentStatus(pagoEstado?: string) {
  if (pagoEstado === "Confirmado") return { text: "Pago confirmado", css: "approved" };
  if (pagoEstado === "Rechazado") return { text: "Recibo observado", css: "rejected" };
  if (pagoEstado === "En verificacion") return { text: "En verificación", css: "review" };
  return { text: "Pendiente", css: "pending" };
}

export function displayDateToIso(display: string): string {
  if (!display) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(display)) return display;
  const parts = display.split("/");
  if (parts.length === 3) {
    const [dd, mm, yyyy] = parts;
    if (yyyy && mm && dd) return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
  }
  return "";
}

export function formatIsoToDisplay(iso: string): string {
  if (!iso) return "";
  if (iso.includes("/")) return iso;
  const parts = iso.split("-");
  if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
  return iso;
}
