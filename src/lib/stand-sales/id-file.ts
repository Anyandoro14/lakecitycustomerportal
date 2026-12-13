import { idFileError, idFileHelperText, ID_FILE_ACCEPT, ID_FILE_MAX_BYTES } from "../../../supabase/functions/_shared/offer-validation.ts";

export { idFileError, idFileHelperText, ID_FILE_ACCEPT, ID_FILE_MAX_BYTES };

/** Shown when a photo cannot be uploaded. The raw error never reaches the buyer. */
export const ID_UPLOAD_FAILED = "We couldn't upload that photo. Please try again. If it keeps failing, take a new photo or choose a PNG or PDF of your ID or passport.";

function isJpeg(file: File): boolean {
  const name = file.name.toLowerCase();
  return file.type.toLowerCase() === "image/jpeg" || name.endsWith(".jpg") || name.endsWith(".jpeg");
}

/**
 * The JPEG with its EXIF (APP1) segments removed, as slices of the original bytes.
 * Returns null when the file is not a JPEG this can read safely, so the caller keeps the original.
 * Segments are views, never spread into an argument list, so multi-MB photos are fine.
 */
export function jpegWithoutExif(bytes: Uint8Array): Uint8Array[] | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  const segments: Uint8Array[] = [bytes.subarray(0, 2)];
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) return null;
    const marker = bytes[offset + 1];
    // Fill bytes between segments.
    if (marker === 0xff) { offset += 1; continue; }
    if (marker === 0xd9 || marker === 0xda) {
      // Start of scan (image data) or end of image: keep everything from here on.
      segments.push(bytes.subarray(offset));
      return segments;
    }
    const size = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (size < 2 || offset + 2 + size > bytes.length) return null;
    if (marker !== 0xe1) segments.push(bytes.subarray(offset, offset + 2 + size));
    offset += 2 + size;
  }
  return null;
}

/** Drop JPEG EXIF (including location) by removing APP1 segments. Other types, and anything unreadable, pass through unchanged. */
export async function stripLocationMetadata(file: File): Promise<File> {
  if (!isJpeg(file)) return file;
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const segments = jpegWithoutExif(bytes);
    if (!segments) return file;
    return new File(segments as BlobPart[], file.name, { type: "image/jpeg" });
  } catch {
    // Never block an upload because the metadata could not be removed.
    return file;
  }
}
