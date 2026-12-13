// @vitest-environment node
import { describe, expect, it } from "vitest";
import { jpegWithoutExif, stripLocationMetadata } from "./id-file";

/** A synthetic JPEG: SOI, an APP0, an APP1 (EXIF) with fake GPS text, a DQT, then SOS with a big scan and EOI. */
function syntheticJpeg(scanBytes: number): Uint8Array<ArrayBuffer> {
  const exifPayload = new TextEncoder().encode("Exif\0\0GPS-SYNTHETIC-LOCATION");
  const parts: number[][] = [
    [0xff, 0xd8],
    [0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00],
    [0xff, 0xe1, ((exifPayload.length + 2) >> 8) & 0xff, (exifPayload.length + 2) & 0xff, ...exifPayload],
    [0xff, 0xdb, 0x00, 0x04, 0x00, 0x01],
    [0xff, 0xda, 0x00, 0x02],
  ];
  const head = parts.flat();
  const out = new Uint8Array(head.length + scanBytes + 2);
  out.set(head, 0);
  for (let i = 0; i < scanBytes; i += 1) out[head.length + i] = (i * 31) % 255;
  out[out.length - 2] = 0xff;
  out[out.length - 1] = 0xd9;
  return out;
}

const contains = (haystack: Uint8Array, needle: string) => new TextDecoder("utf-8").decode(haystack).includes(needle);

describe("stripLocationMetadata", () => {
  it("handles a multi-MB phone JPEG without a stack overflow and removes EXIF", async () => {
    const bytes = syntheticJpeg(8 * 1024 * 1024);
    const file = new File([bytes], "id-front.jpg", { type: "image/jpeg" });
    const stripped = await stripLocationMetadata(file);
    const out = new Uint8Array(await stripped.arrayBuffer());
    expect(stripped.type).toBe("image/jpeg");
    expect(stripped.name).toBe("id-front.jpg");
    expect(contains(out.subarray(0, 64), "GPS-SYNTHETIC-LOCATION")).toBe(false);
    expect(contains(bytes.subarray(0, 64), "GPS-SYNTHETIC-LOCATION")).toBe(true);
    // Everything except the APP1 segment is kept, including the full scan.
    expect(out.length).toBe(bytes.length - (4 + "Exif\0\0GPS-SYNTHETIC-LOCATION".length));
    expect(out[0]).toBe(0xff); expect(out[1]).toBe(0xd8);
    expect(out[out.length - 2]).toBe(0xff); expect(out[out.length - 1]).toBe(0xd9);
  });
  it("uploads the original when the JPEG cannot be read safely", async () => {
    const broken = syntheticJpeg(1024);
    broken[2] = 0x00; // not a marker
    const file = new File([broken], "id.jpg", { type: "image/jpeg" });
    expect(await stripLocationMetadata(file)).toBe(file);
    expect(jpegWithoutExif(broken)).toBeNull();
    const truncated = new File([syntheticJpeg(10).subarray(0, 30)], "id.jpg", { type: "image/jpeg" });
    expect(await stripLocationMetadata(truncated)).toBe(truncated);
  });
  it("uploads the original when reading the file throws", async () => {
    const file = new File([syntheticJpeg(10)], "id.jpg", { type: "image/jpeg" });
    Object.defineProperty(file, "arrayBuffer", { value: () => Promise.reject(new RangeError("Maximum call stack size exceeded")) });
    expect(await stripLocationMetadata(file)).toBe(file);
  });
  it("passes PNG and PDF through untouched", async () => {
    const png = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "id.png", { type: "image/png" });
    const pdf = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], "id.pdf", { type: "application/pdf" });
    expect(await stripLocationMetadata(png)).toBe(png);
    expect(await stripLocationMetadata(pdf)).toBe(pdf);
  });
});
