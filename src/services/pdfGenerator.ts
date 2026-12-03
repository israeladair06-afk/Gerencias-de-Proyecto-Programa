import utpLogo from "../imports/utp-logo.png";

export type PdfField = {
  label: string;
  value: string;
  fullWidth?: boolean;
};

export type InstitutionalPdfOptions = {
  documentTitle: string;
  subtitle: string;
  code: string;
  issueDate: string;
  statusText: string;
  statusTone: "approved" | "pending" | "info";
  introText: string;
  fields: PdfField[];
  highlightBox?: {
    title: string;
    lines: string[];
  };
  footerNote?: string;
};

function escapeHtml(text: string): string {
  return String(text ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function openInstitutionalPdf(options: InstitutionalPdfOptions) {
  const logoSrc = new URL(utpLogo, window.location.href).href;
  const popup = window.open("", "_blank", "width=900,height=780");
  if (!popup) {
    alert("Por favor permita las ventanas emergentes para generar el documento PDF.");
    return;
  }

  const badgeColors =
    options.statusTone === "approved"
      ? { bg: "#e3f5ea", border: "#9bd3b0", text: "#1e6a3c" }
      : options.statusTone === "pending"
        ? { bg: "#fff5d6", border: "#ebd082", text: "#85600a" }
        : { bg: "#e6f3fa", border: "#a9d4ea", text: "#1e6185" };

  const fieldsHtml = options.fields
    .map(
      (f) => `
      <div class="field ${f.fullWidth ? "full" : ""}">
        <span class="field-label">${escapeHtml(f.label)}</span>
        <strong class="field-value">${escapeHtml(f.value)}</strong>
      </div>`
    )
    .join("");

  const highlightHtml = options.highlightBox
    ? `
      <section class="highlight-box">
        <h3>${escapeHtml(options.highlightBox.title)}</h3>
        ${options.highlightBox.lines.map((line) => `<p>${escapeHtml(line)}</p>`).join("")}
      </section>`
    : "";

  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(options.documentTitle)} - ${escapeHtml(options.code)}</title>
  <style>
    @page { size: letter; margin: 16mm 16mm 16mm 16mm; }
    * { box-sizing: border-box; }
    body {
      background: #eef1f4;
      color: #2c353d;
      font-family: "Segoe UI", Arial, Helvetica, sans-serif;
      margin: 0;
      padding: 24px 16px 40px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .toolbar {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
      margin: 0 auto 14px;
      max-width: 790px;
    }
    .toolbar button {
      background: #287da7;
      border: 0;
      border-radius: 4px;
      color: #fff;
      cursor: pointer;
      font-size: 13px;
      font-weight: 600;
      padding: 9px 16px;
    }
    .toolbar button.secondary {
      background: #e4e8ec;
      color: #3e4a52;
    }
    .sheet {
      background: #ffffff;
      border: 1px solid #d8e0e6;
      border-top: 6px solid #5a2d82;
      box-shadow: 0 8px 28px rgba(0, 0, 0, .08);
      margin: 0 auto;
      max-width: 790px;
      padding: 30px 36px 28px;
    }
    .doc-header {
      align-items: center;
      border-bottom: 2px solid #5a2d82;
      display: flex;
      gap: 18px;
      padding-bottom: 16px;
    }
    .doc-logo {
      height: 74px;
      object-fit: contain;
      width: 74px;
    }
    .doc-org { flex: 1; }
    .doc-org .republic {
      color: #6b7680;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 1px;
      text-transform: uppercase;
    }
    .doc-org h1 {
      color: #3a1d57;
      font-size: 18px;
      margin: 2px 0 3px;
    }
    .doc-org .sub {
      color: #4f5c66;
      font-size: 12px;
      font-weight: 600;
    }
    .doc-meta {
      text-align: right;
    }
    .doc-meta .code {
      background: #f3eff8;
      border: 1px solid #d9cbe9;
      border-radius: 4px;
      color: #4d2570;
      display: inline-block;
      font-family: Consolas, monospace;
      font-size: 12px;
      font-weight: 700;
      padding: 4px 9px;
    }
    .doc-meta .date {
      color: #6b7680;
      display: block;
      font-size: 11px;
      margin-top: 6px;
    }
    .title-bar {
      align-items: center;
      display: flex;
      justify-content: space-between;
      gap: 12px;
      margin: 20px 0 10px;
    }
    .title-bar h2 {
      color: #24313b;
      font-size: 17px;
      margin: 0;
    }
    .status-pill {
      background: ${badgeColors.bg};
      border: 1px solid ${badgeColors.border};
      border-radius: 20px;
      color: ${badgeColors.text};
      font-size: 11px;
      font-weight: 700;
      padding: 5px 13px;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .intro {
      color: #4a5660;
      font-size: 12.5px;
      line-height: 1.55;
      margin: 0 0 18px;
    }
    .fields-grid {
      border: 1px solid #dce3e8;
      border-radius: 6px;
      display: grid;
      grid-template-columns: 1fr 1fr;
      overflow: hidden;
    }
    .field {
      border-bottom: 1px solid #e6ecf0;
      border-right: 1px solid #e6ecf0;
      padding: 11px 14px;
    }
    .field:nth-child(even) { border-right: 0; }
    .field.full {
      border-right: 0;
      grid-column: 1 / -1;
    }
    .field-label {
      color: #727f89;
      display: block;
      font-size: 10px;
      font-weight: 700;
      margin-bottom: 4px;
      text-transform: uppercase;
    }
    .field-value {
      color: #26333d;
      display: block;
      font-size: 12.5px;
      font-weight: 600;
    }
    .highlight-box {
      background: #f4faf6;
      border: 1px solid #b9e2c7;
      border-left: 4px solid #27814b;
      border-radius: 5px;
      margin-top: 18px;
      padding: 13px 16px;
    }
    .highlight-box h3 {
      color: #1f6038;
      font-size: 13px;
      margin: 0 0 6px;
    }
    .highlight-box p {
      color: #2d4c39;
      font-size: 12px;
      line-height: 1.5;
      margin: 3px 0;
    }
    .signatures {
      display: grid;
      gap: 36px;
      grid-template-columns: 1fr 1fr;
      margin-top: 44px;
      text-align: center;
    }
    .sig-line {
      border-top: 1px solid #7d8992;
      color: #4f5c66;
      font-size: 11px;
      padding-top: 7px;
    }
    .doc-footer {
      border-top: 1px solid #e2e8ec;
      color: #76828b;
      display: flex;
      font-size: 10px;
      justify-content: space-between;
      margin-top: 28px;
      padding-top: 10px;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .toolbar { display: none; }
      .sheet { border: 0; border-top: 6px solid #5a2d82; box-shadow: none; max-width: none; padding: 14px 0 0; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="secondary" onclick="window.close()" type="button">Cerrar</button>
    <button onclick="window.print()" type="button">Guardar como PDF / Imprimir</button>
  </div>
  <article class="sheet">
    <header class="doc-header">
      <img alt="Logo Universidad Tecnológica de Panamá" class="doc-logo" src="${logoSrc}" />
      <div class="doc-org">
        <span class="republic">República de Panamá</span>
        <h1>UNIVERSIDAD TECNOLÓGICA DE PANAMÁ</h1>
        <span class="sub">${escapeHtml(options.subtitle)}</span>
      </div>
      <div class="doc-meta">
        <span class="code">${escapeHtml(options.code)}</span>
        <span class="date">Emitido: ${escapeHtml(options.issueDate)}</span>
      </div>
    </header>

    <div class="title-bar">
      <h2>${escapeHtml(options.documentTitle)}</h2>
      <span class="status-pill">${escapeHtml(options.statusText)}</span>
    </div>

    <p class="intro">${escapeHtml(options.introText)}</p>

    <section class="fields-grid">
      ${fieldsHtml}
    </section>

    ${highlightHtml}

    <div class="signatures">
      <div class="sig-line"><strong>Secretaría General / Secretaría Académica</strong><br />Universidad Tecnológica de Panamá</div>
      <div class="sig-line"><strong>Firma del Estudiante</strong><br />Verificación de conformidad</div>
    </div>

    <footer class="doc-footer">
      <span>${escapeHtml(options.footerNote || "Documento oficial generado por el Sistema de Matrícula UTP — DIPLO-UTP.")}</span>
      <span>© 2026 UTP — DITIC</span>
    </footer>
  </article>
  <script>
    window.addEventListener("load", function () {
      setTimeout(function () { window.print(); }, 250);
    });
  </script>
</body>
</html>`;

  popup.document.open();
  popup.document.write(html);
  popup.document.close();
}
