import { StrictMode, useEffect, useRef, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import utpCampusHero from "../assets/utp-campus-hero.jpeg";
import utpLogo from "../assets/utp-logo.png";
import { openInstitutionalPdf } from "../shared/pdfGenerator";
import {
  displayDateToIso,
  formatIsoToDisplay,
  formatPaymentStatus,
  formatRequestStatus,
  type DiplomaRequestItem,
  type StaffUser,
} from "../shared/types";
import { Icon, logoutServerSession, NotificationBell, ToastBanner, useLiveUpdates } from "../shared/ui";
import "./secretaria.css";

type SecretariaModule = "inicio" | "revision_creditos" | "consultas_fecha" | "agenda_entregas" | "normativa";

type SecretariaDocument = {
  documento_id: number;
  tipo: string;
  estado: string;
  observaciones: string;
  archivoDisponible: boolean;
};

type SecretariaRequest = DiplomaRequestItem & {
  telefonoSecundario: string;
  documentos: SecretariaDocument[];
};

const STORAGE_KEY = "utp_sec_session";

function defaultIsoDeliveryDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 10);
  return d.toISOString().slice(0, 10);
}

function localIsoDate(date = new Date()): string {
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 10);
}

function SisegSecretariaApp() {
  const [user, setUser] = useState<StaffUser | null>(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  // Login
  const [cedula, setCedula] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);

  // Navigation & data
  const [module, setModule] = useState<SecretariaModule>("inicio");
  const [requests, setRequests] = useState<SecretariaRequest[]>([]);
  const [requestsLoading, setRequestsLoading] = useState(true);
  const [requestsError, setRequestsError] = useState("");
  const [search, setSearch] = useState("");
  const [agendaSearch, setAgendaSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("Pendientes");
  const [sedeFilter, setSedeFilter] = useState("Todos");
  const [fechaConsulta, setFechaConsulta] = useState(localIsoDate);
  const [fechaConsultaInput, setFechaConsultaInput] = useState(localIsoDate);
  const [refreshTick, setRefreshTick] = useState(0);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "warning" | "error" } | null>(null);

  // Audit modal states
  const [selected, setSelected] = useState<SecretariaRequest | null>(null);
  const [chkPlan, setChkPlan] = useState(true);
  const [chkIngles, setChkIngles] = useState(true);
  const [chkSocial, setChkSocial] = useState(true);
  const [chkPazSalvo, setChkPazSalvo] = useState(true);
  const [fechaEntregaIso, setFechaEntregaIso] = useState(defaultIsoDeliveryDate());
  const [lugarEntrega, setLugarEntrega] = useState("");
  const [mensajeEst, setMensajeEst] = useState("");
  const [modalHint, setModalHint] = useState("");
  const [saving, setSaving] = useState(false);
  const [documentPreviews, setDocumentPreviews] = useState<Record<number, { url: string; contentType: string }>>({});
  const [documentLoadingId, setDocumentLoadingId] = useState<number | null>(null);
  const previewUrls = useRef<string[]>([]);

  useEffect(() => () => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const loadRequests = async () => {
    try {
      const res = await fetch("/api/db/solicitudes", {
        headers: { "x-user-role": "Revisor" },
      });
      const data = await res.json();
      if (!res.ok || !data?.ok || !Array.isArray(data.solicitudes)) {
        throw new Error(data?.error || "No fue posible cargar las solicitudes.");
      }
      setRequests(data.solicitudes);
      setRequestsError("");
    } catch (error) {
      setRequestsError(error instanceof Error ? error.message : "Error inesperado al cargar las solicitudes.");
    } finally {
      setRequestsLoading(false);
    }
  };

  useLiveUpdates(Boolean(user), user?.rol ?? "", user?.usuario_id, () => {
    loadRequests();
    setRefreshTick((tick) => tick + 1);
  }, () => {
    sessionStorage.removeItem(STORAGE_KEY);
    setUser(null);
  });

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError("");
    setLoginBusy(true);
    try {
      const res = await fetch("/api/db/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cedula,
          password,
          expectedRole: "Revisor",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok || data.user?.rol !== "Revisor") {
        setLoginError(data.error || "Credenciales inválidas para Secretaría General.");
        return;
      }
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data.user));
      setUser(data.user);
    } catch {
      setLoginError("No se pudo validar el acceso. Verifique la conexión e inténtelo nuevamente.");
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    await logoutServerSession("Revisor");
    sessionStorage.removeItem(STORAGE_KEY);
    setUser(null);
  };

  if (!user) {
    return (
      <div className="sec-login-screen">
        <header className="sec-login-topbar">
          <div className="sec-brand-row">
            <img alt="Logo UTP" src={utpLogo} />
            <span>Diploma UTP · Secretaría General</span>
          </div>
          <a className="sec-hub-link" href="/">
            ← Directorio de Sistemas UTP
          </a>
        </header>

        <main className="sec-login-main">
          <div className="sec-login-box">
            <span className="sec-tag">Acceso para Secretaría General</span>
            <h1>Revisión académica de diplomas</h1>
            <p className="sub">
              Acceda a expedientes con aval financiero confirmado para revisar documentos, requisitos y programar la entrega.
            </p>

            {loginError && <div aria-live="polite" className="sec-error" role="alert">{loginError}</div>}

            <form onSubmit={handleLogin}>
              <div className="sec-field">
                <label htmlFor="sec-id">Cédula o correo institucional</label>
                <input autoComplete="username" id="sec-id" onChange={(e) => setCedula(e.target.value)} placeholder="Ingrese su cédula o correo" required value={cedula} />
              </div>
              <div className="sec-field">
                <label htmlFor="sec-pass">Contraseña</label>
                <input
                  autoComplete="current-password"
                  id="sec-pass"
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ingrese su contraseña"
                  required
                  type="password"
                  value={password}
                />
              </div>
              <button className="sec-btn-primary sec-login-submit" disabled={loginBusy} type="submit">
                <Icon name={loginBusy ? "clock" : "graduation"} size={16} />
                {loginBusy ? "Validando acceso..." : "Ingresar a Secretaría"}
              </button>
            </form>

            <div className="sec-quick-fill">
              <button
                className="sec-btn-secondary"
                onClick={() => {
                  setCedula("8-710-1001");
                  setPassword("123456");
                  setLoginError("");
                }}
                type="button"
              >
                Usar cuenta de prueba
              </button>
              <span>Solo disponible para pruebas del sistema.</span>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const releaseDocumentPreviews = () => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrls.current = [];
    setDocumentPreviews({});
    setDocumentLoadingId(null);
  };

  const closeAuditModal = () => {
    releaseDocumentPreviews();
    setSelected(null);
  };

  const openAuditModal = (r: SecretariaRequest) => {
    releaseDocumentPreviews();
    setSelected(r);
    setChkPlan(r.plan_ok);
    setChkIngles(r.ingles_ok);
    setChkSocial(r.social_ok);
    setChkPazSalvo(r.paz_salvo_ok);
    setFechaEntregaIso(displayDateToIso(r.fechaEntrega) || defaultIsoDeliveryDate());
    setLugarEntrega(r.lugarEntrega || `Ventanilla de Secretaría Académica — Sede ${r.centro}`);
    setMensajeEst(r.observaciones || "");
    setModalHint("");
  };

  const loadDocumentPreview = async (document: SecretariaDocument) => {
    if (!document.archivoDisponible) {
      setToast({ msg: "Este expediente no tiene un archivo digital disponible para vista previa.", type: "warning" });
      return;
    }

    setDocumentLoadingId(document.documento_id);
    try {
      const res = await fetch(`/api/db/documento?documento_id=${document.documento_id}`, {
        headers: { "x-user-role": "Revisor" },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "No fue posible abrir el documento adjunto.");
      }

      const file = await res.blob();
      const url = URL.createObjectURL(file);
      previewUrls.current.push(url);
      setDocumentPreviews((current) => ({
        ...current,
        [document.documento_id]: { url, contentType: file.type },
      }));
    } catch (error) {
      setToast({
        msg: error instanceof Error ? error.message : "Error inesperado al abrir el documento.",
        type: "error",
      });
    } finally {
      setDocumentLoadingId(null);
    }
  };

  const financeUnlocked = selected
    ? selected.pagoEstado === "Confirmado"
    : false;

  const submitAuditDecision = async (nuevoEstado: "Aprobada" | "Requiere correccion" | "Rechazada") => {
    if (!selected) return;
    setModalHint("");

    const cleanMsg = mensajeEst.trim();

    if (nuevoEstado === "Aprobada") {
      if (!financeUnlocked) {
        setModalHint("SIPAF Finanzas debe confirmar primero el pago del arancel antes de aprobar el diploma.");
        return;
      }
      if (!chkPlan || !chkIngles || !chkSocial || !chkPazSalvo) {
        setModalHint("Confirme los 4 criterios de la lista de cotejo curricular para emitir la Orden de Retiro.");
        return;
      }
      if (!fechaEntregaIso || !lugarEntrega.trim()) {
        setModalHint("Indique la fecha y ventanilla programada para el retiro del diploma.");
        return;
      }
    } else if (!cleanMsg) {
      setModalHint("Escriba una breve observación para indicar al estudiante qué debe corregir o el motivo del dictamen.");
      return;
    }

    const finalMsg =
      cleanMsg ||
      (nuevoEstado === "Aprobada"
        ? "Presentar cédula original vigente al retirar su diploma en ventanilla."
        : "Observación emitida por Secretaría General.");

    setSaving(true);
    try {
      const displayDate = formatIsoToDisplay(fechaEntregaIso);
      const res = await fetch("/api/db/validar", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-role": "Revisor",
        },
        body: JSON.stringify({
          id: selected.id,
          estado: nuevoEstado,
          comentario: finalMsg,
          fechaEntrega: nuevoEstado === "Aprobada" ? fechaEntregaIso : "",
          lugarEntrega: nuevoEstado === "Aprobada" ? lugarEntrega.trim() : "",
          aprobadoPor: user.nombre,
          usuario_id: user.usuario_id,
          checklist: {
            plan: chkPlan,
            ingles: chkIngles,
            social: chkSocial,
            pazSalvo: chkPazSalvo,
          },
        }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        setSelected(null);
        loadRequests();
        setRefreshTick((t) => t + 1);
        setToast({
          msg:
            nuevoEstado === "Aprobada"
              ? `Orden emitida (${selected.id}) · Retiro: ${displayDate}.`
              : `Trámite ${selected.id} marcado como "${formatRequestStatus(nuevoEstado).text}".`,
          type: nuevoEstado === "Aprobada" ? "success" : "warning",
        });
      } else {
        setToast({ msg: data?.error || "Error al guardar dictamen académico.", type: "error" });
      }
    } catch (error) {
      setToast({
        msg: error instanceof Error ? error.message : "No se pudo guardar el dictamen académico.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleMarkPhysicalDelivery = async (req: DiplomaRequestItem) => {
    try {
      const res = await fetch("/api/db/marcar-entregado", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-role": "Revisor",
        },
        body: JSON.stringify({
          id: req.id,
          entregadoPor: user.nombre,
          usuario_id: user.usuario_id,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "No fue posible registrar la entrega.");
      }
      loadRequests();
      setRefreshTick((t) => t + 1);
      setToast({
        msg: `Entrega registrada en ventanilla (${req.id}).`,
        type: "success",
      });
    } catch (error) {
      setToast({
        msg: error instanceof Error ? error.message : "No fue posible registrar la entrega.",
        type: "error",
      });
    }
  };

  const downloadDeliveryActPdf = (r: DiplomaRequestItem) => {
    openInstitutionalPdf({
      documentTitle:
        r.estado === "Entregada"
          ? "Acta Oficial de Entrega Física de Diploma"
          : "Orden Oficial de Retiro de Diploma Autorizada",
      subtitle: "Secretaría General — Registro Oficial de Graduandos",
      code: r.id,
      issueDate: new Date().toLocaleDateString("es-PA"),
      statusText: formatRequestStatus(r.estado).text,
      statusTone: "approved",
      accentColor: "#5a2d82",
      introText:
        "La Secretaría General de la Universidad Tecnológica de Panamá deja constancia oficial de la auditoría curricular y autorización de entrega del siguiente título universitario:",
      fields: [
        { label: "N.º de Expediente", value: r.id },
        { label: "Graduando", value: r.nombreDiploma },
        { label: "Cédula de Identidad", value: r.cedula },
        { label: "Centro Regional", value: r.centro },
        { label: "Título Conferido", value: r.titulo, fullWidth: true },
        { label: "Créditos Auditados", value: r.creditos },
        { label: "Índice Académico", value: r.indice },
        { label: "Autorizado por", value: r.aprobadoPor || user.nombre },
        { label: "Fecha / Ventanilla de Entrega", value: `${r.fechaEntrega || "Confirmada"} — ${r.lugarEntrega || r.centro}` },
      ],
      highlightBox: {
        title: "Observaciones Oficiales de Secretaría General",
        lines: [r.observaciones || "Expediente auditado conforme al Estatuto Universitario UTP."],
      },
    });
  };

  const exportExcelCsv = (rowsToExport: SecretariaRequest[] = requests) => {
    const header = "Codigo,Cedula,Estudiante,Centro,Titulo,PagoSIPAF,EstadoSISEG,FechaEntrega,LugarEntrega\n";
    const rows = rowsToExport
      .map(
        (r) =>
          `"${r.id}","${r.cedula}","${r.nombre} ${r.apellido}","${r.centro}","${r.titulo}","${r.pagoEstado}","${r.estado}","${r.fechaEntrega}","${r.lugarEntrega}"`
      )
      .join("\n");
    const blob = new Blob(["\uFEFF" + header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "expedientes_secretaria_general_utp.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const filtered = requests.filter((r) => {
    const q = search.trim().toLowerCase();
    const matchText =
      !q ||
      r.id.toLowerCase().includes(q) ||
      r.cedula.toLowerCase().includes(q) ||
      `${r.nombre} ${r.apellido}`.toLowerCase().includes(q) ||
      r.titulo.toLowerCase().includes(q);
    const matchStatus =
      statusFilter === "Todos" ||
      (statusFilter === "Pendientes" && ["Pendiente", "En revision", "Requiere correccion"].includes(r.estado)) ||
      r.estado === statusFilter;
    const matchSede = sedeFilter === "Todos" || r.centro.toUpperCase() === sedeFilter.toUpperCase();
    return matchText && matchStatus && matchSede;
  });

  const readyForReviewCount = requests.filter(
    (r) => r.estado === "En revision" || (r.estado === "Pendiente" && r.pagoEstado === "Confirmado")
  ).length;
  const pendingCount = requests.filter((r) => ["Pendiente", "En revision", "Requiere correccion"].includes(r.estado)).length;
  const approvedCount = requests.filter((r) => r.estado === "Aprobada" || r.estado === "Confirmado").length;
  const deliveredCount = requests.filter((r) => r.estado === "Entregada").length;
  const correctionCount = requests.filter((r) => r.estado === "Requiere correccion" || r.estado === "Rechazada").length;
  const sedes = Array.from(new Set(requests.map((r) => r.centro.toUpperCase())));
  const completedForDate = requests.filter((r) =>
    displayDateToIso(r.fecha) === fechaConsulta &&
    ["Aprobada", "Confirmado", "Entregada", "Rechazada"].includes(r.estado)
  );
  const recentRequests = requests.slice(0, 5);
  const diplomaLevelLabel = (level: string | undefined, title: string) => {
    switch (level?.trim().toLocaleLowerCase("es")) {
      case "tecnico":
      case "técnico":
        return "Técnico";
      case "licenciatura":
        return "Licenciatura";
      case "ingenieria":
      case "ingeniería":
        return "Ingeniería";
    }
    return title;
  };

  const deliveryQueue = requests
    .filter((r) => r.estado === "Aprobada" || r.estado === "Confirmado" || r.estado === "Entregada")
    .filter((r) => {
      const q = agendaSearch.trim().toLowerCase();
      return (
        !q ||
        r.id.toLowerCase().includes(q) ||
        r.cedula.toLowerCase().includes(q) ||
        r.nombreDiploma.toLowerCase().includes(q)
      );
    });

  return (
    <div className="sec-shell">
      {toast && <ToastBanner message={toast.msg} onClose={() => setToast(null)} type={toast.type} />}

      <header className="sec-topbar">
        <div className="sec-brand-lockup">
          <img alt="Logo UTP" src={utpLogo} />
          <span className="sec-university-name">Universidad Tecnológica<br />de Panamá</span>
          <span aria-hidden="true" className="sec-brand-divider" />
          <Icon name="graduation" size={34} />
          <div className="sec-topbar-brand">
            <strong>Diploma UTP</strong>
            <span>Gestión de Solicitudes de Diplomas</span>
          </div>
        </div>

        <nav aria-label="Navegación administrativa" className="sec-main-nav">
          <button
            aria-current={module === "inicio" ? "page" : undefined}
            className={module === "inicio" ? "active" : ""}
            onClick={() => setModule("inicio")}
            type="button"
          >
            <Icon name="home" size={18} /> Home
          </button>
          <button
            aria-current={module === "revision_creditos" ? "page" : undefined}
            className={module === "revision_creditos" ? "active" : ""}
            onClick={() => setModule("revision_creditos")}
            type="button"
          >
            <Icon name="document" size={18} />
            Solicitudes pendientes
            {pendingCount > 0 && <span className="sec-nav-badge">{pendingCount}</span>}
          </button>
          <button
            aria-current={module === "consultas_fecha" ? "page" : undefined}
            className={module === "consultas_fecha" ? "active" : ""}
            onClick={() => setModule("consultas_fecha")}
            type="button"
          >
            <Icon name="calendar" size={18} /> Consultas por fecha
          </button>
        </nav>

        <div className="sec-topbar-actions">
          <span className="sec-user-name">{user.nombre}</span>
          <NotificationBell refreshKey={refreshTick} role={user.rol} usuarioId={user.usuario_id} />
          <button
            className="sec-btn-secondary"
            onClick={handleLogout}
            style={{ minHeight: 34, padding: "0 10px" }}
            type="button"
          >
            <Icon name="logout" size={13} /> Salir
          </button>
        </div>
      </header>

      <main className="sec-main">
        {requestsError && (
          <div className="sec-load-error" role="alert">
            <Icon name="alert" size={16} />
            <span>{requestsError}</span>
            <button onClick={loadRequests} type="button">Reintentar</button>
          </div>
        )}

        {module === "inicio" && (
          <>
            <section
              className="sec-home-hero"
              style={{ backgroundImage: `linear-gradient(90deg, rgba(55, 22, 92, .98) 0%, rgba(76, 35, 112, .9) 42%, rgba(76, 35, 112, .14) 100%), url("${utpCampusHero}")` }}
            >
              <div>
                <span className="sec-home-tag"><Icon name="user" size={14} /> Panel Administrativo</span>
                <h1>Bienvenido(a),<br /><strong>Área de Diplomas</strong></h1>
                <p>Gestione, revise y dé seguimiento a las solicitudes de diplomas registradas por los estudiantes de la UTP.</p>
              </div>
            </section>

            <section aria-label="Resumen de solicitudes" className="sec-dashboard-kpis">
              <div className="sec-dashboard-kpi purple">
                <span className="sec-kpi-icon"><Icon name="document" size={25} /></span>
                <div><span>Solicitudes pendientes</span><strong>{pendingCount}</strong></div>
              </div>
              <div className="sec-dashboard-kpi blue">
                <span className="sec-kpi-icon"><Icon name="search" size={27} /></span>
                <div><span>En revisión</span><strong>{readyForReviewCount}</strong></div>
              </div>
              <div className="sec-dashboard-kpi green">
                <span className="sec-kpi-icon"><Icon name="check" size={27} /></span>
                <div><span>Aprobadas</span><strong>{approvedCount}</strong></div>
              </div>
              <div className="sec-dashboard-kpi red">
                <span className="sec-kpi-icon"><Icon name="x" size={25} /></span>
                <div><span>Rechazadas / Corrección</span><strong>{correctionCount}</strong></div>
              </div>
            </section>

            <section className="sec-quick-actions">
              <h2><Icon name="check" size={20} /> Acciones rápidas</h2>
              <div className="sec-quick-action-grid">
                <button onClick={() => setModule("revision_creditos")} type="button">
                  <Icon name="document" size={27} />
                  <span><strong>Ver solicitudes pendientes</strong><small>Revise requisitos y gestione los expedientes.</small></span>
                  <Icon name="chevronRight" size={20} />
                </button>
                <button onClick={() => setModule("consultas_fecha")} type="button">
                  <Icon name="calendar" size={27} />
                  <span><strong>Consultar por fecha</strong><small>Busque solicitudes finalizadas por día.</small></span>
                  <Icon name="chevronRight" size={20} />
                </button>
                <button onClick={() => setModule("agenda_entregas")} type="button">
                  <Icon name="chart" size={27} />
                  <span><strong>Agenda de entregas</strong><small>Programe y registre entregas en ventanilla.</small></span>
                  <Icon name="chevronRight" size={20} />
                </button>
                <button onClick={() => setModule("normativa")} type="button">
                  <Icon name="graduation" size={27} />
                  <span><strong>Normativa curricular</strong><small>Consulte los requisitos para cada nivel.</small></span>
                  <Icon name="chevronRight" size={20} />
                </button>
              </div>
            </section>

            <section className="sec-card sec-recent-card">
              <div className="sec-card-head">
                <h2><Icon name="list" size={19} /> Últimas solicitudes registradas</h2>
                <button className="sec-text-link" onClick={() => setModule("revision_creditos")} type="button">
                  Ver todas <Icon name="chevronRight" size={15} />
                </button>
              </div>
              {requestsLoading ? (
                <div className="sec-empty-state">Cargando solicitudes…</div>
              ) : recentRequests.length === 0 ? (
                <div className="sec-empty-state">Aún no hay solicitudes registradas.</div>
              ) : (
                <div className="sec-table-scroll">
                  <table className="sec-table">
                    <thead>
                      <tr><th>Fecha de solicitud</th><th>Cédula</th><th>Estudiante</th><th>Carrera</th><th>Tipo de diploma</th><th>Estado</th><th>Acción</th></tr>
                    </thead>
                    <tbody>
                      {recentRequests.map((r) => {
                        const status = formatRequestStatus(r.estado);
                        return (
                          <tr key={r.id}>
                            <td>{r.fecha}</td>
                            <td>{r.cedula}</td>
                            <td><strong>{r.nombre} {r.apellido}</strong></td>
                            <td>{r.carrera}</td>
                            <td><span className="sec-level-chip">{diplomaLevelLabel(r.nivel_academico, r.titulo)}</span></td>
                            <td><span className={`pill ${status.css}`}>{status.text}</span></td>
                            <td><button aria-label={`Ver solicitud ${r.id}`} className="sec-icon-button" onClick={() => openAuditModal(r)} type="button"><Icon name="eye" size={17} /></button></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        {module === "revision_creditos" && (
          <>
            <div className="sec-header-row">
              <div>
                <h1>Auditoría Curricular y Órdenes de Retiro</h1>
                <p>Revise los requisitos, documentos y estado de cada solicitud antes de emitir un dictamen.</p>
              </div>
              <button className="sec-btn-primary" onClick={() => exportExcelCsv()} type="button">
                <Icon name="download" size={13} /> Exportar CSV
              </button>
            </div>

            <div className="sec-kpi-grid">
              <div className="sec-kpi">
                <span>Total Solicitudes</span>
                <strong>{requests.length}</strong>
                <small>En sistema</small>
              </div>
              <div className="sec-kpi ready">
                <span>Listas para Auditar</span>
                <strong>{readyForReviewCount}</strong>
                <small>Con aval SIPAF</small>
              </div>
              <div className="sec-kpi approved">
                <span>Órdenes Emitidas</span>
                <strong>{approvedCount}</strong>
                <small>Por retirar</small>
              </div>
              <div className="sec-kpi delivered">
                <span>Entregados</span>
                <strong>{deliveredCount}</strong>
                <small>En ventanilla</small>
              </div>
            </div>

            <section className="sec-card">
              <div className="sec-filters">
                <input
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar por graduando, cédula, código o título..."
                  value={search}
                />
                <select onChange={(e) => setStatusFilter(e.target.value)} value={statusFilter}>
                  <option value="Pendientes">Solicitudes pendientes</option>
                  <option value="Todos">Todos los estados</option>
                  <option value="En revision">Listas para auditar</option>
                  <option value="Pendiente">Pendientes de pago SIPAF</option>
                  <option value="Aprobada">Orden emitida</option>
                  <option value="Entregada">Diploma entregado</option>
                  <option value="Requiere correccion">En subsanación</option>
                  <option value="Rechazada">Rechazadas</option>
                </select>
                <select onChange={(e) => setSedeFilter(e.target.value)} value={sedeFilter}>
                  <option value="Todos">Todas las sedes</option>
                  {sedes.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              {filtered.length === 0 ? (
                <div style={{ padding: 28, textAlign: "center", color: "#6c5f7c", fontSize: 12.5 }}>
                  {requestsLoading ? "Cargando solicitudes…" : "No se encontraron expedientes con los criterios actuales."}
                </div>
              ) : (
                <div className="sec-table-scroll">
                  <table className="sec-table">
                    <thead>
                      <tr>
                        <th>Expediente</th>
                        <th>Cédula</th>
                        <th>Estudiante</th>
                        <th>Carrera</th>
                        <th>Tipo de diploma</th>
                        <th>Aval SIPAF</th>
                        <th>Estado</th>
                        <th>Fecha de solicitud</th>
                        <th>Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((r) => {
                        const st = formatRequestStatus(r.estado);
                        const pay = formatPaymentStatus(r.pagoEstado);
                        return (
                          <tr key={r.id}>
                            <td><strong className="sec-request-id">{r.id}</strong></td>
                            <td>{r.cedula}</td>
                            <td><strong>{r.nombre} {r.apellido}</strong><div className="sec-table-subtext">{r.centro}</div></td>
                            <td>{r.carrera}</td>
                            <td><span className="sec-level-chip">{diplomaLevelLabel(r.nivel_academico, r.titulo)}</span></td>
                            <td><span className={`pill ${pay.css}`}>{pay.text}</span></td>
                            <td><span className={`pill ${st.css}`}>{st.text}</span></td>
                            <td>{r.fecha}</td>
                            <td><button className="sec-row-action" onClick={() => openAuditModal(r)} type="button">Revisar <Icon name="chevronRight" size={14} /></button></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        {module === "consultas_fecha" && (
          <>
            <div className="sec-header-row">
              <div>
                <h1><Icon name="calendar" size={27} /> Consultas por fecha</h1>
                <p>Consulte solicitudes con dictamen final registradas en una fecha específica.</p>
              </div>
              <button className="sec-btn-secondary" onClick={() => exportExcelCsv(completedForDate)} type="button">
                <Icon name="download" size={14} /> Exportar resultados
              </button>
            </div>

            <section className="sec-date-search">
              <label htmlFor="sec-consult-date">Fecha de consulta</label>
              <div className="sec-date-search-controls">
                <Icon name="calendar" size={20} />
                <input id="sec-consult-date" onChange={(e) => setFechaConsultaInput(e.target.value)} type="date" value={fechaConsultaInput} />
                <button className="sec-btn-primary" onClick={() => setFechaConsulta(fechaConsultaInput)} type="button">
                  <Icon name="search" size={15} /> Buscar
                </button>
                <span>Los resultados incluyen solicitudes aprobadas, entregadas o rechazadas ese día.</span>
              </div>
            </section>

            <section className="sec-card sec-date-results">
              <div className="sec-card-head">
                <h2><Icon name="list" size={19} /> Solicitudes finalizadas — {formatIsoToDisplay(fechaConsulta)}</h2>
                <span className="sec-total-chip"><Icon name="check" size={14} /> Total de registros: {completedForDate.length}</span>
              </div>
              {requestsLoading ? (
                <div className="sec-empty-state">Cargando solicitudes…</div>
              ) : completedForDate.length === 0 ? (
                <div className="sec-empty-state">
                  No hay solicitudes finalizadas para esta fecha.
                </div>
              ) : (
                <div className="sec-table-scroll">
                  <table className="sec-table">
                    <thead>
                      <tr><th>Cédula</th><th>Nombre</th><th>Facultad</th><th>Estado</th><th>Fecha de solicitud</th><th>Acción</th></tr>
                    </thead>
                    <tbody>
                      {completedForDate.map((r) => {
                        const status = formatRequestStatus(r.estado);
                        return (
                          <tr key={r.id}>
                            <td><strong className="sec-student-link">{r.cedula}</strong></td>
                            <td>{r.nombre} {r.apellido}</td>
                            <td>{r.facultad}</td>
                            <td><span className={`pill ${status.css}`}>{status.text}</span></td>
                            <td>{r.fecha}</td>
                            <td><button aria-label={`Ver solicitud ${r.id}`} className="sec-icon-button" onClick={() => openAuditModal(r)} type="button"><Icon name="eye" size={17} /></button></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}

        {module === "agenda_entregas" && (
          <>
            <div className="sec-header-row">
              <div>
                <h1>Agenda de Retiro y Entrega Física</h1>
                <p>Registre la entrega en ventanilla cuando el graduando presente su cédula vigente.</p>
              </div>
            </div>

            <section className="sec-card">
              <div className="sec-card-head">
                <h2>Diplomas Programados y Entregados ({deliveryQueue.length})</h2>
                <input
                  onChange={(e) => setAgendaSearch(e.target.value)}
                  placeholder="Filtrar por código, cédula o graduando..."
                  style={{ border: "1px solid #d1c7de", borderRadius: 6, height: 34, padding: "0 10px", width: 270 }}
                  value={agendaSearch}
                />
              </div>
              {deliveryQueue.length === 0 ? (
                <div style={{ padding: 28, textAlign: "center", color: "#6c5f7c", fontSize: 12.5 }}>
                  No hay diplomas programados que coincidan con la búsqueda.
                </div>
              ) : (
                <table className="sec-table">
                  <thead>
                    <tr>
                      <th>Expediente</th>
                      <th>Graduando</th>
                      <th>Título</th>
                      <th>Fecha Retiro</th>
                      <th>Ventanilla</th>
                      <th>Estado</th>
                      <th>Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deliveryQueue.map((r) => {
                      const st = formatRequestStatus(r.estado);
                      return (
                        <tr key={r.id}>
                          <td><strong>{r.id}</strong></td>
                          <td>
                            <strong>{r.nombreDiploma}</strong>
                            <div style={{ color: "#6c5f7c", fontSize: 11 }}>{r.cedula}</div>
                          </td>
                          <td>{r.titulo}</td>
                          <td><strong>{r.fechaEntrega || "Confirmada"}</strong></td>
                          <td>{r.lugarEntrega || `Sede ${r.centro}`}</td>
                          <td><span className={`pill ${st.css}`}>{st.text}</span></td>
                          <td>
                            <div style={{ display: "flex", gap: 6 }}>
                              {r.estado !== "Entregada" && (
                                <button
                                  className="sec-btn-success"
                                  onClick={() => handleMarkPhysicalDelivery(r)}
                                  style={{ minHeight: 28, fontSize: 11, padding: "0 10px" }}
                                  type="button"
                                >
                                  <Icon name="check" size={12} /> Marcar entregado
                                </button>
                              )}
                              <button
                                className="sec-btn-secondary"
                                onClick={() => downloadDeliveryActPdf(r)}
                                style={{ minHeight: 28, fontSize: 11, padding: "0 10px" }}
                                type="button"
                              >
                                <Icon name="download" size={12} /> Acta
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </section>
          </>
        )}

        {module === "normativa" && (
          <>
            <div className="sec-header-row">
              <div>
                <h1>Normativa Curricular de Graduación UTP</h1>
                <p>Parámetros reglamentarios validados automáticamente en la auditoría de Secretaría General.</p>
              </div>
            </div>

            <section className="sec-card">
              <table className="sec-table">
                <thead>
                  <tr>
                    <th>Nivel Académico</th>
                    <th>Créditos Exigidos</th>
                    <th>Índice Mínimo</th>
                    <th>Inglés CEL</th>
                    <th>Servicio Social</th>
                    <th>Arancel</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Técnico en Ingeniería (Salida Intermedia)</strong></td>
                    <td>105 créditos (I a III año)</td>
                    <td>1.00</td>
                    <td>No excluyente</td>
                    <td>30 horas</td>
                    <td>B/. 73.00</td>
                  </tr>
                  <tr>
                    <td><strong>Licenciatura (4 años)</strong></td>
                    <td>148 créditos aprobados</td>
                    <td>1.00</td>
                    <td>Certificación CEL obligatoria</td>
                    <td>60 horas</td>
                    <td>B/. 73.00 (Exonerado Honor)</td>
                  </tr>
                  <tr>
                    <td><strong>Ingeniería (5 años)</strong></td>
                    <td>178 créditos + Opción Graduación</td>
                    <td>1.00</td>
                    <td>Certificación CEL obligatoria</td>
                    <td>60 horas</td>
                    <td>B/. 73.00 (Exonerado Honor)</td>
                  </tr>
                </tbody>
              </table>
            </section>
          </>
        )}
      </main>

      {selected && (
        <div className="sec-modal-backdrop" onClick={closeAuditModal}>
          <div className="sec-modal" onClick={(e) => e.stopPropagation()}>
            <div className="sec-modal-head">
              <div>
                <h3>Detalle de Solicitud</h3>
                <span className="sec-modal-subtitle">Expediente {selected.id} · {selected.fecha} · Sede {selected.centro}</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span className={`sec-lock-chip ${financeUnlocked ? "ok" : "locked"}`}>
                  <Icon name={financeUnlocked ? "check" : "lock"} size={12} />
                  {financeUnlocked ? `Aval SIPAF (${selected.arancelRecibo})` : "Candado SIPAF activo"}
                </span>
                <button
                  aria-label="Cerrar detalle"
                  className="sec-modal-close"
                  onClick={closeAuditModal}
                  type="button"
                >
                  <Icon name="x" size={16} />
                </button>
              </div>
            </div>

            <div className="sec-modal-body">
              {modalHint && (
                <div className="sec-inline-hint">
                  <Icon name="alert" size={14} />
                  <span>{modalHint}</span>
                </div>
              )}

              <div className="sec-student-summary">
                <span className="sec-summary-avatar"><Icon name="user" size={24} /></span>
                <div><strong>{selected.nombreDiploma}</strong><span>Solicitud de Diploma · {selected.cedula}</span></div>
                <span className={`pill ${formatRequestStatus(selected.estado).css}`}>{formatRequestStatus(selected.estado).text}</span>
              </div>

              <section className="sec-detail-section">
                <h4><Icon name="user" size={17} /> Datos personales</h4>
                <div className="sec-detail-grid">
                  <div><span>Cédula</span><strong>{selected.cedula}</strong></div>
                  <div><span>Nombres</span><strong>{selected.nombre}</strong></div>
                  <div><span>Apellidos</span><strong>{selected.apellido}</strong></div>
                  <div className="wide"><span>Nombre en el diploma</span><strong>{selected.nombreDiploma}</strong></div>
                  <div><span>Matrícula</span><strong>{selected.matricula || "No registrada"}</strong></div>
                  <div><span>Centro regional</span><strong>{selected.centro}</strong></div>
                </div>
              </section>

              <section className="sec-detail-section">
                <h4><Icon name="graduation" size={17} /> Información académica</h4>
                <div className="sec-detail-grid">
                  <div><span>Facultad</span><strong>{selected.facultad}</strong></div>
                  <div><span>Carrera</span><strong>{selected.carrera}</strong></div>
                  <div><span>Tipo de diploma</span><strong>{diplomaLevelLabel(selected.nivel_academico, selected.titulo)}</strong></div>
                  <div><span>Índice académico</span><strong>{selected.indice}</strong></div>
                  <div><span>Créditos aprobados</span><strong>{selected.creditos}</strong></div>
                  <div><span>Residencia</span><strong>{selected.direccion || "No registrada"}</strong></div>
                  <div><span>Servicio social / voluntariado</span><strong>{selected.horasSocial}</strong></div>
                  <div><span>Certificación de inglés</span><strong>{selected.inglesCel}</strong></div>
                  <div><span>Modalidad de graduación</span><strong>{selected.modalidadGraduacion}</strong></div>
                  <div><span>Estado de paz y salvo</span><strong>{selected.pazYSalvo}</strong></div>
                  <div><span>Arancel</span><strong>{selected.arancelMonto} · {selected.arancelRecibo}</strong></div>
                  <div><span>Aval financiero</span><strong>{formatPaymentStatus(selected.pagoEstado).text}</strong></div>
                </div>
              </section>

              <section className="sec-detail-section">
                <h4><Icon name="phone" size={17} /> Información de contacto</h4>
                <div className="sec-detail-grid sec-contact-grid">
                  <div><span>Correo personal</span><strong>{selected.correoSecundario || "No registrado"}</strong></div>
                  <div><span>Correo institucional UTP</span><strong>{selected.correo || "No registrado"}</strong></div>
                  <div><span>Teléfono personal</span><strong>{selected.telefono || "No registrado"}</strong></div>
                  <div><span>Teléfono de familiar</span><strong>{selected.telefonoSecundario || "No registrado"}</strong></div>
                </div>
              </section>

              <section className="sec-detail-section">
                <h4><Icon name="folder" size={17} /> Documentos adjuntos</h4>
                {selected.documentos.length === 0 ? (
                  <div className="sec-empty-documents">No hay documentos registrados en este expediente.</div>
                ) : (
                  <div className="sec-document-grid">
                    {selected.documentos.map((document) => {
                      const preview = documentPreviews[document.documento_id];
                      return (
                        <article className="sec-document-card" key={document.documento_id}>
                          <div className="sec-document-heading">
                            <span className="sec-document-icon"><Icon name="document" size={20} /></span>
                            <div><strong>{document.tipo}</strong><small>{document.observaciones || "Adjunto al expediente"}</small></div>
                            <span className={`pill ${document.estado === "Validado" ? "approved" : "pending"}`}>{document.estado}</span>
                          </div>
                          {document.archivoDisponible ? (
                            <>
                              <button
                                className="sec-btn-secondary sec-document-view"
                                disabled={documentLoadingId === document.documento_id}
                                onClick={() => loadDocumentPreview(document)}
                                type="button"
                              >
                                <Icon name={documentLoadingId === document.documento_id ? "refresh" : "eye"} size={14} />
                                {documentLoadingId === document.documento_id ? "Cargando…" : preview ? "Actualizar vista previa" : "Ver documento"}
                              </button>
                              {preview && (
                                <div className="sec-document-preview">
                                  {preview.contentType.startsWith("image/") ? (
                                    <img alt={document.tipo} src={preview.url} />
                                  ) : (
                                    <iframe title={document.tipo} src={preview.url} />
                                  )}
                                  <a href={preview.url} download={`${selected.id}-${document.tipo.replace(/\s+/g, "-")}`}>
                                    <Icon name="download" size={13} /> Descargar
                                  </a>
                                </div>
                              )}
                            </>
                          ) : (
                            <p className="sec-document-unavailable">
                              {selected.capituloHonor && document.tipo.toLowerCase().includes("pago")
                                ? "Exoneración de arancel aplicada; no requiere comprobante."
                                : "El archivo no está disponible en el almacenamiento digital."}
                            </p>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              <section className="sec-detail-section">
                <h4><Icon name="check" size={17} /> Lista de cotejo para el dictamen</h4>
                <p className="sec-checklist-intro">Marque cada requisito después de contrastarlo con el expediente académico y sus adjuntos.</p>
              </section>

              <div className="checklist-grid">
                <label className="check-item">
                  <input checked={chkPlan} onChange={(e) => { setChkPlan(e.target.checked); setModalHint(""); }} type="checkbox" />
                  <span>Plan de estudios y créditos completos</span>
                </label>
                <label className="check-item">
                  <input checked={chkIngles} onChange={(e) => { setChkIngles(e.target.checked); setModalHint(""); }} type="checkbox" />
                  <span>Requisito de Inglés CEL conforme</span>
                </label>
                <label className="check-item">
                  <input checked={chkSocial} onChange={(e) => { setChkSocial(e.target.checked); setModalHint(""); }} type="checkbox" />
                  <span>Horas de Servicio Social cumplidas</span>
                </label>
                <label className="check-item">
                  <input checked={chkPazSalvo} onChange={(e) => { setChkPazSalvo(e.target.checked); setModalHint(""); }} type="checkbox" />
                  <span>Paz y Salvo integral verificado</span>
                </label>
              </div>

              <div className="delivery-box">
                <div className="delivery-inputs">
                  <div className="sec-field" style={{ marginBottom: 0 }}>
                    <label>Fecha programada de retiro *</label>
                    <input
                      onChange={(e) => { setFechaEntregaIso(e.target.value); setModalHint(""); }}
                      type="date"
                      value={fechaEntregaIso}
                    />
                  </div>
                  <div className="sec-field" style={{ marginBottom: 0 }}>
                    <label>Ventanilla / Sede de entrega *</label>
                    <input
                      onChange={(e) => { setLugarEntrega(e.target.value); setModalHint(""); }}
                      placeholder="Ventanilla de Secretaría Académica"
                      value={lugarEntrega}
                    />
                  </div>
                </div>
              </div>

              <div className="sec-field" style={{ marginBottom: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
                  <label>Mensaje para el estudiante (obligatorio al observar o rechazar)</label>
                  <div className="sec-quick-chips">
                    {[
                      "Verificar ortografía de nombre en diploma",
                      "Adjuntar certificación CEL vigente",
                      "Presentar cédula vigente en ventanilla",
                    ].map((preset) => (
                      <button
                        className="sec-chip-preset"
                        key={preset}
                        onClick={() => { setMensajeEst(preset); setModalHint(""); }}
                        type="button"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  onChange={(e) => { setMensajeEst(e.target.value); setModalHint(""); }}
                  placeholder="Opcional al aprobar · Ej. Presentar cédula original vigente al momento del retiro..."
                  rows={2}
                  value={mensajeEst}
                />
              </div>
            </div>

            <div className="sec-modal-foot">
              <button className="sec-btn-secondary" onClick={closeAuditModal} type="button">
                Cerrar
              </button>
              <button
                className="sec-btn-danger"
                disabled={saving}
                onClick={() => submitAuditDecision("Rechazada")}
                type="button"
              >
                Rechazar
              </button>
              <button
                className="sec-btn-warning"
                disabled={saving}
                onClick={() => submitAuditDecision("Requiere correccion")}
                type="button"
              >
                Solicitar subsanación
              </button>
              <button
                className="sec-btn-success"
                disabled={saving || !financeUnlocked}
                onClick={() => submitAuditDecision("Aprobada")}
                title={!financeUnlocked ? "Requiere aval previo de SIPAF Finanzas" : ""}
                type="button"
              >
                <Icon name="check" size={14} /> Aprobar y Emitir Orden
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SisegSecretariaApp />
  </StrictMode>
);
