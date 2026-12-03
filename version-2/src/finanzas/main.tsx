import { StrictMode, useEffect, useRef, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import utpLogo from "../assets/utp-logo.png";
import { openInstitutionalPdf } from "../shared/pdfGenerator";
import {
  formatPaymentStatus,
  type DiplomaRequestItem,
  type StaffUser,
} from "../shared/types";
import { Icon, logoutServerSession, NotificationBell, ToastBanner, useLiveUpdates } from "../shared/ui";
import "./finanzas.css";

type FinanzasModule = "validacion_pagos" | "paz_y_salvo" | "reporte_recaudacion";

type SipafStudentRow = {
  estudiante_id: number;
  cedula: string;
  matricula: string;
  nombres: string;
  apellidos: string;
  sede: string;
  carrera: string;
  paz_y_salvo: boolean;
  capitulo_honor: boolean;
};

type FinanzasDocument = {
  documento_id: number;
  tipo: string;
  estado: string;
  observaciones: string;
  archivoDisponible: boolean;
};

type FinanzasRequest = DiplomaRequestItem & {
  documentos: FinanzasDocument[];
};

const STORAGE_KEY = "utp_fin_session";

function SipafFinanzasApp() {
  const [user, setUser] = useState<StaffUser | null>(() => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  // Login states
  const [cedula, setCedula] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);

  // Active module & data
  const [module, setModule] = useState<FinanzasModule>("validacion_pagos");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [requests, setRequests] = useState<FinanzasRequest[]>([]);
  const [sipafStudents, setSipafStudents] = useState<SipafStudentRow[]>([]);
  const [search, setSearch] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [payFilter, setPayFilter] = useState("Pendientes");
  const [sedeFilter, setSedeFilter] = useState("Todos");
  const [refreshTick, setRefreshTick] = useState(0);
  const [toast, setToast] = useState<{ msg: string; type: "success" | "warning" | "error" } | null>(null);

  // Payment verification modal
  const [selected, setSelected] = useState<FinanzasRequest | null>(null);
  const [pazSalvoCheck, setPazSalvoCheck] = useState(true);
  const [finComment, setFinComment] = useState("");
  const [modalHint, setModalHint] = useState("");
  const [saving, setSaving] = useState(false);
  const [documentPreviews, setDocumentPreviews] = useState<Record<number, { url: string; contentType: string }>>({});
  const [documentLoadingId, setDocumentLoadingId] = useState<number | null>(null);
  const previewUrls = useRef<string[]>([]);

  useEffect(() => () => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const loadData = () => {
    fetch("/api/db/solicitudes", { headers: { "x-user-role": "Finanzas" } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && Array.isArray(d.solicitudes)) {
          setRequests(d.solicitudes);
        }
      })
      .catch(() => {});

    fetch("/api/db/estudiantes-sipaf", {
      headers: { "x-user-role": "Finanzas" },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && Array.isArray(d.estudiantes)) {
          setSipafStudents(d.estudiantes);
        }
      })
      .catch(() => {});
  };

  useLiveUpdates(Boolean(user), user?.rol ?? "", user?.usuario_id, () => {
    loadData();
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
          expectedRole: "Finanzas",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok || data.user?.rol !== "Finanzas") {
        setLoginError(data.error || "Credenciales inválidas para SIPAF Finanzas.");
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
    await logoutServerSession("Finanzas");
    sessionStorage.removeItem(STORAGE_KEY);
    setUser(null);
  };

  if (!user) {
    return (
      <div className="fin-login-screen">
        <header className="fin-login-topbar">
          <div className="fin-brand-row">
            <img alt="Logo UTP" src={utpLogo} />
            <span>SIPAF UTP · Dirección General de Finanzas</span>
          </div>
          <a className="fin-hub-link" href="/">
            ← Directorio de Sistemas UTP
          </a>
        </header>

        <main className="fin-login-main">
          <div className="fin-login-box">
            <span className="fin-system-tag">Acceso para Finanzas</span>
            <h1>Sistema Financiero y Paz y Salvo</h1>
            <p className="sub">
              Valide pagos y exoneraciones. Al confirmar el aval financiero, el expediente pasa a Secretaría General.
            </p>

            {loginError && <div aria-live="polite" className="fin-error" role="alert">{loginError}</div>}

            <form onSubmit={handleLogin}>
              <div className="fin-field">
                <label htmlFor="fin-id">Cédula o correo institucional</label>
                <input
                  autoComplete="username"
                  id="fin-id"
                  onChange={(e) => setCedula(e.target.value)}
                  placeholder="Ingrese su cédula o correo"
                  required
                  value={cedula}
                />
              </div>
              <div className="fin-field">
                <label htmlFor="fin-pass">Contraseña</label>
                <input
                  autoComplete="current-password"
                  id="fin-pass"
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ingrese su contraseña"
                  required
                  type="password"
                  value={password}
                />
              </div>
              <button className="fin-btn-primary fin-login-submit" disabled={loginBusy} type="submit">
                <Icon name={loginBusy ? "clock" : "shield"} size={15} />
                {loginBusy ? "Validando acceso..." : "Ingresar a Finanzas"}
              </button>
            </form>

            <div className="fin-quick-fill">
              <button
                className="fin-btn-secondary"
                onClick={() => {
                  setCedula("8-720-2002");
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

  const canReviewPayment = (item: FinanzasRequest) =>
    ["Pendiente", "En revision"].includes(item.estado) &&
    !["Confirmado", "Rechazado"].includes(item.pagoEstado);

  const closeVerifyModal = () => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrls.current = [];
    setDocumentPreviews({});
    setDocumentLoadingId(null);
    setSelected(null);
  };

  const openVerifyModal = (item: FinanzasRequest) => {
    previewUrls.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrls.current = [];
    setDocumentPreviews({});
    setSelected(item);
    setPazSalvoCheck(item.paz_salvo_ok);
    setModalHint("");
    const isGenericNote =
      !item.pagoObservaciones ||
      item.pagoObservaciones.startsWith("Pendiente") ||
      item.pagoObservaciones.startsWith("Exonerado");
    setFinComment(isGenericNote ? "" : item.pagoObservaciones);
  };

  const loadPaymentDocumentPreview = async (document: FinanzasDocument) => {
    if (!document.archivoDisponible) {
      setToast({ msg: "Este expediente no tiene un archivo digital disponible para vista previa.", type: "warning" });
      return;
    }

    setDocumentLoadingId(document.documento_id);
    try {
      const res = await fetch(`/api/db/documento?documento_id=${document.documento_id}`, {
        headers: { "x-user-role": "Finanzas" },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "No fue posible abrir el comprobante.");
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
        msg: error instanceof Error ? error.message : "Error inesperado al abrir el comprobante.",
        type: "error",
      });
    } finally {
      setDocumentLoadingId(null);
    }
  };

  const submitPaymentDecision = async (estadoPago: "Confirmado" | "Rechazado") => {
    if (!selected) return;
    setModalHint("");

    if (!canReviewPayment(selected)) {
      setModalHint("Este expediente ya fue procesado por Finanzas o debe volver al estudiante para su corrección.");
      return;
    }

    if (estadoPago === "Confirmado" && !pazSalvoCheck) {
      setModalHint("Marque la casilla de Paz y Salvo SIPAF para poder confirmar el pago.");
      return;
    }

    const cleanComment = finComment.trim();
    if (estadoPago === "Rechazado" && !cleanComment) {
      setModalHint("Indique brevemente el motivo de observación del comprobante para orientar al estudiante.");
      return;
    }

    const finalComment =
      cleanComment ||
      (estadoPago === "Confirmado"
        ? selected.capituloHonor || Number(selected.pagoMonto) === 0
          ? "Exoneración verificada y Paz y Salvo financiero confirmado en SIPAF."
          : "Recibo bancario conciliado y Paz y Salvo financiero verificado en SIPAF."
        : "Comprobante observado por Finanzas.");

    setSaving(true);
    try {
      const res = await fetch("/api/db/validar-pago", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-user-role": "Finanzas",
        },
        body: JSON.stringify({
          id: selected.id,
          estadoPago,
          pazYSalvo: estadoPago === "Confirmado" ? true : pazSalvoCheck,
          analista: user.nombre,
          usuario_id: user.usuario_id,
          comentario: finalComment,
        }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        closeVerifyModal();
        loadData();
        setRefreshTick((t) => t + 1);
        setToast({
          msg:
            estadoPago === "Confirmado"
              ? `Pago confirmado (${selected.id}) · Enviado a SISEG.`
              : `Comprobante observado en ${selected.id}.`,
          type: estadoPago === "Confirmado" ? "success" : "warning",
        });
      } else {
        setToast({ msg: data?.error || "Error al procesar validación.", type: "error" });
      }
    } catch (error) {
      setToast({
        msg: error instanceof Error ? error.message : "No se pudo procesar la validación financiera.",
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const toggleStudentPazYSalvo = async (st: SipafStudentRow) => {
    const nextVal = !st.paz_y_salvo;
    const res = await fetch("/api/db/actualizar-sipaf", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-user-role": "Finanzas",
      },
      body: JSON.stringify({
        estudiante_id: st.estudiante_id,
        paz_y_salvo: nextVal,
      }),
    });
    if (res.ok) {
      loadData();
      setToast({
        msg: `${st.nombres} ${st.apellidos}: ${nextVal ? "Paz y Salvo al día" : "Retención aplicada"}.`,
        type: nextVal ? "success" : "warning",
      });
    }
  };

  const filteredRequests = requests.filter((r) => {
    const q = search.trim().toLowerCase();
    const matchText =
      !q ||
      r.id.toLowerCase().includes(q) ||
      r.cedula.toLowerCase().includes(q) ||
      `${r.nombre} ${r.apellido}`.toLowerCase().includes(q) ||
      r.arancelRecibo.toLowerCase().includes(q);
    const matchPay =
      payFilter === "Pendientes"
        ? canReviewPayment(r)
        : payFilter === "Todos" || r.pagoEstado === payFilter;
    const matchSede = sedeFilter === "Todos" || r.centro.toUpperCase() === sedeFilter.toUpperCase();
    return matchText && matchPay && matchSede;
  });

  const filteredStudents = sipafStudents.filter((st) => {
    const q = studentSearch.trim().toLowerCase();
    return (
      !q ||
      st.cedula.toLowerCase().includes(q) ||
      st.matricula.toLowerCase().includes(q) ||
      `${st.nombres} ${st.apellidos}`.toLowerCase().includes(q) ||
      st.sede.toLowerCase().includes(q)
    );
  });

  const totalRecaudado = requests
    .filter((r) => r.pagoEstado === "Confirmado")
    .reduce((acc, r) => acc + Number(r.pagoMonto || 0), 0);
  const pendientesCount = requests.filter(canReviewPayment).length;
  const confirmadosCount = requests.filter((r) => r.pagoEstado === "Confirmado").length;
  const exoneradosCount = requests.filter((r) => r.capituloHonor || Number(r.pagoMonto) === 0).length;

  const sedes = Array.from(new Set(requests.map((r) => r.centro.toUpperCase())));
  const awaitingSecretaryCount = requests.filter(
    (r) => r.pagoEstado === "Confirmado" && r.estado === "En revision"
  ).length;
  const pazSalvoIssuesCount = requests.filter((r) => canReviewPayment(r) && !r.paz_salvo_ok).length;
  const centerSummaries = sedes.map((sede) => {
    const siteRequests = requests.filter((r) => r.centro.toUpperCase() === sede);
    return {
      sede,
      total: siteRequests.length,
      pending: siteRequests.filter(canReviewPayment).length,
    };
  });
  const maxCenterTotal = Math.max(1, ...centerSummaries.map((center) => center.total));

  const exportFinancialPdf = () => {
    openInstitutionalPdf({
      documentTitle: "Acta de Conciliación de Aranceles de Graduación — SIPAF",
      subtitle: "Dirección General de Finanzas · Tesorería y Contabilidad",
      code: `SIPAF-REP-${new Date().getFullYear()}`,
      issueDate: new Date().toLocaleDateString("es-PA"),
      statusText: "CONCILIADO",
      statusTone: "approved",
      accentColor: "#0f766e",
      introText:
        "Resumen financiero oficial de recaudación de aranceles de solicitud de diploma y certificaciones de Paz y Salvo procesadas en el Sistema SIPAF UTP:",
      fields: [
        { label: "Analista Responsable", value: `${user.nombre} (${user.cedula})` },
        { label: "Total Solicitudes Auditadas", value: `${requests.length} trámites` },
        { label: "Pagos Confirmados en Banco / Caja", value: `${confirmadosCount} comprobantes` },
        { label: "Pendientes de Verificación", value: `${pendientesCount} comprobantes` },
        { label: "Exoneraciones Capítulo de Honor", value: `${exoneradosCount} graduandos Sigma Lambda` },
        { label: "Monto Total Conciliado", value: `B/. ${totalRecaudado.toFixed(2)}` },
      ],
      highlightBox: {
        title: "Desglose Reglamentario de Arancel Pregrado UTP",
        lines: [
          "Tarifa oficial vigente: B/. 73.00 por graduando (B/. 63.00 confección de Diploma + B/. 10.00 Historial Académico Oficial).",
          "Todo expediente conciliado desbloquea automáticamente el candado financiero en el Sistema SISEG de Secretaría General.",
        ],
      },
    });
  };

  const exportCsv = () => {
    const header = "Solicitud,Cedula,Estudiante,Centro,Recibo,Monto,EstadoPago,PazYSalvo\n";
    const body = requests
      .map(
        (r) =>
          `"${r.id}","${r.cedula}","${r.nombre} ${r.apellido}","${r.centro}","${r.arancelRecibo}","${Number(
            r.pagoMonto
          ).toFixed(2)}","${r.pagoEstado}","${r.paz_salvo_ok ? "Al dia" : "Pendiente"}"`
      )
      .join("\n");
    const blob = new Blob(["\uFEFF" + header + body], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "recaudacion_sipaf_utp.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fin-shell">
      {toast && <ToastBanner message={toast.msg} onClose={() => setToast(null)} type={toast.type} />}

      <header className="fin-topbar">
        <div style={{ display: "flex", alignItems: "center", height: "100%" }}>
          <button
            aria-label="Menú"
            className="fin-mobile-btn"
            onClick={() => setMobileOpen((v) => !v)}
            type="button"
          >
            <Icon name="menu" size={18} />
          </button>
          <div className="fin-topbar-brand">
            <img alt="Logo UTP" src={utpLogo} />
            <div>
              <strong>SIPAF FINANZAS</strong>
              <span>Tesorería y Paz y Salvo</span>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <a className="fin-hub-link" href="/">
            <Icon name="external" size={13} /> Sistemas UTP
          </a>
          <NotificationBell refreshKey={refreshTick} role={user.rol} usuarioId={user.usuario_id} />
          <button
            className="fin-btn-secondary"
            onClick={handleLogout}
            style={{ background: "rgba(255,255,255,.1)", borderColor: "rgba(255,255,255,.2)", color: "#fff", minHeight: 30, padding: "0 10px" }}
            type="button"
          >
            <Icon name="logout" size={13} /> Salir
          </button>
        </div>
      </header>

      <aside className={`fin-sidebar ${mobileOpen ? "open" : ""}`}>
        <div className="fin-analyst-card">
          <strong>{user.nombre}</strong>
          <span>{user.area_cargo || "Área Financiera"}</span>
          <small style={{ color: "#94a3b8", display: "block", marginTop: 3, fontSize: 10.5 }}>
            ID: {user.cedula}
          </small>
        </div>

        <div className="fin-nav-label">Operaciones SIPAF</div>
        <button
          className={`fin-nav-btn ${module === "validacion_pagos" ? "active" : ""}`}
          onClick={() => { setModule("validacion_pagos"); setMobileOpen(false); }}
          type="button"
        >
          <Icon name="card" size={15} />
          <span style={{ flex: 1 }}>Validación de Aranceles</span>
          {pendientesCount > 0 && <span className="fin-nav-badge">{pendientesCount}</span>}
        </button>
        <button
          className={`fin-nav-btn ${module === "paz_y_salvo" ? "active" : ""}`}
          onClick={() => { setModule("paz_y_salvo"); setMobileOpen(false); }}
          type="button"
        >
          <Icon name="check" size={15} /> Control Paz y Salvo
        </button>
        <button
          className={`fin-nav-btn ${module === "reporte_recaudacion" ? "active" : ""}`}
          onClick={() => { setModule("reporte_recaudacion"); setMobileOpen(false); }}
          type="button"
        >
          <Icon name="chart" size={15} /> Reporte de Recaudación
        </button>
      </aside>

      <main className="fin-main">
        {module === "validacion_pagos" && (
          <>
            <div className="fin-header-row">
              <div>
                <h1>Conciliación de Comprobantes de Graduación</h1>
                <p>Valide el pago y el Paz y Salvo. Solo los expedientes confirmados pasan a revisión de Secretaría General.</p>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="fin-btn-secondary" onClick={exportCsv} type="button">
                  <Icon name="download" size={13} /> CSV
                </button>
                <button className="fin-btn-primary" onClick={exportFinancialPdf} type="button">
                  <Icon name="document" size={13} /> Acta PDF
                </button>
              </div>
            </div>

            <div className="fin-kpi-grid">
              <div className="fin-kpi ok">
                <span>Recaudación Confirmada</span>
                <strong>B/. {totalRecaudado.toFixed(2)}</strong>
                <small>{confirmadosCount} comprobantes</small>
              </div>
              <div className="fin-kpi warn">
                <span>Por Conciliar</span>
                <strong>{pendientesCount}</strong>
                <small>En verificación</small>
              </div>
              <div className="fin-kpi purple">
                <span>Exoneraciones Honor</span>
                <strong>{exoneradosCount}</strong>
                <small>Sigma Lambda</small>
              </div>
              <div className="fin-kpi">
                <span>Total Trámites</span>
                <strong>{requests.length}</strong>
                <small>Registrados</small>
              </div>
            </div>

            <section aria-label="Cola de solicitudes financieras" className="fin-card">
              <div className="fin-filters">
                <input
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar por código, cédula, estudiante o referencia..."
                  value={search}
                />
                <select onChange={(e) => setPayFilter(e.target.value)} value={payFilter}>
                  <option value="Pendientes">Pendientes de validación</option>
                  <option value="Todos">Todos los pagos</option>
                  <option value="En verificacion">En verificación</option>
                  <option value="Confirmado">Confirmados</option>
                  <option value="Rechazado">Observados</option>
                </select>
                <select onChange={(e) => setSedeFilter(e.target.value)} value={sedeFilter}>
                  <option value="Todos">Todas las sedes</option>
                  {sedes.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>

              {filteredRequests.length === 0 ? (
                <div style={{ padding: 28, textAlign: "center", color: "#64748b", fontSize: 12.5 }}>
                  No hay comprobantes que coincidan con los filtros seleccionados.
                </div>
              ) : (
                <table className="fin-table">
                  <thead>
                    <tr>
                      <th>Solicitud</th>
                      <th>Estudiante</th>
                      <th>Sede</th>
                      <th>Referencia</th>
                      <th>Monto</th>
                      <th>Paz y Salvo</th>
                      <th>Estado Pago</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRequests.map((r) => {
                      const pay = formatPaymentStatus(r.pagoEstado);
                      return (
                        <tr key={r.id}>
                          <td>
                            <strong style={{ color: "#0f766e" }}>{r.id}</strong>
                            <div style={{ color: "#94a3b8", fontSize: 10.5 }}>{r.fecha}</div>
                          </td>
                          <td>
                            <strong>{r.nombre} {r.apellido}</strong>
                            <div style={{ color: "#64748b", fontSize: 11 }}>{r.cedula}</div>
                          </td>
                          <td>{r.centro}</td>
                          <td><span className="receipt-code">{r.arancelRecibo}</span></td>
                          <td>
                            <strong>
                              {r.capituloHonor || Number(r.pagoMonto) === 0
                                ? "B/. 0.00"
                                : `B/. ${Number(r.pagoMonto).toFixed(2)}`}
                            </strong>
                          </td>
                          <td>
                            <span className={`pill ${r.paz_salvo_ok ? "approved" : "rejected"}`}>
                              {r.paz_salvo_ok ? "Al día" : "Retención"}
                            </span>
                          </td>
                          <td><span className={`pill ${pay.css}`}>{pay.text}</span></td>
                          <td style={{ textAlign: "right" }}>
                            {canReviewPayment(r) ? (
                              <button className="fin-table-action" onClick={() => openVerifyModal(r)} type="button">
                                Revisar <Icon name="chevronRight" size={14} />
                              </button>
                            ) : (
                              <span className="fin-table-status">
                                {r.pagoEstado === "Confirmado"
                                  ? "Enviado a SISEG"
                                  : r.pagoEstado === "Rechazado"
                                    ? "Esperando corrección"
                                    : "No disponible"}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </section>

            <div className="fin-dashboard-lower">
              <section className="fin-card fin-workflow-card">
                <div className="fin-card-head">
                  <div>
                    <h2>Ruta de validación financiera</h2>
                    <p>El aval SIPAF habilita la siguiente etapa del trámite.</p>
                  </div>
                </div>
                <div className="fin-workflow-steps">
                  <article>
                    <span className="fin-workflow-number">01</span>
                    <strong>Revisar el expediente</strong>
                    <p>Verifique referencia, monto y documentos adjuntos.</p>
                    <small>{pendientesCount} pendiente{pendientesCount === 1 ? "" : "s"} por validar</small>
                  </article>
                  <article>
                    <span className="fin-workflow-number">02</span>
                    <strong>Confirmar solvencia</strong>
                    <p>El Paz y Salvo debe estar al día antes de liberar el pago.</p>
                    <small>{pazSalvoIssuesCount} con retención detectada</small>
                  </article>
                  <article>
                    <span className="fin-workflow-number">03</span>
                    <strong>Derivar a Secretaría</strong>
                    <p>Los expedientes conciliados continúan con la auditoría académica.</p>
                    <small>{awaitingSecretaryCount} en cola de Secretaría</small>
                  </article>
                </div>
              </section>

              <section className="fin-card fin-center-card">
                <div className="fin-card-head">
                  <div>
                    <h2>Actividad por centro regional</h2>
                    <p>{requests.length} expediente{requests.length === 1 ? "" : "s"} en el sistema</p>
                  </div>
                </div>
                {centerSummaries.length ? (
                  <ul className="fin-center-list">
                    {centerSummaries.map((center) => (
                      <li key={center.sede}>
                        <div className="fin-center-label">
                          <strong>{center.sede}</strong>
                          <span>{center.pending} pendiente{center.pending === 1 ? "" : "s"}</span>
                        </div>
                        <div aria-label={`${center.total} expedientes`} className="fin-center-meter" role="img">
                          <span style={{ width: `${Math.max(8, Math.round((center.total / maxCenterTotal) * 100))}%` }} />
                        </div>
                        <small>{center.total}</small>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="fin-center-empty">Los datos por centro aparecerán cuando se registren solicitudes.</p>
                )}
              </section>
            </div>
          </>
        )}

        {module === "paz_y_salvo" && (
          <>
            <div className="fin-header-row">
              <div>
                <h1>Control de Paz y Salvo Económico (SIPAF)</h1>
                <p>Solvencia institucional sincronizada en vivo con el Portal Estudiantil y Secretaría General.</p>
              </div>
            </div>

            <section className="fin-card">
              <div className="fin-card-head">
                <h2>Padrón Estudiantil ({filteredStudents.length})</h2>
                <input
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Filtrar por cédula, matrícula, nombre o sede..."
                  style={{ border: "1px solid #cbd5e1", borderRadius: 6, height: 34, padding: "0 10px", width: 290 }}
                  value={studentSearch}
                />
              </div>
              <table className="fin-table">
                <thead>
                  <tr>
                    <th>Cédula</th>
                    <th>Matrícula</th>
                    <th>Estudiante</th>
                    <th>Sede</th>
                    <th>Condición</th>
                    <th>Paz y Salvo</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((st) => (
                    <tr key={st.estudiante_id}>
                      <td><strong>{st.cedula}</strong></td>
                      <td>{st.matricula}</td>
                      <td>{st.nombres} {st.apellidos}</td>
                      <td>{st.sede}</td>
                      <td>{st.capitulo_honor ? "Sigma Lambda" : "Regular"}</td>
                      <td>
                        <span className={`pill ${st.paz_y_salvo ? "approved" : "rejected"}`}>
                          {st.paz_y_salvo ? "Al día" : "Retención"}
                        </span>
                      </td>
                      <td>
                        <button
                          className="fin-btn-secondary"
                          onClick={() => toggleStudentPazYSalvo(st)}
                          style={{ minHeight: 28, fontSize: 11, padding: "0 10px" }}
                          type="button"
                        >
                          {st.paz_y_salvo ? "Aplicar retención" : "Habilitar solvencia"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )}

        {module === "reporte_recaudacion" && (
          <>
            <div className="fin-header-row">
              <div>
                <h1>Consolidado Contable por Centro Regional</h1>
                <p>Distribución de aranceles confirmados y exoneraciones académicas.</p>
              </div>
              <button className="fin-btn-primary" onClick={exportFinancialPdf} type="button">
                <Icon name="download" size={14} /> Emitir Acta PDF
              </button>
            </div>

            <section className="fin-card">
              <table className="fin-table">
                <thead>
                  <tr>
                    <th>Centro Regional</th>
                    <th>Trámites</th>
                    <th>Confirmados</th>
                    <th>Exonerados Honor</th>
                    <th>Total Recaudado</th>
                  </tr>
                </thead>
                <tbody>
                  {sedes.map((sede) => {
                    const rows = requests.filter((r) => r.centro.toUpperCase() === sede);
                    const conf = rows.filter((r) => r.pagoEstado === "Confirmado");
                    const exo = rows.filter((r) => r.capituloHonor || Number(r.pagoMonto) === 0);
                    const sum = conf.reduce((a, b) => a + Number(b.pagoMonto || 0), 0);
                    return (
                      <tr key={sede}>
                        <td><strong>Centro Regional de {sede}</strong></td>
                        <td>{rows.length}</td>
                        <td>{conf.length}</td>
                        <td>{exo.length}</td>
                        <td><strong style={{ color: "#0f766e" }}>B/. {sum.toFixed(2)}</strong></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          </>
        )}
      </main>

      {selected && (
        <div className="fin-modal-backdrop" onClick={closeVerifyModal}>
          <div className="fin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="fin-modal-head">
              <div>
                <h3>Conciliación Financiera · {selected.id}</h3>
                <span style={{ color: "#64748b", fontSize: 11.5 }}>
                  {selected.nombre} {selected.apellido} ({selected.cedula}) · Sede {selected.centro}
                </span>
              </div>
              <button
                onClick={closeVerifyModal}
                style={{ background: "transparent", border: 0, color: "#64748b", cursor: "pointer", padding: 4 }}
                type="button"
              >
                <Icon name="x" size={16} />
              </button>
            </div>

            <div className="fin-modal-body">
              {modalHint && (
                <div className="fin-inline-hint">
                  <Icon name="alert" size={14} />
                  <span>{modalHint}</span>
                </div>
              )}

              <div className="fin-detail-grid">
                <div>
                  <span>Título Solicitado</span>
                  <strong>{selected.titulo}</strong>
                </div>
                <div>
                  <span>Referencia Declarada</span>
                  <strong>{selected.arancelRecibo}</strong>
                </div>
                <div>
                  <span>Arancel</span>
                  <strong>
                    {selected.capituloHonor || Number(selected.pagoMonto) === 0
                      ? "B/. 0.00 (Exonerado Sigma Lambda)"
                      : `B/. ${Number(selected.pagoMonto).toFixed(2)}`}
                  </strong>
                </div>
                <div>
                  <span>Estado Actual</span>
                  <strong>{formatPaymentStatus(selected.pagoEstado).text}</strong>
                </div>
              </div>

              <section aria-label="Documentos del expediente" className="fin-documents">
                <h4>Comprobantes adjuntos</h4>
                {!selected.documentos?.length ? (
                  <p className="fin-documents-empty">No hay documentos registrados en este expediente.</p>
                ) : (
                  selected.documentos.map((document) => {
                    const preview = documentPreviews[document.documento_id];
                    return (
                      <article className="fin-document-item" key={document.documento_id}>
                        <div className="fin-document-info">
                          <strong>{document.tipo}</strong>
                          <span>{document.estado}</span>
                          {document.observaciones && <small>{document.observaciones}</small>}
                        </div>
                        {document.archivoDisponible ? (
                          <button
                            className="fin-document-open"
                            disabled={documentLoadingId === document.documento_id}
                            onClick={() => loadPaymentDocumentPreview(document)}
                            type="button"
                          >
                            {documentLoadingId === document.documento_id ? "Abriendo..." : preview ? "Actualizar vista" : "Ver archivo"}
                          </button>
                        ) : (
                          <span className="fin-document-missing">Archivo no disponible</span>
                        )}
                        {preview && (
                          <div className="fin-document-preview">
                            {preview.contentType === "application/pdf" ? (
                              <iframe src={preview.url} title={`Vista previa de ${document.tipo}`} />
                            ) : (
                              <img alt={`Vista previa de ${document.tipo}`} src={preview.url} />
                            )}
                          </div>
                        )}
                      </article>
                    );
                  })
                )}
              </section>

              {!canReviewPayment(selected) && (
                <div className="fin-readonly-notice" role="status">
                  Este expediente ya fue procesado por Finanzas o está esperando una corrección del estudiante.
                </div>
              )}

              <label className="fin-check-box">
                <input
                  checked={pazSalvoCheck}
                  onChange={(e) => { setPazSalvoCheck(e.target.checked); setModalHint(""); }}
                  type="checkbox"
                />
                <span>
                  {selected.capituloHonor || Number(selected.pagoMonto) === 0
                    ? "Confirmo la exoneración y certifico que el Paz y Salvo SIPAF está al día."
                    : "Certifico solvencia en matrícula, laboratorios y biblioteca (Paz y Salvo SIPAF al día)."}
                </span>
              </label>

              <div className="fin-field" style={{ marginBottom: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
                  <label>Nota contable (obligatoria solo si observa el recibo)</label>
                  <div className="quick-chips">
                    {["Referencia no localizada", "Monto incompleto", "Recibo ilegible"].map((preset) => (
                      <button
                        className="chip-preset"
                        key={preset}
                        onClick={() => { setFinComment(preset); setModalHint(""); }}
                        type="button"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  onChange={(e) => { setFinComment(e.target.value); setModalHint(""); }}
                  placeholder="Opcional al confirmar · Ej. Conciliado en estado bancario Banconal..."
                  rows={2}
                  style={{ border: "1px solid #cbd5e1", borderRadius: 6, padding: "8px 10px" }}
                  value={finComment}
                />
              </div>
            </div>

            <div className="fin-modal-foot">
              <button className="fin-btn-secondary" onClick={closeVerifyModal} type="button">
                Cancelar
              </button>
              <button
                className="fin-btn-danger"
                disabled={saving || !canReviewPayment(selected)}
                onClick={() => submitPaymentDecision("Rechazado")}
                type="button"
              >
                Observar pago
              </button>
              <button
                className="fin-btn-primary"
                disabled={saving || !canReviewPayment(selected)}
                onClick={() => submitPaymentDecision("Confirmado")}
                type="button"
              >
                <Icon name="check" size={14} />
                {selected.capituloHonor || Number(selected.pagoMonto) === 0
                  ? "Confirmar exoneración y enviar a SISEG"
                  : "Confirmar pago y enviar a SISEG"}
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
    <SipafFinanzasApp />
  </StrictMode>
);
