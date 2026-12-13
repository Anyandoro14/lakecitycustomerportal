// A small flow-layout engine on pdf-lib that follows ReportLab's platypus rules (frames, paragraphs,
// tables, spacers), so the wizard's Offer to Purchase PDF lands line for line on the locked reference,
// which was built with ReportLab (templates/offer-letter/build_offer_3567.py).
import { PDFDocument, PDFFont, PDFImage, PDFPage, StandardFonts, rgb } from "pdf-lib";

export type FontKey = "R" | "B" | "I";

export interface Fonts {
  R: PDFFont;
  B: PDFFont;
  I: PDFFont;
  symbol: PDFFont;
}

export async function embedFonts(doc: PDFDocument): Promise<Fonts> {
  const [R, B, I, symbol] = await Promise.all([
    doc.embedFont(StandardFonts.Helvetica),
    doc.embedFont(StandardFonts.HelveticaBold),
    doc.embedFont(StandardFonts.HelveticaOblique),
    doc.embedFont(StandardFonts.Symbol),
  ]);
  return { R, B, I, symbol };
}

export function hex(color: string) {
  const v = color.replace("#", "");
  return rgb(parseInt(v.slice(0, 2), 16) / 255, parseInt(v.slice(2, 4), 16) / 255, parseInt(v.slice(4, 6), 16) / 255);
}

const SYMBOL_CHARS = new Set(["\u2212"]);

interface Run {
  text: string;
  symbol: boolean;
}

/** Splits text so characters Helvetica's WinAnsi encoding lacks (the minus sign) are set in Symbol, as ReportLab does. */
function runsOf(text: string): Run[] {
  const runs: Run[] = [];
  for (const ch of text) {
    const symbol = SYMBOL_CHARS.has(ch);
    const last = runs[runs.length - 1];
    if (last && last.symbol === symbol) last.text += ch;
    else runs.push({ text: ch, symbol });
  }
  return runs;
}

const glyphWidths = new WeakMap<PDFFont, Map<string, number>>();

/** Width of one glyph at 1pt. pdf-lib kerns whole strings when it measures but never when it draws, so measure per glyph. */
function glyphWidth(font: PDFFont, ch: string): number {
  let cache = glyphWidths.get(font);
  if (!cache) {
    cache = new Map();
    glyphWidths.set(font, cache);
  }
  let width = cache.get(ch);
  if (width === undefined) {
    width = font.widthOfTextAtSize(ch, 1000) / 1000;
    cache.set(ch, width);
  }
  return width;
}

/** Unkerned width, the same as ReportLab's stringWidth for the standard fonts. */
export function textWidth(fonts: Fonts, font: FontKey, size: number, text: string): number {
  let width = 0;
  for (const run of runsOf(text)) {
    const f = run.symbol ? fonts.symbol : fonts[font];
    for (const ch of run.text) width += glyphWidth(f, ch) * size;
  }
  return width;
}

export function drawString(page: PDFPage, fonts: Fonts, font: FontKey, size: number, color: string, x: number, y: number, text: string) {
  let cx = x;
  for (const run of runsOf(text)) {
    const f = run.symbol ? fonts.symbol : fonts[font];
    page.drawText(run.text, { x: cx, y, size, font: f, color: hex(color) });
    for (const ch of run.text) cx += glyphWidth(f, ch) * size;
  }
}

export interface Anchor {
  name: string;
  page: number;
  x0: number;
  x1: number;
  baseline: number;
  size: number;
}

export interface DrawContext {
  page: PDFPage;
  pageIndex: number;
  fonts: Fonts;
  anchors: Anchor[];
  onText?: (page: number, text: string) => void;
}

export interface Flowable {
  spaceBefore: number;
  spaceAfter: number;
  /** "CENTER" for tables and images, as in ReportLab. */
  hAlign: "LEFT" | "CENTER";
  wrap(availWidth: number): { width: number; height: number };
  draw(ctx: DrawContext, x: number, y: number): void;
  split?(availWidth: number, availHeight: number): Flowable[] | null;
}

// ---------- Paragraph ----------

export interface ParaStyle {
  font: FontKey;
  size: number;
  leading: number;
  color: string;
  align?: "left" | "right";
  spaceBefore?: number;
  spaceAfter?: number;
}

interface Frag {
  text: string;
  font: FontKey;
  color: string;
}

type Word = Frag[];
type Token = { kind: "word"; word: Word } | { kind: "break" };

/** Escape buyer text before it goes into paragraph markup. */
export function esc(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function unescape(text: string): string {
  return text.replace(/&nbsp;/g, "\u00a0").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
}

/** Parses the markup subset the letter uses: <b>, <font color="#hex">, <br/> and entities. */
function parseMarkup(markup: string, style: ParaStyle): Array<Frag | "br"> {
  const out: Array<Frag | "br"> = [];
  let bold = 0;
  const colors: string[] = [];
  const re = /<(\/?)(br|b|font)\b([^>]*)>/g;
  let last = 0;
  const push = (raw: string) => {
    if (!raw) return;
    const font: FontKey = bold > 0 ? "B" : style.font;
    out.push({ text: unescape(raw), font, color: colors[colors.length - 1] ?? style.color });
  };
  for (let m = re.exec(markup); m; m = re.exec(markup)) {
    push(markup.slice(last, m.index));
    last = re.lastIndex;
    const closing = m[1] === "/";
    if (m[2] === "br") out.push("br");
    else if (m[2] === "b") bold += closing ? -1 : 1;
    else if (closing) colors.pop();
    else colors.push(/color="([^"]+)"/.exec(m[3])?.[1] ?? style.color);
  }
  push(markup.slice(last));
  return out;
}

function tokenize(markup: string, style: ParaStyle): Token[] {
  const tokens: Token[] = [];
  let current: Word = [];
  const flush = () => {
    if (current.length) tokens.push({ kind: "word", word: current });
    current = [];
  };
  for (const item of parseMarkup(markup, style)) {
    if (item === "br") {
      flush();
      tokens.push({ kind: "break" });
      continue;
    }
    const pieces = item.text.split(/([ \t\r\n]+)/);
    for (const piece of pieces) {
      if (piece === "") continue;
      if (/^[ \t\r\n]+$/.test(piece)) flush();
      else current.push({ text: piece, font: item.font, color: item.color });
    }
  }
  flush();
  return tokens;
}

/** ReportLab's default rl_config.spaceShrinkage. */
const SPACE_SHRINKAGE = 0.05;

interface Line {
  words: Word[];
  width: number;
}

export class Paragraph implements Flowable {
  spaceBefore: number;
  spaceAfter: number;
  hAlign: "LEFT" | "CENTER" = "LEFT";
  private tokens: Token[];
  private lines: Line[] = [];
  private width = 0;

  constructor(private fonts: Fonts, markup: string, private style: ParaStyle, private anchorNames: string[] = [], tokens?: Token[]) {
    this.spaceBefore = style.spaceBefore ?? 0;
    this.spaceAfter = style.spaceAfter ?? 0;
    this.tokens = tokens ?? tokenize(markup, style);
  }

  private wordWidth(word: Word) {
    return word.reduce((sum, frag) => sum + textWidth(this.fonts, frag.font, this.style.size, frag.text), 0);
  }

  wrap(availWidth: number) {
    const space = textWidth(this.fonts, "R", this.style.size, " ");
    const lines: Line[] = [];
    let line: Line = { words: [], width: 0 };
    for (const token of this.tokens) {
      if (token.kind === "break") {
        lines.push(line);
        line = { words: [], width: 0 };
        continue;
      }
      const w = this.wordWidth(token.word);
      if (line.words.length === 0) {
        line = { words: [token.word], width: w };
      } else if (line.width + space + w > availWidth + SPACE_SHRINKAGE * space * line.words.length) {
        // ReportLab lets each space on the line shrink by 5% (rl_config.spaceShrinkage) before it breaks.
        lines.push(line);
        line = { words: [token.word], width: w };
      } else {
        line.words.push(token.word);
        line.width += space + w;
      }
    }
    if (line.words.length || lines.length === 0) lines.push(line);
    this.lines = lines;
    this.width = availWidth;
    return { width: availWidth, height: lines.length * this.style.leading };
  }

  split(availWidth: number, availHeight: number): Flowable[] | null {
    this.wrap(availWidth);
    const fit = Math.floor((availHeight + 1e-6) / this.style.leading);
    if (fit < 2 || fit >= this.lines.length) return null;
    const firstTokens: Token[] = [];
    const restTokens: Token[] = [];
    this.lines.forEach((line, index) => {
      const target = index < fit ? firstTokens : restTokens;
      if (target.length) target.push({ kind: "break" });
      for (const word of line.words) target.push({ kind: "word", word });
    });
    const first = new Paragraph(this.fonts, "", { ...this.style, spaceAfter: 0 }, this.anchorNames, firstTokens);
    const rest = new Paragraph(this.fonts, "", { ...this.style, spaceBefore: 0 }, [], restTokens);
    return [first, rest];
  }

  draw(ctx: DrawContext, x: number, y: number) {
    const space = textWidth(this.fonts, "R", this.style.size, " ");
    const height = this.lines.length * this.style.leading;
    let baseline = y + height - this.style.size;
    let anchorIndex = 0;
    for (const line of this.lines) {
      // A line ReportLab let run over (space shrinkage) has its spaces squeezed so it ends on the margin.
      const gaps = line.words.length - 1 + line.words.reduce((n, word) => n + word.reduce((m, frag) => m + (frag.text.match(/\u00a0/g)?.length ?? 0), 0), 0);
      const overflow = this.width - line.width;
      const squeeze = overflow < -1e-8 && gaps > 0 ? overflow / gaps : 0;
      const gap = space + squeeze;
      let cx = this.style.align === "right" && squeeze === 0 ? x + this.width - line.width : x;
      // Words go out as runs of one font and colour with real spaces, so copied text keeps its spaces.
      let run: { text: string; font: FontKey; color: string; x: number } | null = null;
      const flush = () => {
        if (run && run.text) {
          drawString(ctx.page, ctx.fonts, run.font, this.style.size, run.color, run.x, baseline, run.text);
          ctx.onText?.(ctx.pageIndex + 1, run.text);
        }
        run = null;
      };
      line.words.forEach((word, wi) => {
        if (wi > 0) {
          if (squeeze !== 0) flush();
          else if (run) (run as { text: string }).text += " ";
          cx += gap;
        }
        const start = cx;
        for (const frag of word) {
          const current = run as { text: string; font: FontKey; color: string; x: number } | null;
          if (!current || current.font !== frag.font || current.color !== frag.color) {
            flush();
            run = { text: frag.text, font: frag.font, color: frag.color, x: cx };
          } else {
            current.text += frag.text;
          }
          cx += textWidth(this.fonts, frag.font, this.style.size, frag.text);
        }
        const text = word.map((frag) => frag.text).join("");
        if (/^_+$/.test(text) && anchorIndex < this.anchorNames.length) {
          ctx.anchors.push({ name: this.anchorNames[anchorIndex++], page: ctx.pageIndex, x0: start, x1: cx, baseline, size: this.style.size });
        }
      });
      flush();
      baseline -= this.style.leading;
    }
  }
}

// ---------- Spacer, Image, CondPageBreak ----------

export class Spacer implements Flowable {
  spaceBefore = 0;
  spaceAfter = 0;
  hAlign: "LEFT" | "CENTER" = "LEFT";
  constructor(private width: number, private height: number) {}
  wrap() {
    return { width: this.width, height: this.height };
  }
  draw() {}
}

export class ImageFlowable implements Flowable {
  spaceBefore = 0;
  spaceAfter = 0;
  hAlign: "LEFT" | "CENTER" = "CENTER";
  constructor(private image: PDFImage, private width: number, private height: number) {}
  wrap() {
    return { width: this.width, height: this.height };
  }
  draw(ctx: DrawContext, x: number, y: number) {
    ctx.page.drawImage(this.image, { x, y, width: this.width, height: this.height });
  }
}

export class CondPageBreak {
  constructor(public height: number) {}
}

// ---------- Table ----------

export type Cell = Flowable | Flowable[] | "";
type Pos = [number, number];

export type TableCommand =
  | { op: "BACKGROUND"; from: Pos; to: Pos; color: string }
  | { op: "LINEBELOW" | "LINEABOVE" | "BOX"; from: Pos; to: Pos; width: number; color: string }
  | { op: "VALIGN"; from: Pos; to: Pos; value: "TOP" | "MIDDLE" | "BOTTOM" }
  | { op: "LEFTPADDING" | "RIGHTPADDING" | "TOPPADDING" | "BOTTOMPADDING"; from: Pos; to: Pos; value: number };

interface CellStyle {
  left: number;
  right: number;
  top: number;
  bottom: number;
  valign: "TOP" | "MIDDLE" | "BOTTOM";
}

interface TableOptions {
  rowHeights?: Array<number | null>;
  repeatRows?: number;
}

export class Table implements Flowable {
  spaceBefore = 0;
  spaceAfter = 0;
  hAlign: "LEFT" | "CENTER" = "CENTER";
  private heights: number[] = [];

  constructor(
    private rows: Cell[][],
    private colWidths: number[],
    private commands: TableCommand[] = [],
    private options: TableOptions = {},
    /** Original row indices when this table is the part of a split table. */
    private orig: number[] = rows.map((_, i) => i),
    private total: number = rows.length,
    private carryLineAbove: Array<{ width: number; color: string; sc: number; ec: number }> = [],
  ) {}

  private range(from: Pos, to: Pos) {
    const cols = this.colWidths.length;
    const norm = (v: number, n: number) => (v < 0 ? n + v : v);
    return { sc: norm(from[0], cols), sr: norm(from[1], this.total), ec: norm(to[0], cols), er: norm(to[1], this.total) };
  }

  private cellStyle(col: number, origRow: number): CellStyle {
    const style: CellStyle = { left: 6, right: 6, top: 3, bottom: 3, valign: "BOTTOM" };
    for (const cmd of this.commands) {
      const { sc, sr, ec, er } = this.range(cmd.from, cmd.to);
      if (col < sc || col > ec || origRow < sr || origRow > er) continue;
      if (cmd.op === "VALIGN") style.valign = cmd.value;
      else if (cmd.op === "LEFTPADDING") style.left = cmd.value;
      else if (cmd.op === "RIGHTPADDING") style.right = cmd.value;
      else if (cmd.op === "TOPPADDING") style.top = cmd.value;
      else if (cmd.op === "BOTTOMPADDING") style.bottom = cmd.value;
    }
    return style;
  }

  private static list(cell: Cell): Flowable[] {
    if (cell === "") return [];
    return Array.isArray(cell) ? cell : [cell];
  }

  private listGeom(items: Flowable[], width: number, style: CellStyle) {
    const avail = width - style.left - style.right;
    const sizes = items.map((item) => item.wrap(avail));
    if (!items.length) return { height: 0, sizes };
    let total = 0;
    items.forEach((item, i) => {
      total += sizes[i].height + item.spaceBefore + item.spaceAfter;
    });
    return { height: total - items[0].spaceBefore - items[items.length - 1].spaceAfter, sizes };
  }

  private rowHeight(index: number): number {
    const fixed = this.options.rowHeights?.[this.orig[index]];
    if (fixed != null) {
      this.rows[index].forEach((cell, c) => this.listGeom(Table.list(cell), this.colWidths[c], this.cellStyle(c, this.orig[index])));
      return fixed;
    }
    let height = 0;
    this.rows[index].forEach((cell, c) => {
      const style = this.cellStyle(c, this.orig[index]);
      const items = Table.list(cell);
      const content = items.length ? this.listGeom(items, this.colWidths[c], style).height : 12; // ReportLab: one empty 10/12 line
      height = Math.max(height, content + style.top + style.bottom);
    });
    return height;
  }

  wrap() {
    this.heights = this.rows.map((_, i) => this.rowHeight(i));
    return { width: this.colWidths.reduce((a, b) => a + b, 0), height: this.heights.reduce((a, b) => a + b, 0) };
  }

  split(_availWidth: number, availHeight: number): Flowable[] | null {
    this.wrap();
    const repeat = this.options.repeatRows ?? 0;
    let used = 0;
    let n = 0;
    while (n < this.rows.length && used + this.heights[n] <= availHeight + 1e-6) {
      used += this.heights[n];
      n += 1;
    }
    if (n <= repeat || n >= this.rows.length) return null;
    const make = (indices: number[], carry: Table["carryLineAbove"]) =>
      new Table(indices.map((i) => this.rows[i]), this.colWidths, this.commands, this.options, indices.map((i) => this.orig[i]), this.total, carry);
    const firstIdx = Array.from({ length: n }, (_, i) => i);
    const restIdx = [...Array.from({ length: repeat }, (_, i) => i), ...Array.from({ length: this.rows.length - n }, (_, i) => n + i)];
    // ReportLab turns a LINEBELOW on the last row of the first part into a LINEABOVE on the continuation.
    const lastOrig = this.orig[n - 1];
    const carry: Table["carryLineAbove"] = [];
    for (const cmd of this.commands) {
      if (cmd.op !== "LINEBELOW") continue;
      const { sc, sr, ec, er } = this.range(cmd.from, cmd.to);
      if (lastOrig >= sr && lastOrig <= er) carry.push({ width: cmd.width, color: cmd.color, sc, ec });
    }
    return [make(firstIdx, []), make(restIdx, carry)];
  }

  draw(ctx: DrawContext, x: number, y: number) {
    if (!this.heights.length) this.wrap();
    const height = this.heights.reduce((a, b) => a + b, 0);
    const colX: number[] = [];
    let cx = x;
    for (const w of this.colWidths) {
      colX.push(cx);
      cx += w;
    }
    const rowTop: number[] = [];
    let ry = y + height;
    for (const h of this.heights) {
      rowTop.push(ry);
      ry -= h;
    }
    const local = (origRow: number) => this.orig.indexOf(origRow);
    // Backgrounds
    for (const cmd of this.commands) {
      if (cmd.op !== "BACKGROUND") continue;
      const { sc, sr, ec, er } = this.range(cmd.from, cmd.to);
      this.orig.forEach((o, i) => {
        if (o < sr || o > er) return;
        for (let c = sc; c <= ec; c++) {
          ctx.page.drawRectangle({ x: colX[c], y: rowTop[i] - this.heights[i], width: this.colWidths[c], height: this.heights[i], color: hex(cmd.color) });
        }
      });
    }
    // Cells
    this.rows.forEach((row, i) => {
      row.forEach((cell, c) => {
        const items = Table.list(cell);
        if (!items.length) return;
        const style = this.cellStyle(c, this.orig[i]);
        const { height: h, sizes } = this.listGeom(items, this.colWidths[c], style);
        const rowpos = rowTop[i] - this.heights[i];
        const rowheight = this.heights[i];
        let cy = style.valign === "TOP"
          ? rowpos + rowheight - style.top
          : style.valign === "BOTTOM"
            ? rowpos + style.bottom + h
            : rowpos + (rowheight + style.bottom - style.top + h) / 2;
        cy += items[0].spaceBefore;
        items.forEach((item, k) => {
          cy -= item.spaceBefore;
          cy -= sizes[k].height;
          item.draw(ctx, colX[c] + style.left, cy);
          cy -= item.spaceAfter;
        });
      });
    });
    // Lines
    const hline = (x0: number, x1: number, yy: number, width: number, color: string) =>
      ctx.page.drawLine({ start: { x: x0, y: yy }, end: { x: x1, y: yy }, thickness: width, color: hex(color) });
    for (const carry of this.carryLineAbove) {
      const first = (this.options.repeatRows ?? 0);
      hline(colX[carry.sc], colX[carry.ec] + this.colWidths[carry.ec], rowTop[first], carry.width, carry.color);
    }
    for (const cmd of this.commands) {
      if (cmd.op !== "LINEBELOW" && cmd.op !== "LINEABOVE" && cmd.op !== "BOX") continue;
      const { sc, sr, ec, er } = this.range(cmd.from, cmd.to);
      const x0 = colX[sc];
      const x1 = colX[ec] + this.colWidths[ec];
      if (cmd.op === "BOX") {
        const present = this.orig.map((o, i) => (o >= sr && o <= er ? i : -1)).filter((i) => i >= 0);
        if (!present.length) continue;
        const top = rowTop[present[0]];
        const bottom = rowTop[present[present.length - 1]] - this.heights[present[present.length - 1]];
        // ReportLab draws a BOX as four butt-capped lines, not a closed rectangle.
        hline(x0, x1, top, cmd.width, cmd.color);
        hline(x0, x1, bottom, cmd.width, cmd.color);
        ctx.page.drawLine({ start: { x: x0, y: bottom }, end: { x: x0, y: top }, thickness: cmd.width, color: hex(cmd.color) });
        ctx.page.drawLine({ start: { x: x1, y: bottom }, end: { x: x1, y: top }, thickness: cmd.width, color: hex(cmd.color) });
        continue;
      }
      for (let o = sr; o <= er; o++) {
        const i = local(o);
        if (i < 0) continue;
        const yy = cmd.op === "LINEBELOW" ? rowTop[i] - this.heights[i] : rowTop[i];
        hline(x0, x1, yy, cmd.width, cmd.color);
      }
    }
  }
}

// ---------- Document (one frame per page) ----------

export interface PageGeometry {
  width: number;
  height: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export type Story = Array<Flowable | CondPageBreak>;

/** Lays out the story like ReportLab's BaseDocTemplate with one full-page frame. */
export function layoutStory(
  doc: PDFDocument,
  fonts: Fonts,
  geometry: PageGeometry,
  story: Story,
  onText: ((page: number, text: string) => void) | undefined,
  onPage: (page: PDFPage, pageNumber: number) => void,
): { pages: PDFPage[]; anchors: Anchor[] } {
  const anchors: Anchor[] = [];
  const pages: PDFPage[] = [];
  const frameWidth = geometry.width - geometry.left - geometry.right;
  const bottom = geometry.bottom;
  let page!: PDFPage;
  let y = 0;
  let atTop = true;
  let prevAfter = 0;
  const newPage = () => {
    page = doc.addPage([geometry.width, geometry.height]);
    pages.push(page);
    onPage(page, pages.length);
    y = geometry.height - geometry.top;
    atTop = true;
    prevAfter = 0;
  };
  newPage();
  const queue = [...story];
  let guard = 0;
  while (queue.length) {
    if (++guard > 5000) throw new Error("Offer letter layout did not converge.");
    const item = queue.shift()!;
    if (item instanceof CondPageBreak) {
      if (!atTop && y - bottom < item.height) newPage();
      else prevAfter = 0; // a zero-size flowable: ReportLab then applies the next block's full space before
      continue;
    }
    const s = atTop ? 0 : Math.max(item.spaceBefore - prevAfter, 0);
    const { width, height } = item.wrap(frameWidth);
    if (y - s - height >= bottom - 1e-6) {
      const x = geometry.left + (item.hAlign === "CENTER" ? (frameWidth - width) / 2 : 0);
      item.draw({ page, pageIndex: pages.length - 1, fonts, anchors, onText }, x, y - s - height);
      y -= s + height + item.spaceAfter;
      prevAfter = item.spaceAfter;
      atTop = false;
      continue;
    }
    const parts = item.split?.(frameWidth, y - bottom - s) ?? null;
    if (parts && parts.length) {
      queue.unshift(...parts);
      continue;
    }
    if (atTop) throw new Error("A block of the offer letter is taller than a page.");
    newPage();
    queue.unshift(item);
  }
  return { pages, anchors };
}
