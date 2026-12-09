import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Camera, ImageUp, RotateCcw, X, Aperture } from "lucide-react";
import { useApp } from "../lib/app-context";
import { Button } from "./ui";

/**
 * Photo input with drag-and-drop upload and an in-browser camera.
 * While `scanning` is true an animated scan beam runs over the image.
 */
export function Capture({
  file,
  onFile,
  scanning,
  variant = "label",
}: {
  file: Blob | null;
  onFile: (f: Blob | null) => void;
  scanning: boolean;
  variant?: "label" | "document";
}) {
  const { t, toast } = useApp();
  const inputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [camera, setCamera] = useState(false);
  const [drag, setDrag] = useState(false);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setCamera(false);
  };
  useEffect(() => stopCamera, []);

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast("Camera is not available in this browser. Upload a photo instead.", "error");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment", width: { ideal: 1920 } }, audio: false });
      streamRef.current = stream;
      setCamera(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => undefined);
        }
      });
    } catch {
      toast("Camera permission was denied or no camera was found. Upload a photo instead.", "error");
    }
  };

  const snap = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext("2d")?.drawImage(v, 0, 0);
    c.toBlob(
      (b) => {
        if (b) onFile(new File([b], "camera-capture.jpg", { type: "image/jpeg" }));
        stopCamera();
      },
      "image/jpeg",
      0.92,
    );
  };

  const accept = (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      toast("Please choose an image file (JPG or PNG).", "error");
      return;
    }
    if (f.size > 15 * 1024 * 1024) {
      toast("That image is larger than 15 MB.", "error");
      return;
    }
    onFile(f);
  };

  return (
    <div className={`capture capture-${variant}`}>
      <div
        className={`scan-frame ${drag ? "drag" : ""} ${scanning ? "is-scanning" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          accept(e.dataTransfer.files?.[0]);
        }}
      >
        <span className="corner tl" />
        <span className="corner tr" />
        <span className="corner bl" />
        <span className="corner br" />

        <AnimatePresence mode="wait">
          {camera ? (
            <motion.video key="video" ref={videoRef} className="frame-media" playsInline muted initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} aria-label="Camera preview" />
          ) : preview ? (
            <motion.img key={preview} src={preview} alt="Selected photo" className="frame-media" initial={{ opacity: 0, scale: 1.04 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} />
          ) : (
            <motion.button key="empty" type="button" className="frame-empty" onClick={() => inputRef.current?.click()} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <div className="frame-icon">
                <ImageUp size={34} aria-hidden />
              </div>
              <strong>{t("uploadPhoto")}</strong>
              <span className="muted">JPG / PNG · drag & drop</span>
            </motion.button>
          )}
        </AnimatePresence>

        {(scanning || camera) && <div className="scan-beam" aria-hidden />}
        {scanning && (
          <div className="scan-grid" aria-hidden>
            {Array.from({ length: 18 }).map((_, i) => (
              <span key={i} style={{ animationDelay: `${(i % 6) * 0.12 + Math.floor(i / 6) * 0.2}s` }} />
            ))}
          </div>
        )}
      </div>

      <input ref={inputRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => accept(e.target.files?.[0])} />

      <div className="capture-actions">
        {camera ? (
          <>
            <Button icon={<Aperture size={18} />} onClick={snap}>
              {t("capture")}
            </Button>
            <Button variant="ghost" icon={<X size={18} />} onClick={stopCamera}>
              {t("cancel")}
            </Button>
          </>
        ) : (
          <>
            <Button variant="soft" icon={<ImageUp size={18} />} onClick={() => inputRef.current?.click()} disabled={scanning}>
              {t("uploadPhoto")}
            </Button>
            <Button variant="soft" icon={<Camera size={18} />} onClick={startCamera} disabled={scanning}>
              {t("useCamera")}
            </Button>
            {file && (
              <Button variant="ghost" icon={<RotateCcw size={18} />} onClick={() => onFile(null)} disabled={scanning}>
                {t("retake")}
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/** Animated multi-step progress used while the backend processes a scan. */
export function ScanProgress({ steps, active }: { steps: string[]; active: number }) {
  return (
    <ol className="scan-progress" aria-label="Progress">
      {steps.map((s, i) => (
        <li key={s} className={i < active ? "done" : i === active ? "current" : ""} aria-current={i === active ? "step" : undefined}>
          <span className="dot">{i < active ? "✓" : i + 1}</span>
          <span>{s}</span>
        </li>
      ))}
    </ol>
  );
}
