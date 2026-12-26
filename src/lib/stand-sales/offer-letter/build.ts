// LakeCity Offer to Purchase PDF, locked format (owner, 12 December 2026).
// Reference: templates/offer-letter/LOCKED_reference_offer_stand_3567.pdf (built by build_offer_3567.py and
// add_fields_3567.py). Every block, wording, size and field below mirrors that reference; only the per-buyer
// values change. Change the wording only when the owner changes the locked format.
import { PDFDocument, PDFName, PDFBool } from "pdf-lib";
import {
  CondPageBreak,
  ImageFlowable,
  Paragraph,
  Spacer,
  Table,
  embedFonts,
  esc,
  hex,
  layoutStory,
  textWidth,
  type Anchor,
  type Cell,
  type Flowable,
  type Fonts,
  type ParaStyle,
  type Story,
  type TableCommand,
} from "./layout";
import { firstInstalmentDue, longDate, offerLetterFigures, ordinal, sqm, usd, type OfferLetterFigures } from "./figures";
import { OFFER_LETTER_FIELD_NAMES, joinNames, offerLetterFileName, type OfferLetterInput, type OfferLetterPerson } from "./input";

export { OFFER_LETTER_FIELD_NAMES, joinNames, offerLetterFileName };
export type { OfferLetterInput, OfferLetterPerson };
import { offerTermsContent } from "../../../../supabase/functions/_shared/offer-terms.ts";
import { ZIKIMALL_REGION_NOTE, ZIKIMALL_URL, zikimallProofNote, zikimallSteps } from "../zikimall";
import { BANK_ACCOUNT_NUMBER, BANK_NAME, ECOCASH_MERCHANT_CODE, PROOF_OF_PAYMENT_NOTE, UNLOCK_NOTICE } from "../payment-options";
import { PROOF_OF_PAYMENT_EMAIL } from "../proof-of-payment";

export const SELLER = {
  name: "Warwickshire (Private) Limited",
  tradingAs: "trading as Lake City",
  address: "128 Domboshava Road, Borrowdale, Harare",
  country: "Zimbabwe",
  email: PROOF_OF_PAYMENT_EMAIL,
} as const;

const MM = 72 / 25.4;
const PAGE = { width: 595.2755905511812, height: 841.8897637795277 };
const LM = 18 * MM;
const RM = 18 * MM;
const TM = 16 * MM;
const BM = 18 * MM;
const CW = PAGE.width - LM - RM;

const GREEN = "#0b412f";
const GOLD = "#dda23c";
const INK = "#1f2421";
const SOFT = "#eef3f1";
const RULE = "#d9e0dd";
const GREY = "#5b6560";
const WHITE = "#ffffff";

function styles() {
  const body: ParaStyle = { font: "R", size: 9.6, leading: 13, color: INK, spaceAfter: 3 };
  return {
    body,
    small: { ...body, size: 8.2, leading: 10.5, color: GREY } as ParaStyle,
    h2: { font: "B", size: 11.5, leading: 14, color: GREEN, spaceBefore: 9, spaceAfter: 5 } as ParaStyle,
    lbl: { font: "R", size: 9, leading: 12, color: INK } as ParaStyle,
    val: { font: "B", size: 9.4, leading: 12, color: INK } as ParaStyle,
    cell: { ...body, size: 9.2, leading: 12, spaceAfter: 0 } as ParaStyle,
    cellb: { ...body, font: "B", size: 9.2, leading: 12, spaceAfter: 0 } as ParaStyle,
    cellr: { ...body, size: 9.2, leading: 12, spaceAfter: 0, align: "right" } as ParaStyle,
    cellrb: { ...body, font: "B", size: 9.2, leading: 12, spaceAfter: 0, align: "right" } as ParaStyle,
    title: { font: "B", size: 19, leading: 23, color: GREEN } as ParaStyle,
    sub: { ...body, font: "I", color: GREY } as ParaStyle,
    hdrRight: { ...body, align: "right", leading: 12.5 } as ParaStyle,
    bh: { font: "B", size: 10, leading: 13, color: GREEN, spaceAfter: 3 } as ParaStyle,
    dp: { ...body, spaceAfter: 4 } as ParaStyle,
  };
}

const BLANK = '<font color="#9aa8a2">______________________________________</font>';
const SIG_LINE = '<font color="#9aa8a2">______________________________</font>';

function present(value: string | null | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Lays out the letter. Exported for tests: returns the anchors where fillable fields go. */
export interface BuildOptions {
  /** Receives every string drawn, with its 1-based page number (tests use it to check page placement). */
  onText?: (page: number, text: string) => void;
}

export async function buildOfferLetterPdf(input: OfferLetterInput, logoJpeg: Uint8Array, options: BuildOptions = {}): Promise<Uint8Array> {
  const figures = offerLetterFigures(input.sizeSqm, input.priceCents, {
    standNumber: input.standNumber,
    section: input.section,
    estate: input.estate,
    tier: input.tier,
    pricePerSqmCents: input.pricePerSqmCents,
  });
  const isLakeview = figures.estate === "lakeview";
  const firstDue = firstInstalmentDue(input.offerDate, figures.dueDay);
  const stand = esc(input.standNumber.trim());
  const doc = await PDFDocument.create();
  doc.setTitle(`Offer to Purchase: Stand ${input.standNumber.trim()}`);
  doc.setAuthor(SELLER.name);
  doc.setProducer("LakeCity customer portal");
  doc.setCreator("LakeCity stand wizard");
  const fonts = await embedFonts(doc);
  const logo = await doc.embedJpg(logoJpeg);
  const S = styles();
  const P = (markup: string, style: ParaStyle, anchors: string[] = []) => new Paragraph(fonts, markup, style, anchors);
  const story: Story = [];

  // Header
  const logoW = 58 * MM;
  const logoH = (58 * MM * logo.height) / logo.width;
  story.push(new Table(
    [[new ImageFlowable(logo, logoW, logoH), P(`<font color="#0b412f"><b>${SELLER.name}</b></font><br/>${SELLER.tradingAs}<br/>${SELLER.address}<br/>${SELLER.country}`, S.hdrRight)]],
    [CW * 0.5, CW * 0.5],
    [
      { op: "VALIGN", from: [0, 0], to: [-1, -1], value: "MIDDLE" },
      { op: "LEFTPADDING", from: [0, 0], to: [-1, -1], value: 0 },
      { op: "RIGHTPADDING", from: [0, 0], to: [-1, -1], value: 0 },
    ],
  ));
  story.push(new Spacer(1, 5 * MM));
  story.push(P(`OFFER TO PURCHASE: STAND ${stand}`, S.title));
  story.push(P("(Purchaser to read and understand the terms of offer)", S.sub));
  story.push(new Spacer(1, 1.5 * MM));
  story.push(new Table([[""]], [CW], [{ op: "BACKGROUND", from: [0, 0], to: [-1, -1], color: GOLD }], { rowHeights: [1.2] }));

  const kv = (rows: Array<[string, string, string?]>) => {
    const c1 = 52 * MM;
    const data: Cell[][] = rows.map(([label, value, field]) => [P(label, S.lbl), P(value, S.val, field ? [field] : [])]);
    return new Table(data, [c1, CW - c1], [
      { op: "VALIGN", from: [0, 0], to: [-1, -1], value: "MIDDLE" },
      { op: "LINEBELOW", from: [0, 0], to: [-1, -2], width: 0.3, color: RULE },
      { op: "TOPPADDING", from: [0, 0], to: [-1, -1], value: 4.2 },
      { op: "BOTTOMPADDING", from: [0, 0], to: [-1, -1], value: 4.2 },
      { op: "LEFTPADDING", from: [0, 0], to: [-1, -1], value: 4 },
      { op: "BACKGROUND", from: [0, 0], to: [0, -1], color: SOFT },
    ]);
  };
  const filled = (value: string | null | undefined) => (present(value) ? esc(present(value)) : BLANK);
  const blank = (): string => BLANK;

  story.push(P("Seller", S.h2));
  story.push(kv([
    ["Seller", `${SELLER.name}, ${SELLER.tradingAs}`],
    ["Office address", `${SELLER.address}, ${SELLER.country}`],
    ["Email", SELLER.email],
  ]));

  const buyer = input.purchaser;
  story.push(P("Purchaser Personal Description", S.h2));
  story.push(kv([
    ["I/We", esc(present(buyer.fullName))],
    ["D.O.B", blank(), "purchaser_dob"],
    ["I.D NO. / Passport No.", blank(), "purchaser_id"],
    ["Residential Address", filled(buyer.address)],
    ["Cell No.", filled(buyer.phone)],
    ["Bus", blank(), "purchaser_bus"],
    ["Email Address", filled(buyer.email)],
    ["Alternative Residential Address or Postal Address", blank(), "purchaser_alt_address"],
    ["Source of Funds", blank(), "source_of_funds"],
  ]));

  const kin = input.nextOfKin ?? null;
  story.push(P("Details of Next Of Kin", S.h2));
  story.push(kv([
    ["Full Name", filled(kin?.fullName)],
    ["D.O.B", blank(), "nok_dob"],
    ["I.D NO.", blank(), "nok_id"],
    ["Residential Address", blank(), "nok_address"],
    ["Cell No.", blank(), "nok_cell"],
    ["Bus", blank(), "nok_bus"],
    ["Email Address", blank(), "nok_email"],
    ["Alternative Residential Address or Postal Address", blank(), "nok_alt_address"],
  ]));

  const section = present(input.section);
  const estateLabel = isLakeview ? "LakeView Park" : "Kumvura estate";
  story.push(P("The Property", S.h2));
  story.push(kv([
    ["Stand Number", stand],
    ["Estate / Section", section ? `${estateLabel} · Section ${esc(section)}` : estateLabel],
    ["Measuring", `${sqm(figures.sizeSqm)} square metres`],
    ["Land use", esc(present(input.landUse) || "Residential")],
  ]));

  const monthly = usd(figures.monthlyCents);
  story.push(new Spacer(1, 4 * MM));
  story.push(P(`Having fully satisfied myself with all conditions relating to the said property, its sale, and the terms of finance for the purchase thereof, I/we hereby agree to purchase Stand Number <b>${stand}</b> measuring <b>${figures.sizeSqm}</b> square metres at a total purchase price of <b>USD${usd(figures.priceCents)}</b> (inclusive of VAT).`, S.body));
  story.push(new Spacer(1, 1.5 * MM));
  story.push(P(
    isLakeview
      ? `I/We further agree to pay a deposit of <b>USD${usd(figures.depositCents)}</b> (schedule: 2 × USD$2,500.00 over 60 days — Period 0 at 0% interest; Period 1 where 10% p.a. reducing-balance interest begins) followed by <b>${figures.termMonths}</b> equal monthly installments of <b>USD${monthly}</b> (Periods 2–50 of 51) at <b>10% p.a. reducing-balance interest</b>, with penalty-free early settlement, until the full purchase price has been settled. ` +
        `Monthly instalments are due on the <b>${ordinal(figures.dueDay)}</b> of every month, with the first scheduled payment date on <b>${longDate(firstDue)}</b>.`
      : `I/We further agree to pay a deposit of <b>USD${usd(figures.depositCents)}</b> followed by minimum monthly installments of <b>USD${monthly}</b> over a period of <b>${figures.termMonths}</b> months, until the full purchase price has been settled. ` +
        `Monthly instalments of <b>${monthly}</b> begin the month after this offer. They are due on the <b>${ordinal(figures.dueDay)}</b> of every month, and your first monthly instalment is due on <b>${longDate(firstDue)}</b>.`,
    S.body,
  ));

  // Price and payment terms
  story.push(P("Price and Payment Terms", S.h2));
  const schedule = isLakeview
    ? `${figures.termMonths} equal monthly instalments of ${monthly} due on the ${ordinal(figures.dueDay)} (Periods 2–50 of 51).`
    : figures.finalInstalmentCents === figures.monthlyCents
      ? `${figures.termMonths} monthly instalments of ${monthly} due on the ${ordinal(figures.dueDay)}.`
      : `${figures.termMonths} monthly instalments of ${monthly} due on the ${ordinal(figures.dueDay)}. The last instalment is ${usd(figures.finalInstalmentCents)}.`;
  const priceRows: Array<[string, string]> = isLakeview
    ? [
        ["Stand price incl. VAT", usd(figures.priceCents)],
        ["of which VAT at 15.5%", usd(figures.vatCents)],
        ["Price excl. VAT", usd(figures.netCents)],
        ["Deposit", `${usd(figures.depositCents)} (2 × $2,500.00 over 60 days)`],
        ["Agreement of Sale legal fee", usd(figures.legalFeeCents)],
        ["Due now", usd(figures.dueNowCents)],
        ["Balance", usd(figures.balanceCents)],
        ["Interest", "10% p.a. reducing-balance (penalty-free early settlement)"],
        ["Instalments", schedule],
        ["Transfer and conveyancing costs", "TBC"],
      ]
    : [
        ["Stand price incl. VAT", usd(figures.priceCents)],
        ["of which VAT at 15.5%", usd(figures.vatCents)],
        ["Price excl. VAT", usd(figures.netCents)],
        ["Deposit", usd(figures.depositCents)],
        ["Agreement of Sale legal fee", usd(figures.legalFeeCents)],
        ["Due now", usd(figures.dueNowCents)],
        ["Balance", usd(figures.balanceCents)],
        ["Instalments", schedule],
        ["Transfer and conveyancing costs", "TBC"],
      ];
  const bold = new Set(["Due now", "Stand price incl. VAT", "Balance"]);
  const priceData: Cell[][] = [[P("Item", { ...S.cellb, color: WHITE }), P("Amount (USD)", { ...S.cellrb, color: WHITE })]];
  for (const [label, value] of priceRows) {
    priceData.push([P(label, bold.has(label) ? S.cellb : S.cell), P(value, bold.has(label) ? S.cellrb : S.cellr)]);
  }
  story.push(new Table(priceData, [CW * 0.5, CW * 0.5], [
    { op: "BACKGROUND", from: [0, 0], to: [-1, 0], color: GREEN },
    { op: "LINEBELOW", from: [0, 1], to: [-1, -1], width: 0.3, color: RULE },
    { op: "VALIGN", from: [0, 0], to: [-1, -1], value: "MIDDLE" },
    { op: "TOPPADDING", from: [0, 0], to: [-1, -1], value: 4.5 },
    { op: "BOTTOMPADDING", from: [0, 0], to: [-1, -1], value: 4.5 },
    { op: "LEFTPADDING", from: [0, 0], to: [-1, -1], value: 6 },
    { op: "RIGHTPADDING", from: [0, 0], to: [-1, -1], value: 6 },
    { op: "BACKGROUND", from: [0, 6], to: [-1, 6], color: "#fbf3e2" },
  ], { repeatRows: 1 }));
  story.push(new Spacer(1, 1.5 * MM));
  story.push(P(`Due now = Deposit ${usd(figures.depositCents)} + Agreement of Sale legal fee ${usd(figures.legalFeeCents)}. The legal fee is added to the amount due now and is not taken off the balance. Balance = stand price − deposit.`, S.small));

  // Terms
  const box = (items: Flowable[]) => new Table([[items]], [CW], [
    { op: "BOX", from: [0, 0], to: [-1, -1], width: 0.6, color: "#c9d4cf" },
    { op: "LEFTPADDING", from: [0, 0], to: [-1, -1], value: 8 },
    { op: "RIGHTPADDING", from: [0, 0], to: [-1, -1], value: 8 },
    { op: "TOPPADDING", from: [0, 0], to: [-1, -1], value: 6 },
    { op: "BOTTOMPADDING", from: [0, 0], to: [-1, -1], value: 7 },
  ]);
  const tick = (text: string) => {
    const square = new Table([[""]], [3.6 * MM], [{ op: "BOX", from: [0, 0], to: [-1, -1], width: 0.8, color: INK }], { rowHeights: [3.6 * MM] });
    return new Table([[square, P(`<b>${text}</b>`, S.cell)]], [7 * MM, CW - 7 * MM - 16], [
      { op: "VALIGN", from: [0, 0], to: [-1, -1], value: "MIDDLE" },
      { op: "LEFTPADDING", from: [0, 0], to: [-1, -1], value: 0 },
      { op: "TOPPADDING", from: [0, 0], to: [-1, -1], value: 4 },
    ]);
  };
  const names = esc(present(buyer.fullName));
  const terms = offerTermsContent(present(buyer.fullName), figures.termMonths);

  story.push(P("Offer to Purchase terms", S.h2));
  story.push(P("Please read the terms below before you tick each box.", S.small));
  story.push(new Spacer(1, 1.5 * MM));
  story.push(box([
    P(terms.legalFee.heading, S.bh),
    P(esc(terms.legalFee.text), S.body),
    tick("I have read and agree to the non-refundable $500.00 Agreement of Sale preparation fee."),
  ]));
  story.push(new Spacer(1, 3 * MM));

  const clauses: Flowable[] = terms.conditions.clauses.map((clause, i) => new Table(
    [[P(`${i + 1}.`, S.cell), P(esc(clause), S.cell)]],
    [7 * MM, CW - 7 * MM - 16],
    [
      { op: "VALIGN", from: [0, 0], to: [-1, -1], value: "TOP" },
      { op: "LEFTPADDING", from: [0, 0], to: [-1, -1], value: 0 },
      { op: "TOPPADDING", from: [0, 0], to: [-1, -1], value: 1.5 },
      { op: "BOTTOMPADDING", from: [0, 0], to: [-1, -1], value: 1.5 },
    ],
  ));
  story.push(box([
    P(terms.conditions.heading, S.bh),
    P(`I/We <b>${names}</b> agree to the following conditions:`, S.body),
    new Spacer(1, 1 * MM),
    ...clauses,
    new Spacer(1, 1 * MM),
    tick(`I have read and agree to conditions 1 to ${terms.conditions.clauses.length}.`),
  ]));
  story.push(new Spacer(1, 3 * MM));

  const dp = [
    `10) I/We <b>${names}</b> consent to Warwickshire (Private) Limited collecting, recording, storing, using and otherwise processing the personal information provided in this Offer to Purchase and any other information subsequently provided in connection with the purchase of the property.`,
    `I/We <b>${names}</b> further consent to Warwickshire (Private) Limited sharing such personal information, where reasonably necessary for purposes connected with this transaction, with its legal practitioners, conveyancers, financial institutions, regulatory and statutory authorities, service providers and other parties involved in the administration, financing, transfer or registration of the property.`,
    "Warwickshire (Private) Limited shall process and safeguard such personal information in accordance with applicable data protection laws and shall not use or disclose the information for purposes unrelated to the transaction except where required or permitted by law.",
  ];
  story.push(box([
    P("Data Protection", S.bh),
    ...dp.map((text) => P(text, S.dp)),
    tick("I have read and give the data protection consent in clause 10."),
  ]));
  story.push(new Spacer(1, 3 * MM));
  story.push(P("Payments made towards a stand (deposit, legal fee, instalments) are not refundable, unless the agreement of sale is cancelled, in which case the terms of the cancelled agreement apply. Warwickshire PVT Ltd.", S.small));

  // How to pay (the wizard's Pay-step wording)
  const due = usd(figures.dueNowCents);
  story.push(P(`How to Pay the Amount Due Now (USD ${due.replace("$", "")})`, S.h2));
  const steps = zikimallSteps(input.standNumber.trim()).map((step, i) => `${i + 1}. ${i === 0 ? `Open ZikiMall (${ZIKIMALL_URL}).` : step}`).join(" ");
  const pay: Cell[][] = [
    [P("<b>ZikiMall</b>", S.cell), P(esc(ZIKIMALL_REGION_NOTE) + "<br/>" + esc(steps) + "<br/>" + esc(zikimallProofNote(input.standNumber.trim())), S.cell)],
    [P(`<b>Bank deposit (${BANK_NAME})</b>`, S.cell), P(
      `Deposit or transfer the amount due to the LakeCity ${BANK_NAME} account, then email your proof of payment to ${PROOF_OF_PAYMENT_EMAIL}.<br/>Bank: ${BANK_NAME} · Account number: ${BANK_ACCOUNT_NUMBER}<br/>1. Deposit at any bank branch, or make a transfer, to the ${BANK_NAME} account ${BANK_ACCOUNT_NUMBER}. 2. Use your stand number ${stand} as the reference. 3. Pay the exact amount due: ${due}. 4. Keep the deposit slip or transfer confirmation. It is your proof of payment.`,
      S.cell,
    )],
    [P("<b>EcoCash</b>", S.cell), P(
      `Pay the amount due to the LakeCity EcoCash merchant code, then email your proof of payment to ${PROOF_OF_PAYMENT_EMAIL}.<br/>Merchant code: ${ECOCASH_MERCHANT_CODE}<br/>1. Open your EcoCash menu or app and choose to pay a merchant. 2. Enter the merchant code ${ECOCASH_MERCHANT_CODE}. 3. Enter the exact amount due: ${due}. 4. Keep the confirmation SMS. It is your proof of payment.`,
      S.cell,
    )],
  ];
  story.push(new Table(pay, [34 * MM, CW - 34 * MM], [
    { op: "VALIGN", from: [0, 0], to: [-1, -1], value: "TOP" },
    { op: "BACKGROUND", from: [0, 0], to: [0, -1], color: SOFT },
    { op: "LINEBELOW", from: [0, 0], to: [-1, -2], width: 0.3, color: RULE },
    { op: "TOPPADDING", from: [0, 0], to: [-1, -1], value: 5 },
    { op: "BOTTOMPADDING", from: [0, 0], to: [-1, -1], value: 5 },
  ]));
  story.push(new Spacer(1, 1.5 * MM));
  story.push(P(esc(PROOF_OF_PAYMENT_NOTE), S.body));
  story.push(P(esc(UNLOCK_NOTICE), S.small));

  // Signatures: no Designation line, no "For Official Use Only" block.
  const left: Flowable[] = [
    P(SIG_LINE, S.body, ["purchaser_signature"]), P("<b>Signature - Purchaser</b>", S.cell), new Spacer(1, 7 * MM),
    P(`<b>${names}</b>`, S.cell), P("Name - Purchaser", S.cell), new Spacer(1, 7 * MM),
    P(SIG_LINE, S.body, ["purchaser_date"]), P("Date", S.cell),
  ];
  const right: Flowable[] = [
    P(SIG_LINE, S.body, ["warwickshire_signature"]), P("<b>Signature - On behalf of Warwickshire (Pvt) Ltd</b>", S.cell), new Spacer(1, 7 * MM),
    P(SIG_LINE, S.body, ["warwickshire_name"]), P("Name - On behalf of Warwickshire (Pvt) Ltd", S.cell), new Spacer(1, 7 * MM),
    P(SIG_LINE, S.body, ["warwickshire_date"]), P("Date", S.cell),
  ];
  // 24 Dec 2026: "Signed at ... 2026" line and its 3 AcroForm fields removed per Alex (17 fields total).
  story.push(new CondPageBreak(85 * MM));
  story.push(P("Signatures", S.h2));
  story.push(new Spacer(1, 6 * MM));
  story.push(new Table([[left, right]], [CW / 2, CW / 2], [
    { op: "VALIGN", from: [0, 0], to: [-1, -1], value: "TOP" },
    { op: "LEFTPADDING", from: [0, 0], to: [-1, -1], value: 0 },
  ]));

  const footerText = `Offer to Purchase: Stand ${input.standNumber.trim()}`;
  const { pages, anchors } = layoutStory(doc, fonts, { ...PAGE, left: LM, right: RM, top: TM, bottom: BM }, story, options.onText, (page, n) => {
    const W = PAGE.width;
    const H = PAGE.height;
    page.drawRectangle({ x: 0, y: H - 6 * MM, width: W, height: 6 * MM, color: hex(GREEN) });
    page.drawRectangle({ x: 0, y: H - 7.2 * MM, width: W, height: 1.2 * MM, color: hex(GOLD) });
    page.drawLine({ start: { x: LM, y: 13 * MM }, end: { x: W - RM, y: 13 * MM }, thickness: 0.8, color: hex(GOLD) });
    const left = `${SELLER.name}, ${SELLER.tradingAs}  ·  ${SELLER.address}`;
    page.drawText(left, { x: LM, y: 9 * MM, size: 7.8, font: fonts.R, color: hex(GREY) });
    options.onText?.(n, left);
    const right = `${footerText}  ·  Page ${n}`;
    page.drawText(right, { x: W - RM - textWidth(fonts, "R", 7.8, right), y: 9 * MM, size: 7.8, font: fonts.R, color: hex(GREY) });
    options.onText?.(n, right);
  });

  addFields(doc, pages, fonts, anchors, input);
  return doc.save({ updateFieldAppearances: true });
}

// Field boxes, as add_fields_3567.py places them from each blank line's text box:
// top = text top − padTop, bottom = text top + box height + 2. Text top = baseline + 0.718 × size.
const FIELD_PAD_TOP: Record<string, number> = {
  purchaser_signature: 16,
  warwickshire_signature: 16,
  warwickshire_name: 11,
  purchaser_date: 11,
  warwickshire_date: 11,
};
const PAGE1_X0 = 202.4;
const PAGE1_X1 = 401.0;

function addFields(doc: PDFDocument, pages: ReturnType<PDFDocument["getPages"]>, fonts: Fonts, anchors: Anchor[], input: OfferLetterInput) {
  const form = doc.getForm();
  const prefill: Record<string, string> = {
    purchaser_dob: present(input.purchaser.dateOfBirth),
    purchaser_id: present(input.purchaser.idNumber),
    purchaser_bus: present(input.purchaser.businessPhone),
    purchaser_alt_address: present(input.purchaser.alternativeAddress),
    source_of_funds: present(input.purchaser.sourceOfFunds),
    nok_dob: present(input.nextOfKin?.dateOfBirth),
    nok_id: present(input.nextOfKin?.idNumber),
    nok_address: present(input.nextOfKin?.address),
    nok_cell: present(input.nextOfKin?.phone),
    nok_bus: present(input.nextOfKin?.businessPhone),
    nok_email: present(input.nextOfKin?.email),
    nok_alt_address: present(input.nextOfKin?.alternativeAddress),
  };
  const byName = new Map(anchors.map((a) => [a.name, a]));
  for (const name of OFFER_LETTER_FIELD_NAMES) {
    const a = byName.get(name);
    if (!a) throw new Error(`Offer letter field ${name} has no line.`);
    const onFirstPage = a.page === 0;
    const boxH = onFirstPage ? 8.7 : 0.925 * a.size;
    const padTop = FIELD_PAD_TOP[name] ?? 9;
    const textTop = a.baseline + 0.718 * a.size;
    const x0 = onFirstPage ? PAGE1_X0 : round2(a.x0);
    const x1 = onFirstPage ? PAGE1_X1 : round2(a.x1);
    const y1 = round2(textTop + padTop);
    const y0 = round2(textTop - boxH - 2);
    const field = form.createTextField(name);
    if (prefill[name]) field.setText(prefill[name]);
    field.addToPage(pages[a.page], {
      x: x0,
      y: y0,
      width: x1 - x0,
      height: y1 - y0,
      borderWidth: 0,
      backgroundColor: undefined,
      borderColor: undefined,
      textColor: hex("#000000"),
      font: fonts.R,
    });
    field.setFontSize(10);
  }
  form.acroForm.dict.set(PDFName.of("NeedAppearances"), PDFBool.True);
}

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

export type { OfferLetterFigures };
