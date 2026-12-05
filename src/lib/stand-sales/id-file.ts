import { idFileError, idFileHelperText, ID_FILE_ACCEPT, ID_FILE_MAX_BYTES } from "../../../supabase/functions/_shared/offer-validation.ts";

export { idFileError, idFileHelperText, ID_FILE_ACCEPT, ID_FILE_MAX_BYTES };

/** Drop JPEG EXIF (including location) by removing APP1 segments. Other types pass through. */
export async function stripLocationMetadata(file: File): Promise<File> {
  const type = file.type.toLowerCase();
  if (type !== "image/jpeg" && !file.name.toLowerCase().endsWith(".jpg") && !file.name.toLowerCase().endsWith(".jpeg")) {
    return file;
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return file;
  const out: number[] = [0xff, 0xd8];
  let offset = 2;
  while (offset + 4 < bytes.length) {
    if (bytes[offset] !== 0xff) break;
    const marker = bytes[offset + 1];
    if (marker === 0xd9 || marker === 0xda) {
      out.push(...bytes.slice(offset));
      break;
    }
    const size = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (size < 2 || offset + 2 + size > bytes.length) break;
    const isExif = marker === 0xe1;
    if (!isExif) out.push(...bytes.slice(offset, offset + 2 + size));
    offset += 2 + size;
  }
  return new File([new Uint8Array(out)], file.name, { type: "image/jpeg" });
}
