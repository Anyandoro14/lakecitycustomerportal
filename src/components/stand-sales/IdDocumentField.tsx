import { useEffect, useRef, useState } from "react";
import { Upload } from "lucide-react";
import { Label } from "@/components/ui/label";
import { ID_FILE_ACCEPT, idFileError, idFileHelperText } from "@/lib/stand-sales/id-file";
import { cn } from "@/lib/utils";

const THUMBNAIL_TYPES = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);

export function IdDocumentField(props: {
  id: string;
  testId: string;
  cameraTestId: string;
  label: string;
  personNumber: number;
  fileName: string | null;
  error: string | null;
  onAccept: (file: File) => void;
  onReject: (message: string) => void;
  onRemove: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const thumbUrl = useRef<string | null>(null);
  const [thumb, setThumb] = useState<{ name: string; url: string } | null>(null);
  const helper = idFileHelperText();
  const helperId = `${props.id}-help`;
  const errorId = `${props.id}-error`;
  const selected = Boolean(props.fileName);
  const preview = selected && thumb && thumb.name === props.fileName ? thumb.url : null;

  useEffect(() => {
    return () => {
      if (thumbUrl.current && typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(thumbUrl.current);
    };
  }, []);

  function releaseThumb() {
    if (thumbUrl.current && typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(thumbUrl.current);
    thumbUrl.current = null;
    setThumb(null);
  }

  function remember(file: File) {
    releaseThumb();
    if (!THUMBNAIL_TYPES.has(file.type) || typeof URL.createObjectURL !== "function") return;
    const url = URL.createObjectURL(file);
    thumbUrl.current = url;
    setThumb({ name: file.name, url });
  }

  function take(file: File | undefined, input: HTMLInputElement) {
    input.value = "";
    if (!file) return;
    const problem = idFileError(file.name, file.type, file.size);
    if (problem) {
      releaseThumb();
      props.onReject(problem);
      return;
    }
    remember(file);
    props.onAccept(file);
  }

  function openPicker() {
    fileRef.current?.click();
  }

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor={props.id} className="block">{props.label}</Label>
        <div className="relative">
          <input
            ref={fileRef}
            id={props.id}
            data-testid={props.testId}
            name={props.id}
            type="file"
            accept={ID_FILE_ACCEPT}
            className="lc-file-native"
            aria-invalid={props.error ? true : undefined}
            aria-describedby={props.error ? `${helperId} ${errorId}` : helperId}
            onChange={(event) => {
              const input = event.currentTarget;
              take(input.files?.[0], input);
            }}
          />
          <div
            className={cn("lc-upload", selected && "items-stretch", props.error && "is-invalid")}
            onClick={(event) => {
              if ((event.target as HTMLElement).closest("button")) return;
              openPicker();
            }}
          >
            {selected ? (
              <div className="flex w-full min-w-0 flex-col gap-2">
                <div className="flex w-full min-w-0 items-center gap-3">
                  {preview ? (
                    <img src={preview} alt="" className="h-12 w-12 shrink-0 rounded-md object-cover" />
                  ) : (
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md bg-[var(--lc-raised)] text-[var(--lc-gold-top)]" aria-hidden="true">
                      <Upload className="h-5 w-5" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate text-left text-sm text-[var(--lc-cream)]" title={props.fileName ?? undefined}>{props.fileName}</span>
                </div>
                <div className="flex gap-2">
                  <button type="button" className="inline-flex h-11 items-center rounded-lg px-3 text-sm font-medium text-[var(--lc-gold-top)] focus-visible:outline-none focus-visible:shadow-[0_0_0_2px_var(--lc-page),0_0_0_4px_var(--lc-gold-top)]" onClick={openPicker}>
                    Replace
                  </button>
                  <button
                    type="button"
                    className="inline-flex h-11 items-center rounded-lg px-3 text-sm font-medium text-[var(--lc-soft)] focus-visible:outline-none focus-visible:shadow-[0_0_0_2px_var(--lc-page),0_0_0_4px_var(--lc-gold-top)]"
                    onClick={() => {
                      releaseThumb();
                      props.onRemove();
                    }}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex w-full cursor-pointer flex-col items-center gap-2 py-2 text-center">
                <Upload className="h-5 w-5 text-[var(--lc-gold-top)]" aria-hidden="true" />
                <span className="text-sm font-medium text-[var(--lc-cream)]">Upload a photo of the ID or passport</span>
              </div>
            )}
            <p id={helperId} className="w-full break-words text-center text-xs text-[var(--lc-muted)]">{helper}</p>
            {!selected && (
              <button
                type="button"
                className="inline-flex h-11 items-center rounded-lg px-3 text-sm text-[var(--lc-soft)] underline focus-visible:outline-none focus-visible:shadow-[0_0_0_2px_var(--lc-page),0_0_0_4px_var(--lc-gold-top)]"
                onClick={() => cameraRef.current?.click()}
              >
                Take a photo
              </button>
            )}
          </div>
          <input
            ref={cameraRef}
            data-testid={props.cameraTestId}
            type="file"
            accept="image/*"
            capture="environment"
            tabIndex={-1}
            className="lc-file-native"
            aria-label={`Take a photo for person ${props.personNumber}`}
            onChange={(event) => {
              const input = event.currentTarget;
              take(input.files?.[0], input);
            }}
          />
        </div>
      </div>
      {props.error && (
        <p id={errorId} className="text-sm text-destructive" role="alert">{props.error}</p>
      )}
    </>
  );
}
