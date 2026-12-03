import { StrictMode, useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import utpLogo from "../assets/utp-logo.png";
import { openInstitutionalPdf } from "../shared/pdfGenerator";
import type { StaffUser } from "../shared/types";
import { Icon, logoutServerSession, NotificationBell, ToastBanner, useLiveUpdates } from "../shared/ui";
import "./admin.css";

type AdminModule = "usuarios_roles" | "bitacora_auditoria" | "infraestructura_bd";

type ManagedUserRow = {
  usuario_id: number;
  cedula: string;
  nombre: string;
  correo: string;
  rol: string;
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

type DbStatusInfo = {
  connected: boolean;
  engine: string;
  database: string;
  host: string;
  counts: Record<string, number>;
};

const STORAGE_KEY = "utp_adm_session";

function DiticAdminConsoleApp() {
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

  // Active module & data
  const [module, setModule] = useState<AdminModule>("usuarios_roles");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [usersList, setUsersList] = useState<ManagedUserRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [dbStatus, setDbStatus] = useState<DbStatusInfo | null>(null);
  const [searchUser, setSearchUser] = useState("");
  const [roleFilter, setRoleFilter] = useState("Todos");
  const [searchAudit, setSearchAudit] = useState("");
  const [toast, setToast] = useState<{ msg: string; type: "success" | "warning" | "error" } | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  // New user modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newCedula, setNewCedula] = useState("");
  const [newNombre, setNewNombre] = useState("");
  const [newCorreo, setNewCorreo] = useState("");
  const [newRol, setNewRol] = useState("Revisor");

  // Lab generator
  const [labScenario, setLabScenario] = useState("aleatorio");
  const [generating, setGenerating] = useState(false);

  const loadAdminData = () => {
    fetch("/api/db/usuarios", { headers: { "x-user-role": "Administrador" } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && Array.isArray(d.usuarios)) setUsersList(d.usuarios);
      })
      .catch(() => {});

    fetch("/api/db/auditoria", { headers: { "x-user-role": "Administrador" } })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && Array.isArray(d.logs)) setAuditLogs(d.logs);
      })
      .catch(() => {});

    fetch("/api/db/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok) setDbStatus(d);
      })
      .catch(() => {});
  };

  useLiveUpdates(Boolean(user), user?.rol ?? "", user?.usuario_id, () => {
    loadAdminData();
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
          expectedRole: "Administrador",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok || data.user?.rol !== "Administrador") {
        setLoginError(data.error || "Credenciales inválidas para Consola DITIC.");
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
    await logoutServerSession("Administrador");
    sessionStorage.removeItem(STORAGE_KEY);
    setUser(null);
  };

  if (!user) {
    return (
      <div className="adm-login-screen">
        <header className="adm-login-topbar">
          <div className="adm-brand-row">
            <img alt="Logo UTP" src={utpLogo} />
            <span>DITIC UTP · Seguridad y Operaciones TI</span>
          </div>
          <a className="adm-hub-link" href="/">
            ← Directorio de Sistemas UTP
          </a>
        </header>

        <main className="adm-login-main">
          <div className="adm-login-box">
            <span className="adm-tag">Acceso para administradores DITIC</span>
            <h1>Seguridad y operaciones TI</h1>
            <p className="sub">
              Administre cuentas, roles y operación técnica. Este portal no participa en la aprobación de pagos ni en la revisión de diplomas.
            </p>

            {loginError && <div aria-live="polite" className="adm-error" role="alert">{loginError}</div>}

            <form onSubmit={handleLogin}>
              <div className="adm-field">
                <label htmlFor="adm-id">Cédula o correo institucional</label>
                <input autoComplete="username" id="adm-id" onChange={(e) => setCedula(e.target.value)} placeholder="Ingrese su cédula o correo" required value={cedula} />
              </div>
              <div className="adm-field">
                <label htmlFor="adm-pass">Contraseña</label>
                <input
                  autoComplete="current-password"
                  id="adm-pass"
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ingrese su contraseña"
                  required
                  type="password"
                  value={password}
                />
              </div>
              <button className="adm-btn-primary adm-login-submit" disabled={loginBusy} type="submit">
                <Icon name={loginBusy ? "clock" : "server"} size={15} />
                {loginBusy ? "Validando acceso..." : "Ingresar a DITIC"}
              </button>
            </form>

            <div className="adm-quick-fill">
              <button
                className="adm-btn-secondary"
                onClick={() => {
                  setCedula("8-730-3003");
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

  const handleUpdateUser = async (u: ManagedUserRow, changes: { rol?: string; activo?: boolean }) => {
    if (u.usuario_id === user.usuario_id) {
      setToast({
        msg: "Por seguridad no puede desactivar ni cambiar el rol de su propia sesión activa.",
        type: "warning",
      });
      return;
    }

    const res = await fetch("/api/db/usuarios/actualizar", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-user-role": "Administrador",
      },
      body: JSON.stringify({
        usuario_id: u.usuario_id,
        ...changes,
      }),
    });
    if (res.ok) {
      loadAdminData();
      setToast({
        msg: `Cuenta "${u.nombre}" actualizada.`,
        type: "success",
      });
    }
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/db/usuarios", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-user-role": "Administrador",
      },
      body: JSON.stringify({
        cedula: newCedula,
        nombre: newNombre,
        correo: newCorreo,
        rol: newRol,
      }),
    });
    const data = await res.json();
    if (res.ok && data?.ok) {
      setShowCreateModal(false);
      setNewCedula("");
      setNewNombre("");
      setNewCorreo("");
      loadAdminData();
      setToast({ msg: "Cuenta creada (clave inicial: 123456).", type: "success" });
    } else {
      setToast({ msg: data?.error || "No fue posible registrar el usuario.", type: "error" });
    }
  };

  const handleLabGenerateStudent = async () => {
    setGenerating(true);
    try {
      const res = await fetch("/api/db/generar-aleatorio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ escenario: labScenario }),
      });
      const data = await res.json();
      if (data?.ok && data.estudiante) {
        loadAdminData();
        setToast({
          msg: `Estudiante creado: ${data.estudiante.nombres} ${data.estudiante.apellidos} (${data.estudiante.cedula})`,
          type: "success",
        });
      }
    } finally {
      setGenerating(false);
    }
  };

  const exportAuditPdf = () => {
    openInstitutionalPdf({
      documentTitle: "Informe Técnico de Auditoría y Seguridad RBAC — DITIC",
      subtitle: "Dirección General de Tecnología de la Información y Comunicaciones (DITIC)",
      code: `DITIC-AUD-${new Date().getFullYear()}`,
      issueDate: new Date().toLocaleDateString("es-PA"),
      statusText: "SISTEMA AUDITADO",
      statusTone: "info",
      accentColor: "#0284c7",
      introText:
        "Certificación técnica del estado operativo de los cuatro sistemas desacoplados del ecosistema DIPLO-UTP v2.0 y su base de datos transaccional PostgreSQL 18:",
      fields: [
        { label: "Administrador Responsable", value: `${user.nombre} (${user.cedula})` },
        { label: "Motor de Base de Datos", value: `${dbStatus?.engine || "PostgreSQL 18"} (${dbStatus?.database || "diploutp"})` },
        { label: "Cuentas Registradas (RBAC)", value: `${usersList.length} usuarios` },
        { label: "Eventos en Bitácora (RF-12)", value: `${auditLogs.length} transiciones registradas` },
        { label: "Aislamiento de Sistemas", value: "4 portales independientes (Estudiante, SIPAF, SISEG, DITIC)", fullWidth: true },
      ],
      highlightBox: {
        title: "Segmentación Lógica y Control de Acceso Basado en Roles",
        lines: [
          "Cada subsistema valida estrictamente el rol del token de sesión tanto en cliente como en el middleware PostgreSQL.",
          "Las transiciones entre Finanzas, Secretaría General y el Portal Estudiantil quedan firmadas en historial_estados.",
        ],
      },
    });
  };

  const filteredUsers = usersList.filter((u) => {
    const q = searchUser.trim().toLowerCase();
    const matchQ =
      !q ||
      u.nombre.toLowerCase().includes(q) ||
      u.cedula.toLowerCase().includes(q) ||
      u.correo.toLowerCase().includes(q);
    const matchRole = roleFilter === "Todos" || u.rol === roleFilter;
    return matchQ && matchRole;
  });

  const filteredLogs = auditLogs.filter((l) => {
    const q = searchAudit.trim().toLowerCase();
    return (
      !q ||
      l.numero_solicitud.toLowerCase().includes(q) ||
      l.usuario.toLowerCase().includes(q) ||
      l.comentario.toLowerCase().includes(q) ||
      l.estado_nuevo.toLowerCase().includes(q)
    );
  });

  const systemAccessLabel = (rol: string) => {
    if (rol === "Estudiante") return "Matrícula UTP";
    if (rol === "Finanzas") return "SIPAF Finanzas";
    if (rol === "Revisor") return "SISEG Secretaría";
    return "Consola DITIC";
  };

  const transitionTone = (estadoNuevo: string) => {
    if (estadoNuevo === "Aprobada") return "ok";
    if (estadoNuevo === "Entregada") return "purple";
    if (estadoNuevo === "Requiere correccion") return "warn";
    if (estadoNuevo === "Rechazada") return "off";
    return "info";
  };

  return (
    <div className="adm-shell">
      {toast && <ToastBanner message={toast.msg} onClose={() => setToast(null)} type={toast.type} />}

      <header className="adm-topbar">
        <div style={{ display: "flex", alignItems: "center", height: "100%" }}>
          <button
            aria-label="Menú"
            className="adm-mobile-btn"
            onClick={() => setMobileOpen((v) => !v)}
            type="button"
          >
            <Icon name="menu" size={18} />
          </button>
          <div className="adm-topbar-brand">
            <img alt="Logo UTP" src={utpLogo} />
            <div>
              <strong>DITIC ADMIN</strong>
              <span>Roles y Auditoría</span>
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <a className="adm-hub-link" href="/">
            <Icon name="external" size={13} /> Sistemas UTP
          </a>
          <NotificationBell refreshKey={refreshTick} role={user.rol} usuarioId={user.usuario_id} />
          <button
            className="adm-btn-secondary"
            onClick={handleLogout}
            style={{ background: "rgba(255,255,255,.08)", borderColor: "rgba(255,255,255,.2)", color: "#fff", minHeight: 30, padding: "0 10px" }}
            type="button"
          >
            <Icon name="logout" size={13} /> Salir
          </button>
        </div>
      </header>

      <aside className={`adm-sidebar ${mobileOpen ? "open" : ""}`}>
        <div className="adm-user-card">
          <strong>{user.nombre}</strong>
          <span>{user.area_cargo || "Administrador DITIC"}</span>
          <small style={{ color: "#94a3b8", display: "block", fontSize: 10.5, marginTop: 3 }}>
            ID: {user.cedula}
          </small>
        </div>

        <div className="adm-nav-label">Gobernanza TI</div>
        <button
          className={`adm-nav-btn ${module === "usuarios_roles" ? "active" : ""}`}
          onClick={() => { setModule("usuarios_roles"); setMobileOpen(false); }}
          type="button"
        >
          <Icon name="user" size={15} /> Usuarios y Roles
        </button>
        <button
          className={`adm-nav-btn ${module === "bitacora_auditoria" ? "active" : ""}`}
          onClick={() => { setModule("bitacora_auditoria"); setMobileOpen(false); }}
          type="button"
        >
          <Icon name="list" size={15} /> Bitácora de Auditoría
        </button>
        <button
          className={`adm-nav-btn ${module === "infraestructura_bd" ? "active" : ""}`}
          onClick={() => { setModule("infraestructura_bd"); setMobileOpen(false); }}
          type="button"
        >
          <Icon name="server" size={15} /> Base de Datos y Red
        </button>
      </aside>

      <main className="adm-main">
        {module === "usuarios_roles" && (
          <>
            <div className="adm-header-row">
              <div>
                <h1>Control de Identidades y Permisos RBAC</h1>
                <p>Administre a qué sistema independiente tiene acceso cada cuenta institucional.</p>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="adm-btn-secondary" onClick={exportAuditPdf} type="button">
                  <Icon name="download" size={13} /> Informe PDF
                </button>
                <button className="adm-btn-primary" onClick={() => setShowCreateModal(true)} type="button">
                  + Nuevo Usuario
                </button>
              </div>
            </div>

            <div className="adm-kpi-grid">
              <div className="adm-kpi">
                <span>Total Cuentas</span>
                <strong>{usersList.length}</strong>
                <small>Registradas</small>
              </div>
              <div className="adm-kpi">
                <span>Estudiantes</span>
                <strong>{usersList.filter((u) => u.rol === "Estudiante").length}</strong>
                <small>Matrícula UTP</small>
              </div>
              <div className="adm-kpi">
                <span>Finanzas / SISEG</span>
                <strong>{usersList.filter((u) => u.rol === "Finanzas" || u.rol === "Revisor").length}</strong>
                <small>Operadores</small>
              </div>
              <div className="adm-kpi">
                <span>Cuentas Activas</span>
                <strong>{usersList.filter((u) => u.activo).length}</strong>
                <small>Habilitadas</small>
              </div>
            </div>

            <section className="adm-card">
              <div className="adm-card-head">
                <div className="role-tabs">
                  {["Todos", "Estudiante", "Finanzas", "Revisor", "Administrador"].map((rTab) => (
                    <button
                      className={`role-tab ${roleFilter === rTab ? "active" : ""}`}
                      key={rTab}
                      onClick={() => setRoleFilter(rTab)}
                      type="button"
                    >
                      {rTab === "Revisor" ? "Secretaría" : rTab}
                    </button>
                  ))}
                </div>
                <input
                  onChange={(e) => setSearchUser(e.target.value)}
                  placeholder="Buscar por nombre, cédula o correo..."
                  style={{ border: "1px solid #cbd5e1", borderRadius: 6, height: 33, padding: "0 10px", width: 260 }}
                  value={searchUser}
                />
              </div>

              <table className="adm-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Cédula</th>
                    <th>Usuario</th>
                    <th>Rol Asignado</th>
                    <th>Sistema</th>
                    <th>Estado</th>
                    <th>Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => {
                    const isSelf = u.usuario_id === user.usuario_id;
                    return (
                      <tr key={u.usuario_id}>
                        <td>#{u.usuario_id}</td>
                        <td><strong>{u.cedula}</strong></td>
                        <td>
                          <strong>{u.nombre}</strong>
                          <div style={{ color: "#64748b", fontSize: 11 }}>{u.correo}</div>
                        </td>
                        <td>
                          <select
                            disabled={isSelf}
                            onChange={(e) => handleUpdateUser(u, { rol: e.target.value })}
                            style={{ border: "1px solid #cbd5e1", borderRadius: 5, height: 30, padding: "0 7px", fontSize: 11.5 }}
                            value={u.rol}
                          >
                            <option value="Estudiante">Estudiante</option>
                            <option value="Finanzas">Finanzas (SIPAF)</option>
                            <option value="Revisor">Revisor (Secretaría)</option>
                            <option value="Administrador">Administrador (DITIC)</option>
                          </select>
                        </td>
                        <td><span className="pill info">{systemAccessLabel(u.rol)}</span></td>
                        <td>
                          <span className={`pill ${u.activo ? "ok" : "off"}`}>
                            {u.activo ? "Activa" : "Suspendida"}
                          </span>
                        </td>
                        <td>
                          {isSelf ? (
                            <span style={{ color: "#94a3b8", fontSize: 11 }}>Sesión actual</span>
                          ) : (
                            <button
                              className="adm-btn-secondary"
                              onClick={() => handleUpdateUser(u, { activo: !u.activo })}
                              style={{ minHeight: 28, fontSize: 11, padding: "0 10px" }}
                              type="button"
                            >
                              {u.activo ? "Suspender" : "Activar"}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          </>
        )}

        {module === "bitacora_auditoria" && (
          <>
            <div className="adm-header-row">
              <div>
                <h1>Bitácora Transaccional de Estados (RF-12)</h1>
                <p>Trazabilidad firmada de eventos entre Estudiante, Finanzas y Secretaría General.</p>
              </div>
              <button className="adm-btn-primary" onClick={exportAuditPdf} type="button">
                <Icon name="download" size={13} /> Exportar PDF
              </button>
            </div>

            <section className="adm-card">
              <div className="adm-card-head">
                <h2>Eventos Registrados ({filteredLogs.length})</h2>
                <input
                  onChange={(e) => setSearchAudit(e.target.value)}
                  placeholder="Filtrar por solicitud, operador o estado..."
                  style={{ border: "1px solid #cbd5e1", borderRadius: 6, height: 33, padding: "0 10px", width: 280 }}
                  value={searchAudit}
                />
              </div>

              <table className="adm-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Fecha</th>
                    <th>Solicitud</th>
                    <th>Operador</th>
                    <th>Transición</th>
                    <th>Detalle</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLogs.map((log) => (
                    <tr key={log.historial_id}>
                      <td>#{log.historial_id}</td>
                      <td style={{ whiteSpace: "nowrap" }}>{log.fecha}</td>
                      <td><strong style={{ color: "#0284c7" }}>{log.numero_solicitud}</strong></td>
                      <td>
                        <strong>{log.usuario}</strong>
                        <div style={{ color: "#64748b", fontSize: 10.5 }}>{log.rol}</div>
                      </td>
                      <td>
                        <span className={`pill ${transitionTone(log.estado_nuevo)}`}>
                          {log.estado_anterior} → {log.estado_nuevo}
                        </span>
                      </td>
                      <td>{log.comentario}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )}

        {module === "infraestructura_bd" && (
          <>
            <div className="adm-header-row">
              <div>
                <h1>PostgreSQL 18, Segmentación VLAN y Laboratorio</h1>
                <p>Estado en tiempo real de las 8 tablas transaccionales del ecosistema DIPLO-UTP.</p>
              </div>
            </div>

            <section className="adm-card">
              <div className="adm-card-head">
                <h2>
                  {dbStatus?.engine || "PostgreSQL 18"} · Base <code>{dbStatus?.database || "diploutp"}</code> ({dbStatus?.host || "localhost:5432"})
                </h2>
                <span className="pill ok">Sincronizado</span>
              </div>

              <div className="db-counts-grid">
                {Object.entries(dbStatus?.counts || {}).map(([tbl, count]) => (
                  <div className="db-table-box" key={tbl}>
                    <code>{tbl}</code>
                    <strong>{count}</strong>
                    <span style={{ color: "#64748b", fontSize: 10.5 }}>registros</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="adm-card">
              <div className="adm-card-head">
                <div>
                  <h2>Generador de Estudiantes de Laboratorio</h2>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <select
                    onChange={(e) => setLabScenario(e.target.value)}
                    style={{ border: "1px solid #cbd5e1", borderRadius: 6, height: 34, padding: "0 10px", fontSize: 12 }}
                    value={labScenario}
                  >
                    <option value="aleatorio">Escenario aleatorio</option>
                    <option value="licenciatura_completa">Cumple Licenciatura (148 cr.)</option>
                    <option value="ingenieria_completa">Cumple Ingeniería (178 cr.)</option>
                    <option value="incompleto">Con requisitos pendientes</option>
                  </select>
                  <button
                    className="adm-btn-primary"
                    disabled={generating}
                    onClick={handleLabGenerateStudent}
                    type="button"
                  >
                    {generating ? "Insertando..." : "+ Insertar Estudiante"}
                  </button>
                </div>
              </div>

              <table className="adm-table">
                <thead>
                  <tr>
                    <th>VLAN Institucional</th>
                    <th>Subred</th>
                    <th>Sistema Alojado</th>
                    <th>Política de Aislamiento</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>VLAN 10 — Portal Estudiantil</strong></td>
                    <td>10.20.10.0/24</td>
                    <td>Matrícula UTP (/estudiante.html)</td>
                    <td>Acceso público TLS 1.3 exclusivo rol Estudiante</td>
                  </tr>
                  <tr>
                    <td><strong>VLAN 20 — Red Administrativa</strong></td>
                    <td>10.20.20.0/24</td>
                    <td>SIPAF Finanzas y SISEG Secretaría</td>
                    <td>Intranet segmentada por rol operativo</td>
                  </tr>
                  <tr>
                    <td><strong>VLAN 30 — Gestión TI DITIC</strong></td>
                    <td>10.20.30.0/24</td>
                    <td>Consola DITIC Admin (/admin.html)</td>
                    <td>Restringido a administradores de seguridad</td>
                  </tr>
                  <tr>
                    <td><strong>VLAN 40 — Datos Críticos</strong></td>
                    <td>10.20.40.0/24</td>
                    <td>Clúster PostgreSQL 18 (diploutp:5432)</td>
                    <td>Aislado de Internet; acceso interno autenticado</td>
                  </tr>
                </tbody>
              </table>
            </section>
          </>
        )}
      </main>

      {showCreateModal && (
        <div className="adm-modal-backdrop" onClick={() => setShowCreateModal(false)}>
          <div className="adm-modal" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 15 }}>Nuevo Usuario Institucional</h3>
              <button
                onClick={() => setShowCreateModal(false)}
                style={{ background: "transparent", border: 0, color: "#64748b", cursor: "pointer" }}
                type="button"
              >
                <Icon name="x" size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateUser}>
              <div className="adm-field">
                <label>Cédula de Identidad</label>
                <input
                  onChange={(e) => setNewCedula(e.target.value)}
                  placeholder="Ej. 8-890-1420"
                  required
                  value={newCedula}
                />
              </div>
              <div className="adm-field">
                <label>Nombre Completo</label>
                <input
                  onChange={(e) => setNewNombre(e.target.value)}
                  placeholder="Ej. Licda. Patricia Gómez"
                  required
                  value={newNombre}
                />
              </div>
              <div className="adm-field">
                <label>Correo Institucional (@utp.ac.pa)</label>
                <input
                  onChange={(e) => setNewCorreo(e.target.value)}
                  placeholder="patricia.gomez@utp.ac.pa"
                  required
                  type="email"
                  value={newCorreo}
                />
              </div>
              <div className="adm-field">
                <label>Rol y Sistema Asignado</label>
                <select onChange={(e) => setNewRol(e.target.value)} value={newRol}>
                  <option value="Revisor">Secretaría General — Sistema SISEG</option>
                  <option value="Finanzas">Área Financiera — Sistema SIPAF</option>
                  <option value="Administrador">Administrador — Consola DITIC</option>
                  <option value="Estudiante">Estudiante — Matrícula UTP</option>
                </select>
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 16 }}>
                <button className="adm-btn-secondary" onClick={() => setShowCreateModal(false)} type="button">
                  Cancelar
                </button>
                <button className="adm-btn-primary" type="submit">
                  Crear Cuenta
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <DiticAdminConsoleApp />
  </StrictMode>
);
