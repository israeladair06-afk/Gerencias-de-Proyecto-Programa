import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import utpLogo from "../assets/utp-logo.png";
import { Icon } from "../shared/ui";
import "./hub.css";

function HubApp() {
  const [dbStats, setDbStats] = useState<any>(null);

  useEffect(() => {
    const load = () => {
      fetch("/api/db/status")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.ok) setDbStats(d);
        })
        .catch(() => {});
    };
    load();
    const timer = setInterval(load, 10000);
    return () => clearInterval(timer);
  }, []);

  const systems = [
    {
      name: "Portal Estudiantil de Diplomas",
      code: "SERVICIOS ESTUDIANTILES",
      role: "Estudiantes de pregrado",
      group: "student",
      description: "Inicia y consulta tu solicitud de diploma desde tu perfil estudiantil.",
      url: "/estudiante.html",
      accent: "#226a94",
      icon: "graduation" as const,
      userDemo: "3-749-2120",
      features: [
        "Prevalidación automática de créditos, Servicio Social e Inglés CEL",
        "Registro de solicitud de diploma y subsanación en línea de observaciones",
        "Seguimiento en tiempo real y descarga de Orden de Retiro en PDF oficial",
      ],
    },
    {
      name: "Sistema Financiero y Paz y Salvo",
      code: "SIPAF FINANZAS",
      role: "Dirección General de Finanzas",
      group: "workflow",
      description: "Verifica pagos, exoneraciones y el estado de paz y salvo.",
      url: "/finanzas.html",
      accent: "#0f766e",
      icon: "card" as const,
      userDemo: "8-720-2002",
      features: [
        "Conciliación de recibos Banco Nacional, Caja UTP y exoneraciones de honor",
        "Gestión en tiempo real del estado Paz y Salvo económico estudiantil",
        "Liberación automática del candado financiero hacia Secretaría General",
      ],
    },
    {
      name: "Secretaría General y Títulos",
      code: "SISEG SECRETARÍA",
      role: "Analistas de Revisión Curricular",
      group: "workflow",
      description: "Valida requisitos académicos, emite órdenes y gestiona entregas.",
      url: "/secretaria.html",
      accent: "#5a2d82",
      icon: "document" as const,
      userDemo: "8-710-1001",
      features: [
        "Auditoría reglamentaria de créditos con candado de validación financiera",
        "Programación de fecha y ventanilla de retiro notificada al instante",
        "Control de agenda de entregas y acta oficial de retiro físico en ventanilla",
      ],
    },
    {
      name: "Consola de Seguridad y Operaciones",
      code: "DITIC ADMIN",
      role: "Administradores de TI y Seguridad",
      group: "platform",
      description: "Administra identidades, permisos y operación técnica del ecosistema.",
      url: "/admin.html",
      accent: "#0284c7",
      icon: "shield" as const,
      userDemo: "8-730-3003",
      features: [
        "Control de identidades RBAC, asignación de roles y estado de cuentas",
        "Bitácora inmutable de transiciones de estado firmadas por operador",
        "Monitoreo de tablas PostgreSQL 18 y generador sintético de laboratorio",
      ],
    },
  ];
  const studentSystems = systems.filter((system) => system.group === "student");
  const workflowSystems = systems.filter((system) => system.group === "workflow");
  const platformSystems = systems.filter((system) => system.group === "platform");
  const renderSystemCard = (sys: (typeof systems)[number]) => {
    const isStudentPortal = sys.group === "student";

    return (
      <article
        className={`hub-card${isStudentPortal ? " hub-card-student" : ""}`}
        key={sys.code}
        style={{ borderTopColor: sys.accent }}
      >
        <div className="hub-card-main">
          <div className="hub-card-head">
            <div className="hub-icon" style={{ background: `${sys.accent}14`, color: sys.accent }}>
              <Icon name={sys.icon} size={22} />
            </div>
            <div className="hub-card-titles">
              <span className="hub-code" style={{ color: sys.accent }}>{sys.code}</span>
              <h3>{sys.name}</h3>
            </div>
          </div>
          <span className="hub-role-badge"><Icon name="user" size={13} />{sys.role}</span>
          <p className="hub-card-description">{sys.description}</p>
          <ul className="hub-features">
            {sys.features.map((feature) => (
              <li key={feature}><Icon name="check" size={14} />{feature}</li>
            ))}
          </ul>
        </div>

        <div className={`hub-card-foot${isStudentPortal ? " hub-card-access" : ""}`}>
          {isStudentPortal && (
            <div className="hub-access-heading">
              <span><Icon name="lock" size={18} /></span>
              <div>
                <strong>Acceso al portal</strong>
                <small>Ingresa con tu cuenta estudiantil para gestionar tu solicitud y consultar su avance.</small>
              </div>
            </div>
          )}
          <details className="hub-demo">
            <summary><Icon name="key" size={14} /> Credenciales de prueba</summary>
            <span>{sys.userDemo} <small>· Clave: 123456</small></span>
          </details>
          <div className="hub-actions">
            <a aria-label={`Ingresar a ${sys.name}`} className="hub-btn-primary" href={sys.url} style={{ background: sys.accent }}>
              Ingresar <Icon name="chevronRight" size={15} />
            </a>
            <a
              aria-label={`Abrir ${sys.name} en una nueva pestaña`}
              className="hub-btn-external"
              href={sys.url}
              rel="noreferrer"
              target="_blank"
              title="Abrir en una nueva pestaña"
            >
              <Icon name="external" size={15} />
            </a>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="hub-shell">
      <header className="hub-header">
        <div className="hub-header-inner">
          <div className="hub-brand">
            <img alt="Logo UTP" src={utpLogo} />
            <div>
              <span>UNIVERSIDAD TECNOLÓGICA DE PANAMÁ</span>
              <strong>Servicios Institucionales</strong>
            </div>
          </div>
          <div aria-live="polite" className="hub-db-pill" role="status">
            <span className={`dot ${dbStats?.connected ? "ok" : ""}`} />
            <span className="hub-db-copy">
              <strong>{dbStats?.connected ? "Conexión activa" : "Verificando conexión"}</strong>
              <small>
                {dbStats?.connected
                  ? "Servicios institucionales disponibles"
                  : "Comprobando disponibilidad del sistema"}
              </small>
            </span>
          </div>
        </div>
      </header>

      <main className="hub-main">
        <nav aria-label="Ruta de navegación" className="hub-breadcrumb">
          <span>Inicio</span>
          <Icon name="chevronRight" size={14} />
          <strong>Servicios digitales</strong>
        </nav>

        <section className="hub-hero">
          <div className="hub-hero-copy">
            <span className="hub-eyebrow">UNIVERSIDAD TECNOLÓGICA DE PANAMÁ</span>
            <h1>Gestión de diplomas<br />y servicios institucionales</h1>
            <p>
              Accede al portal que corresponde a tu función y acompaña cada etapa del trámite con información actualizada.
            </p>
          </div>
          <div className="hub-hero-aside">
            <div className="hub-hero-icon"><Icon name="document" size={25} /></div>
            <strong>Un proceso coordinado</strong>
            <span>Portales independientes para cada área, conectados por el estado del trámite.</span>
          </div>
        </section>

        <section aria-labelledby="hub-flow-title" className="hub-workflow">
          <div className="hub-section-heading">
            <div>
              <span className="hub-section-kicker">TRÁMITE DE DIPLOMA</span>
              <h2 id="hub-flow-title">Un proceso, cuatro etapas</h2>
            </div>
            <p>El expediente avanza entre las áreas responsables hasta quedar listo para retiro.</p>
          </div>
          <div aria-label="Etapas del trámite de diploma" className="hub-flow-strip">
            <div className="flow-step"><span className="flow-number">01</span><span>Solicitud estudiantil</span></div>
            <Icon name="chevronRight" size={17} />
            <div className="flow-step"><span className="flow-number">02</span><span>Aval financiero SIPAF</span></div>
            <Icon name="chevronRight" size={17} />
            <div className="flow-step"><span className="flow-number">03</span><span>Auditoría académica</span></div>
            <Icon name="chevronRight" size={17} />
            <div className="flow-step"><span className="flow-number">04</span><span>Orden y entrega</span></div>
          </div>
        </section>

        <section aria-labelledby="hub-systems-title" className="hub-systems-section">
          <div className="hub-section-heading hub-systems-heading">
            <div>
              <span className="hub-section-kicker">ACCESO POR PERFIL</span>
              <h2 id="hub-systems-title">Sistemas disponibles</h2>
            </div>
            <p>Estudiantes, áreas administrativas y soporte institucional tienen accesos separados.</p>
          </div>
          <section aria-labelledby="hub-student-title" className="hub-role-group">
            <div className="hub-role-heading">
              <span className="hub-role-marker student"><Icon name="graduation" size={17} /></span>
              <div>
                <h3 id="hub-student-title">Portal para estudiantes</h3>
                <p>Solicita tu diploma y consulta el avance del trámite.</p>
              </div>
            </div>
            <div className="hub-grid hub-grid-student">{studentSystems.map(renderSystemCard)}</div>
          </section>

          <section aria-labelledby="hub-workflow-systems-title" className="hub-role-group">
            <div className="hub-role-heading">
              <span className="hub-role-marker administration"><Icon name="document" size={17} /></span>
              <div>
                <h3 id="hub-workflow-systems-title">Administración del trámite</h3>
                <p>Finanzas valida primero el pago; después, Secretaría revisa los requisitos y programa la entrega.</p>
              </div>
            </div>
            <div className="hub-grid">{workflowSystems.map(renderSystemCard)}</div>
          </section>

          <section aria-labelledby="hub-platform-title" className="hub-role-group hub-platform-group">
            <div className="hub-role-heading">
              <span className="hub-role-marker platform"><Icon name="shield" size={17} /></span>
              <div>
                <h3 id="hub-platform-title">Administración de plataforma</h3>
                <p>Herramientas técnicas para gestionar accesos y operación institucional.</p>
              </div>
            </div>
            <div className="hub-grid hub-grid-platform">{platformSystems.map(renderSystemCard)}</div>
          </section>
        </section>
      </main>

      <footer className="hub-footer">
        <span>© 2026 Universidad Tecnológica de Panamá</span>
        <span className="hub-footer-divider" />
        <span>Gestión institucional de diplomas</span>
      </footer>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HubApp />
  </StrictMode>
);
