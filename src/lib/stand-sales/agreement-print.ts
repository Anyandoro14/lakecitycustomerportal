/** Injected on the agreement print sheet. Screen and print share the draft treatment. */
export const AGREEMENT_PRINT_CSS = `
.agreement-print-sheet {
  position: relative;
  background: #ffffff;
  color: #000000;
  overflow: hidden;
}
.agreement-print-sheet,
.agreement-print-sheet p,
.agreement-print-sheet h1,
.agreement-print-sheet h2,
.agreement-print-sheet li {
  color: #000000;
}
.agreement-print-sheet .draft-banner {
  border: 2px solid #000000;
  background: #ffffff;
  color: #000000;
  font-weight: 700;
  text-align: center;
  padding: 10px 12px;
}
.agreement-print-sheet .draft-watermark {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 88px;
  font-weight: 800;
  letter-spacing: 0.14em;
  color: rgba(0, 0, 0, 0.16);
  transform: rotate(-28deg);
  pointer-events: none;
  user-select: none;
}
.agreement-print-sheet .signature-block,
.agreement-print-sheet h1,
.agreement-print-sheet h2 {
  break-inside: avoid;
  page-break-inside: avoid;
}
.agreement-print-sheet .signature-block {
  margin-top: 1.25rem;
  border-top: 1px solid #000000;
  padding-top: 0.75rem;
}
@media print {
  @page { size: A4; margin: 16mm; }
  html, body {
    background: #ffffff !important;
    color: #000000 !important;
  }
  header, nav, footer, .no-print, button, [role="tablist"] {
    display: none !important;
  }
  .agreement-print-sheet {
    box-shadow: none !important;
    border: 0 !important;
    max-width: none !important;
  }
  .agreement-print-sheet .draft-watermark {
    position: fixed;
    color: rgba(0, 0, 0, 0.18);
  }
  .agreement-print-sheet h1,
  .agreement-print-sheet h2,
  .agreement-print-sheet .signature-block {
    break-inside: avoid;
    page-break-inside: avoid;
  }
}
`;
export function printAgreement(article: HTMLElement) {
  const frame = document.createElement("iframe");
  frame.title = "Agreement print document";
  frame.hidden = true;
  document.body.appendChild(frame);
  const printDocument = frame.contentDocument;
  const printWindow = frame.contentWindow;
  if (!printDocument || !printWindow) {
    frame.remove();
    return;
  }
  printDocument.open();
  printDocument.write(`<!doctype html><html><head><title>Agreement of Sale</title><style>
    :root { --print-paper: white; --print-ink: black; }
    @page { size: A4; margin: 20mm; }
    body { background: var(--print-paper); color: var(--print-ink); font: 12pt/1.6 Georgia, serif; }
    h1 { font-size: 22pt; text-align: center; margin: 0 0 12pt; } h2 { font-size: 12pt; }
    article { width: 100%; } .agreement-identity { break-inside: avoid; }
    p { overflow-wrap: anywhere; } .agreement-body { overflow-wrap: anywhere; font-size: 11pt; line-height: 1.65; }
    .agreement-identity { border-bottom: 1px solid var(--print-ink); padding-bottom: 12pt; margin-bottom: 16pt; }
    .agreement-ink-instruction { font: 9pt/1.6 Arial, sans-serif; text-align: center; }
    .agreement-block { margin-top: 12pt; } .agreement-block p { margin: 0; } .agreement-block p + p { margin-top: 3pt; }
    .agreement-section-heading { font-weight: bold; margin: 20pt 0 8pt; padding-bottom: 5pt; border-bottom: 1px solid var(--print-ink); break-after: avoid; }
    .agreement-subtitle { font: bold 9pt/1.5 Arial, sans-serif; text-align: center; }
    .agreement-divider { font-weight: bold; font-size: 10pt; }
    .agreement-signature-date { font-weight: bold; break-after: avoid; }
    button, nav { display: none; }
  </style></head><body></body></html>`);
  printDocument.close();
  printDocument.body.appendChild(article.cloneNode(true));
  printWindow.addEventListener("afterprint", () => frame.remove(), { once: true });
  printWindow.focus();
  printWindow.print();
}