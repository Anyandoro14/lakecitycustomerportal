// Memorandum of Agreement of Sale, from the Warwickshire / LakeCity template.
// Year of the agreement is 2026. The balance is paid in 48 monthly instalments.
// Buyer name, phone, address, email, stand number, and signers come from the wizard record.
// Seller phone is not in the template and is not invented here.

import { HARE_OFFICE_ADDRESS } from "./stand-sales-office.ts";
import { formatUsd, type StandQuote } from "./stand-pricing.ts";
import { firstInstalmentDue, longDate } from "./instalment-dates.ts";

export type { StandQuote };

export const SALE_AGREEMENT_YEAR = 2026;
export const SALE_AGREEMENT_MONTHS = 48;
export const SELLER_NAME = "WARWICKSHIRE (PRIVATE) LIMITED";
export const SELLER_EMAIL = "info@lakecity.co.zw";

export interface SaleAgreementInput {
  standNumber: string;
  purchaserName: string;
  purchaserPhone: string;
  purchaserEmail: string;
  purchaserAddress: string;
  /** ID or passport number from the saved offer. */
  purchaserIdNumber?: string;
  sizeSqm: number | null;
  witnesses: string[];
  quote: StandQuote | null;
  /** Offer submission time. Falls back to quote.quotedAt. */
  offerSubmittedAt?: string | null;
  /** Free text from the offer. Shown on screen beside the other offer details; not part of the printed agreement text. */
  sourceOfFunds?: string;
  purchaser2?: { name: string; phone?: string; email?: string; address?: string; idNumber?: string } | null;
}

function blank(value: string | null | undefined, missing: string): string {
  const clean = String(value ?? "").trim();
  return clean || missing;
}

function money(cents: number | null | undefined): string {
  return cents == null ? "____________" : formatUsd(cents);
}

function sizeText(sizeSqm: number | null): string {
  if (sizeSqm == null || !Number.isFinite(sizeSqm)) return "____________";
  return String(sizeSqm);
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function calendarParts(iso: string | null | undefined): { year: number; month: number; day: number } | null {
  const day = String(iso ?? "").slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const date = Number(match[3]);
  if (month < 1 || month > 12 || date < 1 || date > 31) return null;
  const utc = new Date(Date.UTC(year, month - 1, date));
  if (utc.getUTCFullYear() !== year || utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== date) return null;
  return { year, month, day: date };
}

export function formatOfferDate(iso: string | null | undefined): string | null {
  const parts = calendarParts(iso);
  if (!parts) return null;
  return `${parts.day} ${MONTHS[parts.month - 1]} ${parts.year}`;
}

/**
 * The first instalment: the 5th of the calendar month after the offer date, the same rule as the Offer to Purchase
 * letter (instalment-dates.ts). 12 Dec 2026 gives "5 January 2027"; an offer on 3 Mar gives "5 April"; every
 * December offer rolls to January, whatever the day.
 */
export function firstInstalmentDate(iso: string | null | undefined): string | null {
  const parts = calendarParts(iso);
  return parts ? longDate(firstInstalmentDue(parts)) : null;
}

function instalmentClause(quote: StandQuote | null, offerSubmittedAt: string | null | undefined): string {
  const start = firstInstalmentDate(offerSubmittedAt ?? quote?.quotedAt) ?? String(SALE_AGREEMENT_YEAR);
  if (!quote) {
    return `Balance of USD ____________ to be paid in installments of USD ____________ each over FORTY EIGHT (${SALE_AGREEMENT_MONTHS}) months, due on the 5th of each month, with effect from ${start}. The last instalment is USD ____________.`;
  }
  if (quote.estate === "lakeview" || (quote.interestRateBps ?? 0) > 0) {
    return `Balance of ${formatUsd(quote.balanceCents)} to be paid in FORTY NINE (${quote.termMonths}) equal monthly installments of ${formatUsd(quote.monthlyCents)} each at 10% p.a. reducing-balance interest (Periods 2–50 of 51, with penalty-free early settlement), due on the ${quote.dueDay}th of each month, with effect from ${start}.`;
  }
  return `Balance of ${formatUsd(quote.balanceCents)} to be paid in installments of ${formatUsd(quote.monthlyCents)} each over FORTY EIGHT (${SALE_AGREEMENT_MONTHS}) months, due on the 5th of each month, with effect from ${start}. The last instalment is ${formatUsd(quote.lastInstalmentCents)}.`;
}

function dateOfSale(offerSubmittedAt: string | null | undefined, quote: StandQuote | null): string {
  const label = formatOfferDate(offerSubmittedAt ?? quote?.quotedAt);
  if (!label) return "The date of sale shall be the date of signing this Agreement.";
  return `The date of sale is ${label}, the date the purchaser submitted the offer for this stand.`;
}

export function renderSaleAgreement(input: SaleAgreementInput): string {
  const stand = blank(input.standNumber, "____________");
  const name = blank(input.purchaserName, "____________");
  const phone = blank(input.purchaserPhone, "____________");
  const email = blank(input.purchaserEmail, "____________");
  const address = blank(input.purchaserAddress, "____________");
  const size = sizeText(input.sizeSqm);
  const witnessLines = [0, 1].map((index) => (index + 1) + ". Name: " + blank(input.witnesses[index], "________________") + "  ID or passport no: ________________  Signature: _______________________");
  const price = money(input.quote?.priceCents);
  const deposit = money(input.quote?.depositCents);

  return [
    "MEMORANDUM OF AGREEMENT OF SALE",
    "",
    "Entered into between:",
    "",
    `SELLER: ${SELLER_NAME}`,
    "Or its nominee",
    "",
    `ADDRESS: ${HARE_OFFICE_ADDRESS}`,
    "CONTACT NO: ____________",
    `EMAIL ADDRESS: ${SELLER_EMAIL}`,
    "",
    "(henceforth referred to as “the Seller”)",
    "",
    "AND",
    "",
    `PURCHASER 1: ${name}`,
    `ID OR PASSPORT NO: ${blank(input.purchaserIdNumber, "____________")}`,
    `ADDRESS: ${address}`,
    `CONTACT NO: ${phone}`,
    `EMAIL ADDRESS: ${email}`,
    "",
    ...(input.purchaser2?.name?.trim() ? [
      `PURCHASER 2: ${input.purchaser2.name.trim()}`,
      `ID OR PASSPORT NO: ${blank(input.purchaser2.idNumber, "____________")}`,
      `ADDRESS: ${blank(input.purchaser2.address, "____________")}`,
      `CONTACT NO: ${blank(input.purchaser2.phone, "____________")}`,
      `EMAIL ADDRESS: ${blank(input.purchaser2.email, "____________")}`,
    ] : ["PURCHASER 2: Not applicable"]),
    "",
    "Henceforth referred to as the Purchaser",
    "",
    "a) Whereas the Seller is the owner of a certain piece of land situate in the District of Salisbury called",
    "",
    "CERTAIN: Piece of land situate in the District of Salisbury",
    "CALLED: WARWICK",
    "MEASURING: 829,6984 hectares",
    "Held under Deed of transfer No. 3919/86 dated the 30th of June 1986.",
    "",
    "Hereinafter referred to as the land",
    "",
    "Whereas the Seller has an Approved Subdivision Permit Number MW/03/20 over the said land which land is currently being Surveyed and pegged",
    "",
    `And whereas the Seller is desirous of selling one of the stands created by the said Subdivision Permit known as STAND ${stand} measuring ${size} Square Meters herein referred to as the stand.`,
    "",
    "The Purchaser is aware that the process of providing services to the Stand is in progress at the time of signing and when complete, the Stand will be fully developed.",
    "",
    "The Purchaser is further aware that their funds are part of the proceeds to be used by the Seller or its Agents to develop the Stand and that the Purchasers grants their approval to such use unreservedly.",
    "",
    "AND WHEREAS the Purchaser desire to purchase said Stand in the Township created by the said subdivision on certain terms and conditions as set out hereinafter:",
    "",
    "NOW THEREFORE THE PARTIES AGREE AS FOLLOWS:",
    "",
    `The Seller hereby sells to the Purchaser who hereby purchase Stand ${stand} measuring ${size} Square Meters being a VACANT STAND.`,
    "",
    "DATE OF SALE",
    dateOfSale(input.offerSubmittedAt, input.quote),
    "",
    "PRICE AND TERMS OF PAYMENT",
    `The purchase price of the property is ${price} INCLUSIVE OF 15.5% VAT and exclusive of endowment fees to be paid in CASH to the Seller as follows:`,
    `Deposit of ${deposit} paid on signing of this agreement`,
    instalmentClause(input.quote, input.offerSubmittedAt),
    "",
    "OCCUPATION AND POSSESSION",
    "The date of occupation shall be on payment of full Purchase Price.",
    "",
    "RISK AND PROFIT",
    "4.1 The risk and profit in the Stand shall pass to the Purchaser from the date of occupation.",
    "4.2 The Purchaser shall be responsible for the payment of Vat, Endowment, rates in advance, sewerage, water, electrical connection fees, and any other development levies and services which may be due in respect of the Stand as from date when the risk and profit in the Stand passes to the Purchaser.",
    "",
    "TRANSFER",
    "Transfer of the Stand from the Seller to the Purchaser shall be done by the Seller’s nominated legal practitioners, Messrs CHIGWANDA LEGAL PRACTITIONERS.",
    "",
    "DOMICILIUM CITANDI ET EXECUTANDI",
    `All notices intended for the Purchaser shall be sent to him by registered mail to ${address}, which address he selects as his domicilium citandi and any notices shall be deemed to have been delivered to the Purchaser fourteen (14) days from the date of posting thereof by the Seller or his agent.`,
    "",
    "SELLER’S OBLIGATION",
    "To actively and continuously pursue the Servicing of the Stand and to use all reasonable endeavors to ensure that said servicing is duly completed expeditiously.",
    "To implement the following within forty-eight (48) months from the date of this Agreement:",
    "To form and grade the proposed road in terms of the said Permit to the specification approved by and to the satisfaction of Zvimba Rural District Council.",
    "7.22 To expeditiously proceed with all necessary procedures to tender transfer of the Stand thereof to the Purchaser.",
    "7.23 subject to clause 4.2 herein to generally abide by the terms and condition of the said Permit.",
    "",
    "PURCHASER’S OBLIGATIONS",
    "The Purchaser hereby abide by the following:",
    "THAT the property shall be used for residential purposes only.",
    "THAT plans of all buildings to be erected on the property shall be submitted to Zvimba Rural District Council for approval and no buildings shall be erected other than in accordance with the plans so approved.",
    "THAT buildings erected on the Stand shall not be occupied until:",
    "Construction of approved buildings has been completed thereof.",
    "Payment of 10% of the value of the Stand being Endowment fee to the Seller when called upon to do so.",
    "The Stand is sold to them subject to any claim by Zvimba Rural District Council to any servitudes over the Stand for public utility as and when they are required.",
    "",
    "JURISDICTION",
    "The parties consent to the jurisdiction of the Magistrates court for the province of Mashonaland held at Harare for the purpose of any legal proceedings which may be instituted hereunder or in terms of, or incidental to this Agreement provided an aggrieved party may at its option elect to institute proceedings in the High Court of Zimbabwe held at Harare.",
    "",
    "11. The Seller warrants that:",
    "There are no mining or third party claims of whatever nature which exists or will exist against the Stand as at the date of the sale of the Stand to the Purchaser which will in any way affect or diminish the Purchaser’ rights of the ownership, beneficial enjoyment or right of use of occupation and disposal of the Stand.",
    "The Seller has no knowledge of any intention of the Government of Zimbabwe, any other authority, individual or group of individuals to designate, occupy or otherwise acquire the Stand or any portion thereof.",
    "The Seller is not aware of the existence of any facts or circumstances not declared to the Purchaser in terms of this agreement which inhibit or delay the granting of authority for the establishment of the Township or the transfer of the Stand to the Purchaser.",
    "",
    "The failure by either party to enforce the terms and conditions of this agreement on the granting of any extension or latitude by either party to the other within which time to perform any obligations in terms of this Agreement shall not be deemed to be a waiver of such party’s rights in terms of this Agreement.",
    "",
    "The parties hereto acknowledge that this agreement constitutes the entire Agreement between them and that no other conditions, stipulations, warranties or representatives whatsoever have been made by either party or their agents or other than such as may be included herein or reduced to writing and signed by the parties.",
    "",
    "The Stand is sold as it is and the Purchasers acknowledges that they have made himself fully acquainted with the Stand, with any servitude, lease or leases to which it is subject, with its nature, extent, boundaries, beacons and locality and with all terms and conditions of user imposed by the Town Planning Authority or any other Board, body authority or person whomsoever, and whether or not this area contains roads vested in the Government or any other authority, statutory or otherwise.",
    "",
    "14. DEFAULT",
    "14.1 Notwithstanding any extension of time or other concession given by the Seller to the Purchaser, if the Purchaser fails to observe or perform any of the Purchasers’ obligations under this agreement, in particular failure to pay the Purchase Price in terms of clause 2 herein and fails to rectify any such breach within Thirty days (30) days of dispatch of written notice by the Seller; the Seller shall be entitled without prejudice to the Seller’s rights to:",
    "(a) Cancel the agreement and/or claim ejectment of the Purchasers from the property; and/or",
    "(b) Claim damages.",
    "14.2 In the event of the Seller breaching any of its obligations in terms of this contract and fails to rectify any such breach within Thirty (30) days of dispatch of a written notice by the Purchaser, the Purchaser shall be entitled to:",
    "(a) Seek Specific performance; or",
    "(b) Cancel the contract and claim the full purchase price together with interest from the date of payment; and/or",
    "(c) Claim damages.",
    "",
    "15. NON WAIVER",
    "Notwithstanding any express or implied provisions of this agreement to the contrary, any latitude or extension of time which may be allowed by the Seller to Purchaser in respect of payments due hereunder or any relaxation of any provisions of this Agreement shall not under any circumstances be deemed to be a waiver for the Seller’s rights under this Agreement.",
    "",
    "16. COSTS",
    "The costs of drawing this agreement is USD$500.00 and is payable by both parties in equal shares on signing of this agreement.",
    "",
    `THUS DONE AND SIGNED AT Harare THIS _____ DAY OF ____________ ${SALE_AGREEMENT_YEAR}.`,
    "",
    "_______________________",
    "For and On Behalf of the SELLER",
    "",
    "AS WITNESSES",
    witnessLines[0],
    witnessLines[1],
    "",
    `THUS DONE AND SIGNED AT ____________________ THIS _____ DAY OF ____________ ${SALE_AGREEMENT_YEAR}.`,
    "",
    `${name}`,
    "For and On Behalf of the PURCHASER",
    "Signature: _______________________",
    "",
    "AS WITNESSES",
    witnessLines[0],
    witnessLines[1],
    ...(input.purchaser2?.name?.trim() ? ["", input.purchaser2.name.trim(), "PURCHASER 2 Signature: _______________________"] : []),
  ].join("\n");
}
