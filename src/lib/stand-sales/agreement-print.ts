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
