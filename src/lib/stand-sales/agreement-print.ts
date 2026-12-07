/** A separate print document prevents portal chrome or payment details entering the printout. */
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
    h1 { font-size: 22pt; } h2 { font-size: 16pt; }
    article { width: 100%; } .agreement-identity { break-inside: avoid; }
    p { overflow-wrap: anywhere; } .agreement-body { white-space: pre-wrap; overflow-wrap: anywhere; font-size: 10.5pt; line-height: 1.55; } button, nav { display: none; }
  </style></head><body></body></html>`);
  printDocument.close();
  printDocument.body.appendChild(article.cloneNode(true));
  printWindow.addEventListener("afterprint", () => frame.remove(), { once: true });
  printWindow.focus();
  printWindow.print();
}