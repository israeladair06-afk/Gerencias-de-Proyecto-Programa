import { StrictMode, useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import graduationCapImage from "../assets/graduation-cap-illustration.jpeg";
import utpCampusHero from "../assets/utp-campus-hero.jpeg";
import utpLogo from "../assets/utp-logo.png";
import { openInstitutionalPdf } from "../shared/pdfGenerator";
import {
  formatPaymentStatus,
  formatRequestStatus,
  type DiplomaRequestItem,
  type StudentProfileData,
} from "../shared/types";
import { Icon, logoutServerSession, NotificationBell, ToastBanner, useLiveUpdates } from "../shared/ui";
import "./estudiante.css";

type StudentView =
  | "inicio"
  | "solicitud_titulo"
  | "estado_diploma"
  | "constancia_matricula"
  | "estado_cuenta";

type StudentSession = {
  usuario_id: number;
  cedula: string;
  nombre: string;
  correo: string;
  profile: StudentProfileData;
};

const MAX_APPLICATION_FILE_SIZE = 5 * 1024 * 1024;
type StudentSpriteName = "cap" | "home" | "document" | "user" | "plus" | "clipboard" | "check" | "list" | "card" | "shield";

function StudentSpriteIcon({
  name,
  className = "",
}: {
  name: StudentSpriteName;
  className?: string;
}) {
  return <span aria-hidden="true" className={`utp-sprite utp-sprite-${name} ${className}`.trim()} />;
}

function applicationFileError(file: File): string | null {
  const extension = file.name.toLowerCase().split(".").pop();
  const allowed =
    (file.type === "application/pdf" && extension === "pdf") ||
    (file.type === "image/jpeg" && (extension === "jpg" || extension === "jpeg")) ||
    (file.type === "image/png" && extension === "png");
  if (!allowed) return "El archivo debe ser PDF, JPG o PNG.";
  if (file.size > MAX_APPLICATION_FILE_SIZE) return "El archivo no puede superar los 5 MB.";
  return null;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("No se pudo leer el archivo seleccionado."));
        return;
      }
      resolve(reader.result.slice(reader.result.indexOf(",") + 1));
    };
    reader.onerror = () => reject(new Error("No se pudo leer el archivo seleccionado."));
    reader.readAsDataURL(file);
  });
}

function StudentPortalApp() {
  const [session, setSession] = useState<StudentSession | null>(null);

  // Login states
  const [cedulaInput, setCedulaInput] = useState("3-749-2120");
  const [passwordInput, setPasswordInput] = useState("123456");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [recoveryNotice, setRecoveryNotice] = useState(false);
  const [labOpen, setLabOpen] = useState(false);
  const [testStudents, setTestStudents] = useState<StudentProfileData[]>([]);
  const [genScenario, setGenScenario] = useState("aleatorio");
  const [generating, setGenerating] = useState(false);

  // Portal navigation & live data
  const [view, setView] = useState<StudentView>("inicio");
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [requests, setRequests] = useState<DiplomaRequestItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [refreshTick, setRefreshTick] = useState(0);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "warning" | "error" } | null>(null);
  const [expandedNoticeId, setExpandedNoticeId] = useState<string | null>(null);

  // Diploma application form
  const [nivelTitulo, setNivelTitulo] = useState<"tecnico" | "licenciatura" | "ingenieria">("tecnico");
  const [nombreDiploma, setNombreDiploma] = useState("");
  const [correoSecundario, setCorreoSecundario] = useState("");
  const [telefono, setTelefono] = useState("");
  const [telefonoSecundario, setTelefonoSecundario] = useState("");
  const [documentoPago, setDocumentoPago] = useState<File | null>(null);
  const [documentoPazSalvo, setDocumentoPazSalvo] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Subsanación (correction) modal
  const [editingReq, setEditingReq] = useState<DiplomaRequestItem | null>(null);
  const [editNombreDiploma, setEditNombreDiploma] = useState("");
  const [editModalidad, setEditModalidad] = useState("");
  const [editRecibo, setEditRecibo] = useState("");
  const [editNota, setEditNota] = useState("");
  const [savingCorrection, setSavingCorrection] = useState(false);

  const loadTestProfiles = () => {
    fetch("/api/db/perfiles")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && Array.isArray(d.estudiantes)) {
          setTestStudents(d.estudiantes);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadTestProfiles();
  }, []);

  const syncStudentData = (cedula: string) => {
    fetch(`/api/db/solicitudes?cedula=${encodeURIComponent(cedula)}`, {
      headers: { "x-user-role": "Estudiante" },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && Array.isArray(d.solicitudes)) {
          setRequests(d.solicitudes);
        }
      })
      .catch(() => {});

    fetch(`/api/db/perfil-estudiante?cedula=${encodeURIComponent(cedula)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && d.profile) {
          setSession((prev) => {
            if (!prev) return prev;
            const updated = { ...prev, profile: d.profile };
            return updated;
          });
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (!session) return;
    setNombreDiploma(`${session.profile.nombres} ${session.profile.apellidos}`.toUpperCase());
    setCorreoSecundario(session.profile.correo_secundario || "");
    setTelefono(session.profile.telefono || "");
    setTelefonoSecundario(session.profile.telefono_secundario || "");
    if (session.profile.habilitado_ingenieria && session.profile.creditos_aprobados >= 178) {
      setNivelTitulo("ingenieria");
    } else if (session.profile.habilitado_licenciatura && session.profile.creditos_aprobados >= 148) {
      setNivelTitulo("licenciatura");
    } else {
      setNivelTitulo("tecnico");
    }
  }, [session?.cedula]);

  useLiveUpdates(Boolean(session), "Estudiante", session?.usuario_id, () => {
    if (!session) return;
    syncStudentData(session.profile.cedula);
    setRefreshTick((tick) => tick + 1);
  }, () => {
    setSession(null);
    setRequests([]);
    setView("inicio");
  });

  const navigate = (nextView: StudentView) => {
    setView(nextView);
    setAccountMenuOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setLoginError("");
    try {
      const res = await fetch("/api/db/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cedula: cedulaInput,
          password: passwordInput,
          expectedRole: "Estudiante",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok || !data.studentProfile) {
        setLoginError(data.error || "No fue posible autenticar en el Sitio de Matrícula Estudiantil.");
        return;
      }
      const nextSession: StudentSession = {
        usuario_id: data.user.usuario_id,
        cedula: data.studentProfile.cedula,
        nombre: data.user.nombre,
        correo: data.user.correo,
        profile: data.studentProfile,
      };
      setSession(nextSession);
      setView("inicio");
    } catch {
      setLoginError("Error de conexión con el servidor PostgreSQL.");
    }
  };

  const handleGenerateRandom = async () => {
    setGenerating(true);
    try {
      const res = await fetch("/api/db/generar-aleatorio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ escenario: genScenario }),
      });
      const data = await res.json();
      if (data?.ok && data.estudiante) {
        loadTestProfiles();
        setCedulaInput(data.estudiante.cedula);
        setPasswordInput("123456");
        setToast({
          msg: `Perfil creado: ${data.estudiante.nombres} ${data.estudiante.apellidos} (${data.estudiante.cedula})`,
          type: "success",
        });
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleLogout = async () => {
    await logoutServerSession("Estudiante");
    setSession(null);
    setRequests([]);
    setView("inicio");
  };

  if (!session) {
    return (
      <div className="login-page">
        {toast && <ToastBanner message={toast.msg} onClose={() => setToast(null)} type={toast.type} />}
        <header className="login-topbar">
          <div className="login-topbar-inner">
            <a className="login-brand" href="/" title="Directorio de Sistemas UTP">
              <img alt="Logo UTP" src={utpLogo} />
              <span className="login-university-name">Universidad Tecnológica<br />de Panamá</span>
              <span className="login-brand-divider" />
              <StudentSpriteIcon className="login-brand-icon" name="cap" />
              <span className="login-product-name">
                <strong>Diploma UTP</strong>
                <small>Solicitud de Diplomas en Línea</small>
              </span>
            </a>
            <a className="hub-back-link" href="/">
              Inicio UTP <Icon name="external" size={13} />
            </a>
          </div>
        </header>

        <main className="login-content">
          <section className="login-welcome">
            <p>PORTAL ESTUDIANTIL UTP</p>
            <h1>Bienvenido a <strong>Diploma UTP</strong></h1>
            <span>Ingresa para gestionar tu solicitud de diploma en línea.</span>
          </section>

          <div className="login-layout">
            <section className="login-card">
              <h2>Iniciar sesión</h2>
              <p className="login-card-intro">Introduzca su cédula y clave para ingresar al portal de estudiantes.</p>
              <form onSubmit={handleLogin}>
                {loginError && (
                  <div className="login-error-alert">
                    <Icon name="alert" size={14} />
                    <span>{loginError}</span>
                  </div>
                )}
                <div className="login-field">
                  <label htmlFor="est-cedula">Cédula</label>
                  <div className="login-input-wrap">
                    <span className="input-icon">
                      <Icon name="user" size={14} />
                    </span>
                    <input
                      id="est-cedula"
                      onChange={(e) => setCedulaInput(e.target.value)}
                      placeholder="Ej. 3-749-2120"
                      required
                      value={cedulaInput}
                    />
                  </div>
                </div>

                <div className="login-field">
                  <label htmlFor="est-pass">Contraseña</label>
                  <div className="login-input-wrap">
                    <span className="input-icon">
                      <Icon name="key" size={14} />
                    </span>
                    <input
                      id="est-pass"
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="Contraseña institucional"
                      required
                      type={showPassword ? "text" : "password"}
                      value={passwordInput}
                    />
                  </div>
                </div>

                <label className="show-password">
                  <input
                    checked={showPassword}
                    onChange={(e) => setShowPassword(e.target.checked)}
                    type="checkbox"
                  />
                  <Icon name={showPassword ? "eyeOff" : "eye"} size={13} />
                  <span>Mostrar contraseña</span>
                </label>

                <div className="login-actions">
                  <button className="primary-btn" type="submit">
                    Iniciar sesión
                  </button>
                  <span className="arancel-hint">
                    Arancel de diploma: <strong>B/. 73.00</strong> (Exonerado Sigma Lambda)
                  </span>
                </div>
              </form>
            </section>

            <aside className="recovery-card">
              <h2>¿Olvidó su contraseña?</h2>
              <div aria-hidden="true" className="recovery-illustration">
                <Icon name="help" size={32} />
              </div>
              <p>Restablezca su clave institucional mediante soporte estudiantil DITIC.</p>
              <button onClick={() => setRecoveryNotice((v) => !v)} type="button">
                {recoveryNotice ? "Ocultar ayuda" : "Recuperar acceso"}
              </button>
              {recoveryNotice && (
                <div className="recovery-notice">
                  Escriba a <strong>soporte@utp.ac.pa</strong> indicando su cédula y matrícula.
                </div>
              )}
            </aside>
          </div>

          <section aria-label="Simulador de cuentas estudiantiles" className="lab-drawer">
            <button
              className="lab-drawer-toggle"
              onClick={() => setLabOpen((v) => !v)}
              type="button"
            >
              <span>
                <Icon name="sliders" size={13} /> Modo Laboratorio: Cuentas de prueba en PostgreSQL ({testStudents.length})
              </span>
              <span>{labOpen ? "Ocultar ▴" : "Desplegar ▾"}</span>
            </button>

            {labOpen && (
              <div className="sim-bar">
                <div className="sim-bar-group">
                  <label htmlFor="sim-student-select">Seleccionar estudiante registrado (clave: 123456):</label>
                  <select
                    id="sim-student-select"
                    onChange={(e) => {
                      setCedulaInput(e.target.value);
                      setPasswordInput("123456");
                      setLoginError("");
                    }}
                    value={cedulaInput}
                  >
                    {testStudents.map((st) => (
                      <option key={st.cedula} value={st.cedula}>
                        {st.nombres} {st.apellidos} ({st.cedula}) — {st.sede} · {st.creditos_aprobados}/{st.creditos_totales} cr.
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sim-bar-group">
                  <label htmlFor="sim-gen-select">Insertar nuevo perfil sintético en BD:</label>
                  <div className="sim-bar-inline">
                    <select
                      id="sim-gen-select"
                      onChange={(e) => setGenScenario(e.target.value)}
                      value={genScenario}
                    >
                      <option value="aleatorio">Perfil aleatorio</option>
                      <option value="licenciatura_completa">Cumple Licenciatura (148 cr.)</option>
                      <option value="ingenieria_completa">Cumple Ingeniería (178 cr.)</option>
                      <option value="incompleto">Con requisitos pendientes</option>
                    </select>
                    <button
                      className="primary-btn"
                      disabled={generating}
                      onClick={handleGenerateRandom}
                      type="button"
                    >
                      {generating ? "Creando..." : "+ Crear"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>

          <footer className="login-footer">
            <span>Universidad Tecnológica de Panamá — Portal Estudiantil</span>
            <a href="mailto:soporte@utp.ac.pa">Soporte DITIC</a>
            <span>© {new Date().getFullYear()} UTP</span>
          </footer>
        </main>
      </div>
    );
  }

  const p = session.profile;
  const totalHoras = (p.horas_servicio_social || 0) + (p.horas_voluntariado || 0);

  // Priorizar en Inicio una sola barra compacta con el trámite más relevante (observado > aprobado > activo)
  const highlightedRequest =
    requests.find((r) => r.estado === "Requiere correccion" || r.pagoEstado === "Rechazado") ||
    requests.find((r) => r.estado === "Aprobada" || r.estado === "Confirmado") ||
    requests[0] ||
    null;

  const latestRequest = requests[0] || null;
  const completedCreditPercent = p.creditos_totales > 0
    ? Math.min(100, Math.round((p.creditos_aprobados / p.creditos_totales) * 100))
    : 0;
  const currentDiplomaStep = !highlightedRequest
    ? 0
    : highlightedRequest.estado === "Entregada"
      ? 4
      : highlightedRequest.estado === "Aprobada" || highlightedRequest.estado === "Confirmado"
        ? 3
        : highlightedRequest.pagoEstado === "Confirmado"
          ? 2
          : 1;

  const tituloNombreMap = {
    tecnico: "Técnico en Ingeniería con especialización en Desarrollo de Software",
    licenciatura: "Licenciatura en Desarrollo y Gestión de Software",
    ingenieria: "Ingeniería de Software",
  };

  const evaluateLevel = (lvl: "tecnico" | "licenciatura" | "ingenieria") => {
    const minCr = lvl === "tecnico" ? 105 : lvl === "licenciatura" ? 148 : 178;
    const okCr =
      lvl === "tecnico"
        ? p.habilitado_tecnico || p.creditos_aprobados >= 105
        : lvl === "licenciatura"
          ? p.habilitado_licenciatura && p.creditos_aprobados >= 148
          : p.habilitado_ingenieria && p.creditos_aprobados >= 178;
    const okIdx = Number(p.indice_academico) >= 1.0;
    const okIng = lvl === "tecnico" ? true : Boolean(p.ingles_cel);
    const okSoc = lvl === "tecnico" ? (p.horas_servicio_social || 0) >= 30 : (p.horas_servicio_social || 0) >= 60;
    return { minCr, okCr, okIdx, okIng, okSoc, ready: okCr && okIdx && okIng && okSoc };
  };

  const currentEval = evaluateLevel(nivelTitulo);
  const existingForLevel = requests.find(
    (r) => r.nivel_academico === nivelTitulo && r.estado !== "Rechazada"
  );
  const canSubmit = currentEval.ready && !existingForLevel;

  const handleCreateDiplomaRequest = async (e: FormEvent) => {
    e.preventDefault();
    if ((!documentoPago && !p.capitulo_honor) || !documentoPazSalvo) {
      setToast({ msg: "Adjunte el comprobante de pago y el Paz y Salvo para continuar.", type: "error" });
      return;
    }
    if (!currentEval.ready) {
      setToast({ msg: "Complete primero los requisitos curriculares de este nivel.", type: "error" });
      return;
    }
    if (existingForLevel) {
      setToast({ msg: `Ya mantiene el trámite ${existingForLevel.id} para este nivel.`, type: "warning" });
      return;
    }
    setSubmitting(true);
    try {
      const effectiveRecibo = p.capitulo_honor ? "EXONERADO-HONOR" : "BNC-2026-08410";
      const documentos: { tipo: string; nombre: string; contenido: string }[] = [];
      if (documentoPago) {
        documentos.push({
          tipo: "pago",
          nombre: documentoPago.name,
          contenido: await fileToBase64(documentoPago),
        });
      }
      if (documentoPazSalvo) {
        documentos.push({
          tipo: "pazSalvo",
          nombre: documentoPazSalvo.name,
          contenido: await fileToBase64(documentoPazSalvo),
        });
      }
      const res = await fetch("/api/db/solicitudes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cedula: p.cedula,
          titulo: tituloNombreMap[nivelTitulo],
          nivel_academico: nivelTitulo,
          enfoque_solicitud: nivelTitulo === "tecnico" ? "intermedio" : "final",
          recibo_pago: effectiveRecibo,
          nombreDiploma: nombreDiploma.trim() || `${p.nombres} ${p.apellidos}`.toUpperCase(),
          correo_secundario: correoSecundario.trim(),
          telefono: telefono.trim(),
          telefono_secundario: telefonoSecundario.trim(),
          documentos,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        setDocumentoPago(null);
        setDocumentoPazSalvo(null);
        syncStudentData(p.cedula);
        setRefreshTick((t) => t + 1);
        setToast({
          msg: `Solicitud ${data.numero_solicitud} registrada.`,
          type: "success",
        });
        setView("estado_diploma");
      } else {
        setToast({ msg: data?.error || "Error al registrar la solicitud.", type: "error" });
      }
    } catch {
      setToast({ msg: "No se pudo enviar la solicitud. Verifique su conexión e inténtelo de nuevo.", type: "error" });
    } finally {
      setSubmitting(false);
    }
  };

  const openCorrectionModal = (req: DiplomaRequestItem) => {
    setEditingReq(req);
    setEditNombreDiploma(req.nombreDiploma);
    setEditModalidad(req.modalidadGraduacion || "Práctica Profesional");
    setEditRecibo(req.arancelRecibo);
    setEditNota("");
  };

  const handleSendCorrection = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingReq) return;
    setSavingCorrection(true);
    try {
      const res = await fetch("/api/db/solicitudes/subsanar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingReq.id,
          nombreDiploma: editNombreDiploma.trim(),
          modalidad_graduacion: editModalidad,
          recibo_pago: editRecibo.trim(),
          observaciones: editNota.trim() || "Datos verificados y subsanados por el estudiante.",
        }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        setEditingReq(null);
        syncStudentData(p.cedula);
        setRefreshTick((t) => t + 1);
        setToast({
          msg: `Trámite ${editingReq.id} subsanado y reenviado a revisión.`,
          type: "success",
        });
      } else {
        setToast({ msg: data?.error || "No se pudo reenviar la corrección.", type: "error" });
      }
    } finally {
      setSavingCorrection(false);
    }
  };

  const downloadConstanciaMatricula = () => {
    openInstitutionalPdf({
      documentTitle: "Constancia Oficial de Matrícula — Periodo II-2026",
      subtitle: `Secretaría Académica · Centro Regional de ${p.sede}`,
      code: `MAT-2026-${p.cedula}`,
      issueDate: new Date().toLocaleDateString("es-PA"),
      statusText: "ESTUDIANTE ACTIVO",
      statusTone: "approved",
      accentColor: "#226a94",
      introText:
        "La Universidad Tecnológica de Panamá certifica por este medio que el(la) estudiante descrito(a) a continuación mantiene matrícula oficial activa durante el Segundo Semestre Académico 2026:",
      fields: [
        { label: "Estudiante", value: `${p.nombres} ${p.apellidos}` },
        { label: "Cédula / Matrícula", value: `${p.cedula} · ${p.matricula}` },
        { label: "Facultad", value: p.facultad, fullWidth: true },
        { label: "Carrera / Plan", value: `${p.carrera} (${p.plan_estudio})`, fullWidth: true },
        { label: "Centro Regional / Sede", value: p.sede },
        { label: "Año de Estudio / Turno", value: `${p.ano_estudio}.º Año · ${p.turno}` },
        { label: "Créditos Aprobados", value: `${p.creditos_aprobados} de ${p.creditos_totales} créditos` },
        { label: "Índice Académico", value: Number(p.indice_academico).toFixed(2) },
      ],
      highlightBox: {
        title: "Validez Electrónica Institucional",
        lines: [
          `Servicio Social Universitario acumulado: ${p.horas_servicio_social} h Servicio Social + ${p.horas_voluntariado} h Voluntariado (${totalHoras} h totales).`,
          "Documento generado desde el Portal Estudiantil Matrícula UTP.",
        ],
      },
    });
  };

  const downloadDiplomaPdf = (req: DiplomaRequestItem) => {
    const isApproved = req.estado === "Aprobada" || req.estado === "Entregada" || req.estado === "Confirmado";
    openInstitutionalPdf({
      documentTitle: isApproved ? "Orden Oficial de Retiro de Diploma" : "Comprobante de Solicitud de Diploma",
      subtitle: "Secretaría General — Sección de Títulos y Diplomas",
      code: req.id,
      issueDate: req.fecha,
      statusText: formatRequestStatus(req.estado).text,
      statusTone: isApproved ? "approved" : "pending",
      accentColor: isApproved ? "#1e6f42" : "#5a2d82",
      introText: isApproved
        ? "La Secretaría General de la Universidad Tecnológica de Panamá notifica que la revisión académica y financiera de su expediente ha concluido satisfactoriamente y autoriza el retiro oficial del diploma."
        : "Constancia oficial de recepción de solicitud de diploma registrada por el estudiante para verificación financiera (SIPAF) y académica (SISEG).",
      fields: [
        { label: "N.º de Solicitud", value: req.id },
        { label: "Fecha de Registro", value: req.fecha },
        { label: "Nombre en el Diploma", value: req.nombreDiploma, fullWidth: true },
        { label: "Cédula de Identidad", value: req.cedula },
        { label: "Centro Regional", value: req.centro },
        { label: "Título Solicitado", value: req.titulo, fullWidth: true },
        { label: "Opción de Graduación", value: req.modalidadGraduacion },
        { label: "Recibo / Arancel", value: `${req.arancelRecibo} — B/. ${Number(req.pagoMonto).toFixed(2)}` },
        { label: "Estado Financiero (SIPAF)", value: formatPaymentStatus(req.pagoEstado).text },
        { label: "Estado Académico (SISEG)", value: formatRequestStatus(req.estado).text },
      ],
      highlightBox: isApproved
        ? {
            title: "Instrucciones de Entrega Autorizadas por Secretaría General",
            lines: [
              `Autorizado por: ${req.aprobadoPor || "Secretaría General UTP"}`,
              `Fecha programada de retiro: ${req.fechaEntrega || "Por confirmar en ventanilla"}`,
              `Lugar de entrega: ${req.lugarEntrega || `Secretaría Académica — Sede ${req.centro}`}`,
              `Mensaje al graduando: ${req.observaciones || "Presentar cédula original vigente al momento de retirar su diploma."}`,
            ],
          }
        : undefined,
    });
  };

  const renderCompactStatusStrip = (req: DiplomaRequestItem) => {
    const needsFix = req.estado === "Requiere correccion" || req.pagoEstado === "Rechazado";
    const isApproved = req.estado === "Aprobada" || req.estado === "Confirmado";
    const isDelivered = req.estado === "Entregada";
    const isExpanded = expandedNoticeId === req.id;

    const tone = needsFix ? "warn" : isApproved || isDelivered ? "ok" : "info";
    const summaryText = needsFix
      ? `Observación pendiente: ${req.pagoEstado === "Rechazado" ? req.pagoObservaciones || "Revisar recibo de pago" : req.observaciones || "Revisar datos del expediente"}`
      : isDelivered
        ? "Diploma registrado como entregado en ventanilla."
        : isApproved
          ? `Orden de Retiro emitida · Entrega: ${req.fechaEntrega || "Confirmada"}`
          : req.pagoEstado === "Confirmado"
            ? "Pago validado en SIPAF · En revisión curricular SISEG"
            : "En validación bancaria SIPAF Finanzas";

    return (
      <div className={`compact-strip ${tone}`}>
        <div className="compact-strip-main">
          <span className="strip-dot" />
          <strong className="strip-code">{req.id}</strong>
          <span className="strip-sep">·</span>
          <span className="strip-text">{summaryText}</span>

          <div className="compact-strip-actions">
            {needsFix && (
              <button className="strip-btn primary" onClick={() => openCorrectionModal(req)} type="button">
                <Icon name="edit" size={12} /> Subsanar
              </button>
            )}
            {(isApproved || isDelivered) && (
              <button className="strip-btn primary" onClick={() => downloadDiplomaPdf(req)} type="button">
                <Icon name="download" size={12} /> Orden PDF
              </button>
            )}
            {(isApproved || needsFix) && (
              <button
                className="strip-btn ghost"
                onClick={() => setExpandedNoticeId(isExpanded ? null : req.id)}
                type="button"
              >
                {isExpanded ? "Menos ▴" : "Detalle ▾"}
              </button>
            )}
            <button className="strip-btn ghost" onClick={() => navigate("estado_diploma")} type="button">
              Ver trámite →
            </button>
          </div>
        </div>

        {isExpanded && (
          <div className="compact-strip-detail">
            <span><strong>Título:</strong> {req.titulo}</span>
            {req.aprobadoPor && <span><strong>Autorizado por:</strong> {req.aprobadoPor}</span>}
            {req.lugarEntrega && <span><strong>Lugar:</strong> {req.lugarEntrega}</span>}
            {req.observaciones && <span><strong>Nota:</strong> {req.observaciones}</span>}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="student-site">
      {toast && <ToastBanner message={toast.msg} onClose={() => setToast(null)} type={toast.type} />}

      <header className="student-topbar">
        <a className="student-brand" href="/" title="Directorio de Sistemas UTP">
          <img alt="Logo UTP" className="student-brand-seal" src={utpLogo} />
          <span className="student-university-name">Universidad Tecnológica<br />de Panamá</span>
          <span className="student-brand-divider" />
          <Icon name="graduation" size={32} />
          <span className="student-product-name">
            <strong>Diploma UTP</strong>
            <small>Solicitud de Diplomas en Línea</small>
          </span>
        </a>

        <nav aria-label="Navegación principal" className="student-nav">
          <button className={view === "inicio" ? "active" : ""} onClick={() => navigate("inicio")} type="button">
            <StudentSpriteIcon name="home" /> Home
          </button>
          <button
            className={view === "solicitud_titulo" ? "active" : ""}
            onClick={() => navigate("solicitud_titulo")}
            type="button"
          >
            <StudentSpriteIcon name="document" /> Solicitud
          </button>
          <NotificationBell
            role="Estudiante"
            onUnreadChange={setUnreadCount}
            refreshKey={refreshTick}
            usuarioId={session.usuario_id}
          />
          <div className="student-account-menu">
            <button
              aria-expanded={accountMenuOpen}
              className="student-account"
              onClick={() => setAccountMenuOpen((open) => !open)}
              type="button"
            >
              <StudentSpriteIcon name="user" />
              <span>Estudiante</span>
              <span aria-hidden="true">⌄</span>
            </button>
            {accountMenuOpen && (
              <div className="student-account-dropdown">
                <button onClick={() => navigate("estado_diploma")} type="button">Estado de solicitud</button>
                <button onClick={() => navigate("constancia_matricula")} type="button">Constancia de matrícula</button>
                <button onClick={() => navigate("estado_cuenta")} type="button">Estado de cuenta</button>
                <button onClick={handleLogout} type="button">Cerrar sesión</button>
              </div>
            )}
          </div>
        </nav>
      </header>

      <main className="student-workspace">
        {view !== "inicio" && (
          <div className="student-return-row">
            <button className="student-return-button" onClick={() => navigate("inicio")} type="button">
              <Icon name="chevronRight" size={15} /> Volver al inicio
            </button>
          </div>
        )}

        {view === "inicio" && (
          <>
            <section className="student-hero">
              <img alt="" aria-hidden="true" className="student-campus-image" src={utpCampusHero} />
              <div className="student-hero-copy">
                <p className="student-eyebrow">PORTAL ESTUDIANTIL UTP</p>
                <h1>Bienvenido a<br /><strong>Diploma UTP</strong></h1>
                <p>Gestiona de forma digital tu solicitud de diploma de manera rápida, segura y sin trámites presenciales.</p>
                <button className="student-cta" onClick={() => navigate("solicitud_titulo")} type="button">
                  <StudentSpriteIcon className="student-cta-plus" name="plus" /> Generar solicitud
                </button>
              </div>
            </section>

            <section aria-label="Resumen estudiantil" className="student-dashboard">
              <div aria-hidden="true" className="student-cap-card">
                <img alt="" className="student-cap-illustration" src={graduationCapImage} />
              </div>

              <section className="student-summary-card">
                <h2><StudentSpriteIcon name="clipboard" /> Estado de mi solicitud</h2>
                {highlightedRequest ? (
                  <div className={`student-request-status ${formatRequestStatus(highlightedRequest.estado).css}`}>
                    <span className="student-status-check"><StudentSpriteIcon name="check" /></span>
                    <div>
                      <strong>{formatRequestStatus(highlightedRequest.estado).text}</strong>
                      <p>{highlightedRequest.id} · {highlightedRequest.titulo}</p>
                    </div>
                    <button className="student-inline-link" onClick={() => navigate("estado_diploma")} type="button">
                      Ver solicitud
                    </button>
                  </div>
                ) : (
                  <div className="student-request-status no-request">
                    <span className="student-status-check"><StudentSpriteIcon name="check" /></span>
                    <div>
                      <strong>No tienes una solicitud activa</strong>
                      <p>Puedes generar una nueva solicitud de diploma.</p>
                    </div>
                  </div>
                )}
              </section>

              <section className="student-requirements-card">
                <h2><StudentSpriteIcon name="list" /> Requisitos de la solicitud</h2>
                <ul>
                  <li><span className="requirement-icon"><StudentSpriteIcon name="card" /></span>Comprobante de pago de la solicitud</li>
                  <li><span className="requirement-icon"><StudentSpriteIcon name="shield" /></span>Paz y Salvo (sin deudas con la UTP)</li>
                  <li><span className="requirement-icon"><StudentSpriteIcon name="document" /></span>Formulario de solicitud (digital)</li>
                </ul>
              </section>
            </section>

            <section aria-label="Información y próximos pasos" className="student-overview-grid">
              <article className="student-academic-card">
                <div className="student-overview-heading">
                  <span className="student-overview-icon"><StudentSpriteIcon name="user" /></span>
                  <div>
                    <h2>Mi perfil académico</h2>
                    <p>Resumen de tu información registrada</p>
                  </div>
                </div>
                <dl className="student-academic-details">
                  <div><dt>Programa</dt><dd>{p.carrera}</dd></div>
                  <div><dt>Centro regional</dt><dd>{p.sede}</dd></div>
                  <div><dt>Matrícula</dt><dd>{p.matricula}</dd></div>
                  <div><dt>Índice académico</dt><dd>{Number(p.indice_academico).toFixed(2)}</dd></div>
                </dl>
                <div className="student-credit-progress">
                  <div>
                    <strong>Avance de créditos</strong>
                    <span>{p.creditos_aprobados} de {p.creditos_totales}</span>
                  </div>
                  <div aria-label={`${completedCreditPercent}% de créditos aprobados`} className="student-credit-track" role="img">
                    <span style={{ width: `${completedCreditPercent}%` }} />
                  </div>
                </div>
              </article>

              <article className="student-route-card">
                <div className="student-overview-heading">
                  <span className="student-overview-icon"><StudentSpriteIcon name="list" /></span>
                  <div>
                    <h2>Ruta de tu solicitud</h2>
                    <p>
                      {highlightedRequest
                        ? `Expediente ${highlightedRequest.id} · ${formatRequestStatus(highlightedRequest.estado).text}`
                        : "Conoce las etapas del trámite de diploma"}
                    </p>
                  </div>
                </div>
                <ol className="student-route-steps">
                  {[
                    "Solicitud",
                    "Finanzas SIPAF",
                    "Secretaría SISEG",
                    "Entrega",
                  ].map((step, index) => (
                    <li
                      className={index < currentDiplomaStep ? "complete" : index === currentDiplomaStep ? "current" : ""}
                      key={step}
                    >
                      <span>{index < currentDiplomaStep ? <StudentSpriteIcon name="check" /> : index + 1}</span>
                      <strong>{step}</strong>
                    </li>
                  ))}
                </ol>
                <p className="student-route-note">
                  {highlightedRequest?.estado === "Requiere correccion" || highlightedRequest?.pagoEstado === "Rechazado"
                    ? "Hay una observación pendiente. Revisa el detalle para corregir y reenviar tu expediente."
                    : highlightedRequest?.estado === "Entregada"
                      ? "El trámite terminó. Conserva tu constancia de entrega."
                      : highlightedRequest?.estado === "Aprobada" || highlightedRequest?.estado === "Confirmado"
                        ? `Tu orden está lista${highlightedRequest.fechaEntrega ? ` para el ${highlightedRequest.fechaEntrega}` : ""}. Revisa el lugar de retiro en el seguimiento.`
                        : highlightedRequest?.pagoEstado === "Confirmado"
                          ? "Finanzas confirmó el aval. Secretaría General continúa con la revisión de documentos y requisitos."
                          : highlightedRequest
                            ? "Tu expediente espera validación financiera antes de pasar a Secretaría General."
                            : "Cuando envíes una solicitud, podrás seguir aquí el avance en cada área."}
                </p>
              </article>
            </section>

            <nav aria-label="Accesos rápidos estudiantiles" className="student-quick-links">
              <span>Accesos rápidos</span>
              <button onClick={() => navigate("estado_diploma")} type="button">
                <StudentSpriteIcon name="clipboard" /> Seguimiento de solicitud
              </button>
              <button onClick={() => navigate("constancia_matricula")} type="button">
                <StudentSpriteIcon name="document" /> Constancia de matrícula
              </button>
              <button onClick={() => navigate("estado_cuenta")} type="button">
                <StudentSpriteIcon name="card" /> Estado de cuenta
              </button>
            </nav>
          </>
        )}

        {view === "solicitud_titulo" && (
          <>
            <div className="student-page-heading">
              <h1><StudentSpriteIcon name="document" /> Solicitud de Diploma</h1>
              <p>Complete el formulario con sus datos personales, académicos y adjunte los comprobantes requeridos.</p>
            </div>

            <div aria-label="Pasos para completar la solicitud" className="student-stepper">
              <div className="current"><span>1</span><strong>Formulario</strong></div>
              <i />
              <div><span>2</span><strong>Documentos</strong></div>
              <i />
              <div><span>3</span><strong>Confirmación</strong></div>
            </div>

            {existingForLevel && (
              <div className="student-existing-request">
                Ya tiene registrada la solicitud <strong>{existingForLevel.id}</strong> para este nivel.
                <button onClick={() => navigate("estado_diploma")} type="button">Ver seguimiento →</button>
              </div>
            )}

            <form className="student-application-form" onSubmit={handleCreateDiplomaRequest}>
              <section className="student-form-section">
                <h2><StudentSpriteIcon name="user" /> Datos personales</h2>
                <div className="student-form-grid">
                  <label className="student-field">
                    <span>Cédula <b>*</b></span>
                    <input readOnly value={p.cedula} />
                  </label>
                  <label className="student-field">
                    <span>Nombres <b>*</b></span>
                    <input readOnly value={p.nombres} />
                  </label>
                  <label className="student-field">
                    <span>Apellidos <b>*</b></span>
                    <input readOnly value={p.apellidos} />
                  </label>
                  <label className="student-field full">
                    <span>Nombre completo a usar en el diploma <b>*</b></span>
                    <input onChange={(e) => setNombreDiploma(e.target.value)} required value={nombreDiploma} />
                  </label>
                </div>
              </section>

              <section className="student-form-section">
                <h2><StudentSpriteIcon name="cap" /> Información académica</h2>
                <div className="student-form-grid">
                  <label className="student-field">
                    <span>Facultad <b>*</b></span>
                    <input readOnly value={p.facultad} />
                  </label>
                  <label className="student-field">
                    <span>Carrera <b>*</b></span>
                    <input readOnly value={p.carrera} />
                  </label>
                  <label className="student-field">
                    <span>Tipo de diploma <b>*</b></span>
                    <select onChange={(e) => setNivelTitulo(e.target.value as typeof nivelTitulo)} value={nivelTitulo}>
                      <option value="tecnico">Técnico</option>
                      <option value="licenciatura">Licenciatura</option>
                      <option value="ingenieria">Ingeniería</option>
                    </select>
                  </label>
                  <label className="student-field">
                    <span>Índice académico <b>*</b></span>
                    <input readOnly value={Number(p.indice_academico).toFixed(2)} />
                  </label>
                  <label className="student-field">
                    <span>Lugar de residencia <b>*</b></span>
                    <input readOnly value={p.direccion || p.sede} />
                  </label>
                </div>
                <div className={`student-eligibility ${currentEval.ready ? "ready" : "incomplete"}`}>
                  <Icon name={currentEval.ready ? "check" : "info"} size={17} />
                  {currentEval.ready
                    ? "Requisitos académicos verificados para este tipo de diploma."
                    : `Aún debe completar los requisitos académicos del nivel seleccionado (mínimo ${currentEval.minCr} créditos).`}
                </div>
              </section>

              <section className="student-form-section">
                <h2><StudentSpriteIcon name="user" /> Información de contacto</h2>
                <div className="student-form-grid contact">
                  <label className="student-field">
                    <span>Correo personal <b>*</b></span>
                    <input autoComplete="email" onChange={(e) => setCorreoSecundario(e.target.value)} required type="email" value={correoSecundario} />
                  </label>
                  <label className="student-field">
                    <span>Correo institucional (UTP) <b>*</b></span>
                    <input readOnly value={p.correo} />
                  </label>
                  <label className="student-field">
                    <span>Teléfono personal <b>*</b></span>
                    <input autoComplete="tel" onChange={(e) => setTelefono(e.target.value)} required type="tel" value={telefono} />
                  </label>
                  <label className="student-field">
                    <span>Teléfono de familiar (contacto) <b>*</b></span>
                    <input autoComplete="off" onChange={(e) => setTelefonoSecundario(e.target.value)} required type="tel" value={telefonoSecundario} />
                  </label>
                </div>
              </section>

              <section className="student-form-section">
                <h2><StudentSpriteIcon name="clipboard" /> Documentos requeridos</h2>
                <div className="student-upload-grid">
                  <label className="student-upload-card">
                    <StudentSpriteIcon name="card" />
                    <span className="student-upload-copy">
                      <strong>Comprobante de pago de la solicitud {!p.capitulo_honor && <b>*</b>}</strong>
                      <small>{p.capitulo_honor ? "Exoneración de Capítulo de Honor aplicada" : "JPG, PNG o PDF · Máx. 5 MB"}</small>
                      {documentoPago && <small className="selected-file">{documentoPago.name}</small>}
                    </span>
                    {!p.capitulo_honor && (
                      <span className="student-upload-button"><Icon name="download" size={15} /> Seleccionar archivo</span>
                    )}
                    <input
                      accept=".jpg,.jpeg,.png,.pdf"
                      disabled={p.capitulo_honor}
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        const error = file && applicationFileError(file);
                        if (error) {
                          setToast({ msg: error, type: "error" });
                          e.target.value = "";
                          setDocumentoPago(null);
                          return;
                        }
                        setDocumentoPago(file);
                      }}
                      type="file"
                    />
                  </label>
                  <label className="student-upload-card">
                    <StudentSpriteIcon name="shield" />
                    <span className="student-upload-copy">
                      <strong>Paz y Salvo (sin deudas con la UTP) <b>*</b></strong>
                      <small>JPG, PNG o PDF · Máx. 5 MB</small>
                      {documentoPazSalvo && <small className="selected-file">{documentoPazSalvo.name}</small>}
                    </span>
                    <span className="student-upload-button"><Icon name="download" size={15} /> Seleccionar archivo</span>
                    <input
                      accept=".jpg,.jpeg,.png,.pdf"
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        const error = file && applicationFileError(file);
                        if (error) {
                          setToast({ msg: error, type: "error" });
                          e.target.value = "";
                          setDocumentoPazSalvo(null);
                          return;
                        }
                        setDocumentoPazSalvo(file);
                      }}
                      type="file"
                    />
                  </label>
                </div>
              </section>

              <div className="student-form-actions">
                <button className="student-cancel-button" onClick={() => navigate("inicio")} type="button">
                  <Icon name="x" size={16} /> Cancelar
                </button>
                <button className="student-cta" disabled={!canSubmit || submitting} type="submit">
                  {submitting ? "Enviando..." : "Enviar solicitud"} <Icon name="send" size={16} />
                </button>
              </div>
            </form>
          </>
        )}

        {view === "estado_diploma" && (
          <>
            <div className="page-head-bar">
              <div>
                <h1 className="page-title">Seguimiento de Solicitud de Diploma</h1>
                <div className="breadcrumb-inline">
                  <Icon name="home" size={12} /> Inicio / Consultas / Estado de Solicitud
                </div>
              </div>
            </div>

            {latestRequest && (
              <section className="panel-box">
                <div className="panel-header compact">
                  <div>
                    <h2>Trámite {latestRequest.id} · {latestRequest.titulo}</h2>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    {(latestRequest.estado === "Requiere correccion" || latestRequest.pagoEstado === "Rechazado") && (
                      <button className="primary-btn warn-btn" onClick={() => openCorrectionModal(latestRequest)} type="button">
                        <Icon name="edit" size={13} /> Subsanar observación
                      </button>
                    )}
                    <button className="primary-btn" onClick={() => downloadDiplomaPdf(latestRequest)} type="button">
                      <Icon name="download" size={13} />
                      {latestRequest.estado === "Aprobada" || latestRequest.estado === "Entregada"
                        ? "Orden de Retiro (PDF)"
                        : "Comprobante (PDF)"}
                    </button>
                  </div>
                </div>
                <div className="panel-body">
                  <div className="timeline-steps">
                    <div className="timeline-step done">
                      <strong>1. Solicitud Registrada</strong>
                      <span>Enviada el {latestRequest.fecha}.</span>
                    </div>
                    <div
                      className={`timeline-step ${
                        latestRequest.pagoEstado === "Confirmado"
                          ? "done"
                          : latestRequest.pagoEstado === "Rechazado"
                            ? "error"
                            : "current"
                      }`}
                    >
                      <strong>2. SIPAF Finanzas</strong>
                      <span>
                        {latestRequest.pagoEstado === "Confirmado"
                          ? `Confirmado (${latestRequest.arancelRecibo}).`
                          : latestRequest.pagoEstado === "Rechazado"
                            ? `Observado: ${latestRequest.pagoObservaciones || "Revisar recibo"}`
                            : "Verificando recibo y Paz y Salvo."}
                      </span>
                    </div>
                    <div
                      className={`timeline-step ${
                        latestRequest.estado === "Aprobada" || latestRequest.estado === "Entregada"
                          ? "done"
                          : latestRequest.estado === "Rechazada"
                            ? "error"
                            : latestRequest.estado === "Requiere correccion" && latestRequest.pagoEstado === "Confirmado"
                              ? "warn"
                              : latestRequest.estado === "En revision"
                                ? "current"
                                : ""
                      }`}
                    >
                      <strong>3. Secretaría General</strong>
                      <span>
                        {latestRequest.estado === "Aprobada" || latestRequest.estado === "Entregada"
                          ? `Aprobada por ${latestRequest.aprobadoPor || "SISEG"}.`
                          : latestRequest.estado === "Rechazada"
                            ? `Rechazada: ${latestRequest.observaciones}`
                            : latestRequest.estado === "Requiere correccion" && latestRequest.pagoEstado === "Confirmado"
                              ? `Subsanar: ${latestRequest.observaciones}`
                              : latestRequest.estado === "En revision"
                                ? "Auditoría final de créditos."
                                : "Pendiente de aval financiero."}
                      </span>
                    </div>
                    <div
                      className={`timeline-step ${
                        latestRequest.estado === "Entregada"
                          ? "done"
                          : latestRequest.estado === "Aprobada"
                            ? "current"
                            : ""
                      }`}
                    >
                      <strong>4. Entrega Oficial</strong>
                      <span>
                        {latestRequest.estado === "Entregada"
                          ? "Retirado en ventanilla."
                          : latestRequest.estado === "Aprobada"
                            ? `${latestRequest.fechaEntrega || "Confirmada"} · ${latestRequest.lugarEntrega || latestRequest.centro}`
                            : "Se habilita al aprobarse."}
                      </span>
                    </div>
                  </div>
                </div>
              </section>
            )}

            <section className="panel-box">
              <div className="panel-header compact">
                <h2>Historial de Trámites ({requests.length})</h2>
              </div>
              <div className="panel-body" style={{ padding: 0 }}>
                {requests.length === 0 ? (
                  <div className="empty-state-box">
                    No registra solicitudes de diploma aún.{" "}
                    <button className="link-inline-btn" onClick={() => navigate("solicitud_titulo")} type="button">
                      Crear solicitud →
                    </button>
                  </div>
                ) : (
                  <table className="data-table student-mobile-card-table">
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Título Solicitado</th>
                        <th>Pago SIPAF</th>
                        <th>Estado SISEG</th>
                        <th>Entrega</th>
                        <th>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {requests.map((r) => {
                        const st = formatRequestStatus(r.estado);
                        const pay = formatPaymentStatus(r.pagoEstado);
                        const canFix = r.estado === "Requiere correccion" || r.pagoEstado === "Rechazado";
                        return (
                          <tr key={r.id}>
                            <td data-label="Código">
                              <strong>{r.id}</strong>
                              <div className="row-sub">{r.fecha}</div>
                            </td>
                            <td data-label="Título solicitado">
                              <strong>{r.titulo}</strong>
                              {r.observaciones && <div className="row-sub">Nota: {r.observaciones}</div>}
                            </td>
                            <td data-label="Pago SIPAF">
                              <span className={`status-badge ${pay.css}`}>{pay.text}</span>
                            </td>
                            <td data-label="Estado SISEG">
                              <span className={`status-badge ${st.css}`}>{st.text}</span>
                            </td>
                            <td data-label="Entrega">
                              {r.fechaEntrega ? (
                                <>
                                  <strong>{r.fechaEntrega}</strong>
                                  <div className="row-sub">{r.lugarEntrega || `Sede ${r.centro}`}</div>
                                </>
                              ) : (
                                <span style={{ color: "#94a3b8" }}>—</span>
                              )}
                            </td>
                            <td data-label="Acciones">
                              <div style={{ display: "flex", gap: 6 }}>
                                {canFix && (
                                  <button className="secondary-btn warn-outline" onClick={() => openCorrectionModal(r)} type="button">
                                    <Icon name="edit" size={12} /> Subsanar
                                  </button>
                                )}
                                <button className="secondary-btn" onClick={() => downloadDiplomaPdf(r)} type="button">
                                  <Icon name="download" size={12} /> PDF
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </section>

            <section aria-label="Información para continuar con el trámite" className="student-tracking-guidance">
              <article className="student-tracking-card">
                <div className="student-tracking-card-heading">
                  <span><Icon name={latestRequest ? "clock" : "document"} size={17} /></span>
                  <h2>{latestRequest ? "Siguiente paso" : "Comienza aquí"}</h2>
                </div>
                {!latestRequest ? (
                  <>
                    <strong>Aún no tienes solicitudes de diploma</strong>
                    <p>Registra tu solicitud para consultar aquí las validaciones y el avance de cada etapa.</p>
                    <button className="link-inline-btn" onClick={() => navigate("solicitud_titulo")} type="button">
                      Crear solicitud →
                    </button>
                  </>
                ) : latestRequest.estado === "Requiere correccion" || latestRequest.pagoEstado === "Rechazado" ? (
                  <>
                    <strong>Atiende la observación pendiente</strong>
                    <p>
                      {latestRequest.pagoEstado === "Rechazado"
                        ? latestRequest.pagoObservaciones || "Finanzas requiere revisar el comprobante de pago."
                        : latestRequest.observaciones || "Secretaría General dejó una observación en tu expediente."}
                    </p>
                    <button className="link-inline-btn" onClick={() => openCorrectionModal(latestRequest)} type="button">
                      Subsanar observación →
                    </button>
                  </>
                ) : latestRequest.estado === "Rechazada" ? (
                  <>
                    <strong>Solicitud no aprobada</strong>
                    <p>{latestRequest.observaciones || "Consulta el detalle del trámite para conocer la observación registrada."}</p>
                  </>
                ) : latestRequest.estado === "Entregada" ? (
                  <>
                    <strong>Trámite completado</strong>
                    <p>El retiro del diploma ya fue registrado. Conserva el comprobante disponible en el historial.</p>
                  </>
                ) : latestRequest.estado === "Aprobada" || latestRequest.estado === "Confirmado" ? (
                  <>
                    <strong>Prepárate para retirar tu diploma</strong>
                    <p>Verifica la fecha y el lugar de entrega indicados en la etapa “Entrega Oficial”.</p>
                  </>
                ) : latestRequest.pagoEstado === "Confirmado" ? (
                  <>
                    <strong>Revisión académica en curso</strong>
                    <p>Finanzas confirmó el pago. Secretaría General continúa con la revisión de documentos y requisitos.</p>
                  </>
                ) : (
                  <>
                    <strong>Validación financiera en curso</strong>
                    <p>Finanzas revisa el comprobante y el Paz y Salvo. Consulta aquí si se registra alguna observación.</p>
                  </>
                )}
              </article>

              <article className="student-tracking-card">
                <div className="student-tracking-card-heading">
                  <span><Icon name="calendar" size={17} /></span>
                  <h2>Información de entrega</h2>
                </div>
                {latestRequest?.estado === "Aprobada" || latestRequest?.estado === "Confirmado" ? (
                  <>
                    <dl className="student-delivery-details">
                      <div>
                        <dt>Fecha</dt>
                        <dd>{latestRequest.fechaEntrega || "Pendiente de confirmación"}</dd>
                      </div>
                      <div>
                        <dt>Lugar</dt>
                        <dd>{latestRequest.lugarEntrega || `Secretaría Académica — ${latestRequest.centro}`}</dd>
                      </div>
                    </dl>
                    <p>Presenta tu cédula original al momento del retiro.</p>
                  </>
                ) : latestRequest?.estado === "Entregada" ? (
                  <>
                    <strong>Retiro registrado</strong>
                    <p>Tu historial conserva el estado y los documentos asociados a esta solicitud.</p>
                  </>
                ) : (
                  <>
                    <strong>Se habilitará al aprobarse la solicitud</strong>
                    <p>Cuando Secretaría General autorice el retiro, la fecha y el lugar aparecerán en el seguimiento.</p>
                  </>
                )}
              </article>

              <article className="student-tracking-card">
                <div className="student-tracking-card-heading">
                  <span><Icon name="info" size={17} /></span>
                  <h2>¿Qué revisa cada área?</h2>
                </div>
                <ul className="student-tracking-areas">
                  <li><strong>SIPAF · Finanzas</strong><span>Validación del pago y Paz y Salvo.</span></li>
                  <li><strong>Secretaría General</strong><span>Revisión de documentos y requisitos académicos.</span></li>
                  <li><strong>Entrega oficial</strong><span>Fecha y lugar disponibles al aprobarse el expediente.</span></li>
                </ul>
              </article>
            </section>
          </>
        )}

        {view === "constancia_matricula" && (
          <>
            <div className="page-head-bar">
              <div>
                <h1 className="page-title">Constancia Oficial de Matrícula</h1>
                <div className="breadcrumb-inline">
                  <Icon name="home" size={12} /> Inicio / Consultas / Constancia de Matrícula
                </div>
              </div>
              <button className="primary-btn" onClick={downloadConstanciaMatricula} type="button">
                <Icon name="download" size={14} /> Descargar PDF Oficial
              </button>
            </div>

            <section className="panel-box">
              <div className="panel-header compact">
                <h2>Certificación Electrónica · II Semestre 2026</h2>
              </div>
              <div className="panel-body">
                <table className="academic-info-table">
                  <tbody>
                    <tr>
                      <td>Estudiante</td>
                      <td><strong>{p.nombres} {p.apellidos}</strong> ({p.cedula})</td>
                    </tr>
                    <tr>
                      <td>Matrícula / Sede</td>
                      <td>{p.matricula} · Centro Regional de {p.sede}</td>
                    </tr>
                    <tr>
                      <td>Facultad / Carrera</td>
                      <td>{p.facultad} — {p.carrera}</td>
                    </tr>
                    <tr>
                      <td>Estado Académico</td>
                      <td>Activo · Periodo II-2026 ({p.turno})</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {view === "estado_cuenta" && (
          <>
            <div className="page-head-bar">
              <div>
                <h1 className="page-title">Estado de Cuenta y Paz y Salvo</h1>
                <div className="breadcrumb-inline">
                  <Icon name="home" size={12} /> Inicio / Estado de cuenta
                </div>
              </div>
              <span className={`status-badge ${p.paz_y_salvo ? "approved" : "rejected"}`}>
                {p.paz_y_salvo ? "Paz y Salvo Al Día" : "Retención Activa en SIPAF"}
              </span>
            </div>

            <section className="panel-box">
              <div className="panel-header compact">
                <h2>Movimientos Sincronizados con SIPAF Finanzas</h2>
              </div>
              <div className="panel-body" style={{ padding: 0 }}>
                <table className="data-table student-mobile-card-table">
                  <thead>
                    <tr>
                      <th>Concepto / Trámite</th>
                      <th>Referencia</th>
                      <th>Monto</th>
                      <th>Estado SIPAF</th>
                      <th>Detalle</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td data-label="Concepto / Trámite">Matrícula II Semestre 2026</td>
                      <td data-label="Referencia">MAT-II-2026</td>
                      <td data-label="Monto">B/. 0.00</td>
                      <td data-label="Estado SIPAF">
                        <span className={`status-badge ${p.paz_y_salvo ? "approved" : "rejected"}`}>
                          {p.paz_y_salvo ? "Al día" : "Retención SIPAF"}
                        </span>
                      </td>
                      <td data-label="Detalle">Solvencia académica y financiera</td>
                    </tr>
                    {requests.map((r) => {
                      const pay = formatPaymentStatus(r.pagoEstado);
                      return (
                        <tr key={r.id}>
                          <td data-label="Concepto / Trámite">Arancel de Diploma ({r.id})</td>
                          <td data-label="Referencia"><code>{r.arancelRecibo}</code></td>
                          <td data-label="Monto">B/. {Number(r.pagoMonto).toFixed(2)}</td>
                          <td data-label="Estado SIPAF">
                            <span className={`status-badge ${pay.css}`}>{pay.text}</span>
                          </td>
                          <td data-label="Detalle">{r.pagoObservaciones || "Registrado"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>

      {editingReq && (
        <div className="est-modal-backdrop" onClick={() => setEditingReq(null)}>
          <div className="est-modal" onClick={(e) => e.stopPropagation()}>
            <div className="est-modal-head">
              <div>
                <h3>Subsanar Solicitud {editingReq.id}</h3>
                <span>Actualice los datos observados para reenviar su expediente.</span>
              </div>
              <button className="close-x-btn" onClick={() => setEditingReq(null)} type="button">
                <Icon name="x" size={16} />
              </button>
            </div>

            <form className="est-modal-body" onSubmit={handleSendCorrection}>
              <div className="compact-strip warn" style={{ marginBottom: 14 }}>
                <div className="compact-strip-main">
                  <span className="strip-dot" />
                  <span className="strip-text">
                    <strong>Motivo reportado:</strong>{" "}
                    {editingReq.pagoEstado === "Rechazado"
                      ? editingReq.pagoObservaciones || "Comprobante bancario observado por Finanzas."
                      : editingReq.observaciones || "Corrección solicitada por Secretaría General."}
                  </span>
                </div>
              </div>

              <div className="form-grid">
                <div className="form-group full">
                  <label>Nombre exacto en el Diploma</label>
                  <input
                    onChange={(e) => setEditNombreDiploma(e.target.value)}
                    required
                    value={editNombreDiploma}
                  />
                </div>
                <div className="form-group">
                  <label>N.º de Recibo / Referencia de Pago</label>
                  <input
                    onChange={(e) => setEditRecibo(e.target.value)}
                    readOnly={editingReq.capituloHonor}
                    required
                    value={editRecibo}
                  />
                </div>
                <div className="form-group">
                  <label>Modalidad de Graduación</label>
                  <select onChange={(e) => setEditModalidad(e.target.value)} value={editModalidad}>
                    <option value="Práctica Profesional">Práctica Profesional</option>
                    <option value="Trabajo de Graduación (Tesis)">Trabajo de Graduación (Tesis)</option>
                    <option value="Materias de Postgrado">Materias de Postgrado</option>
                    <option value="Certificación Internacional">Certificación Internacional</option>
                  </select>
                </div>
                <div className="form-group full">
                  <label>Nota de descargo / Corrección realizada</label>
                  <input
                    onChange={(e) => setEditNota(e.target.value)}
                    placeholder="Ej. Se adjunta número correcto de recibo Banco Nacional..."
                    required
                    value={editNota}
                  />
                </div>
              </div>

              <div className="est-modal-foot">
                <button className="secondary-btn" onClick={() => setEditingReq(null)} type="button">
                  Cancelar
                </button>
                <button className="primary-btn" disabled={savingCorrection} type="submit">
                  <Icon name="send" size={13} /> {savingCorrection ? "Enviando..." : "Guardar y Reenviar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <footer className="student-footer">
        <div className="student-footer-brand">
          <strong>Diploma UTP</strong>
          <span>Universidad Tecnológica de Panamá · © {new Date().getFullYear()}</span>
        </div>
        <div className="student-footer-links">
          <span>Avisos sin leer: <strong>{unreadCount}</strong></span>
          <a href="mailto:soporte@utp.ac.pa">Soporte DITIC</a>
          <button onClick={handleLogout} type="button">Cerrar sesión</button>
        </div>
      </footer>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <StudentPortalApp />
  </StrictMode>
);
