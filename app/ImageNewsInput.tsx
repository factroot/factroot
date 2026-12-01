"use client";

import { useEffect, useRef, useState } from "react";
import type { Worker } from "tesseract.js";

type Props = {
  disabled: boolean;
  onText: (text: string) => void;
  onBusy: (busy: boolean) => void;
};

export default function ImageNewsInput({
  disabled,
  onText,
  onBusy,
}: Props) {
  // Image input state: these values control the preview, progress, and feedback messages.
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(0);

  // Keep references to the file input, OCR worker, preview URL, and active processing job.
  const inputRef = useRef<HTMLInputElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const imageUrl = useRef("");
  const job = useRef(0);

  useEffect(() => {
    return () => {
      job.current++;
      if (imageUrl.current) URL.revokeObjectURL(imageUrl.current);
      void workerRef.current?.terminate().catch(() => undefined);
    };
  }, []);

  // Clear the preview and stop the current image-reading task when the user cancels it.
  function removeImage() {
    job.current++;
    const worker = workerRef.current;
    workerRef.current = null;
    void worker?.terminate().catch(() => undefined);

    if (imageUrl.current) URL.revokeObjectURL(imageUrl.current);
    imageUrl.current = "";

    setPreview("");
    setBusy(false);
    setMessage("");
    setError("");
    onBusy(false);

    if (inputRef.current) inputRef.current.value = "";
  }

  // Check the selected file and extract its text before sending it to the parent component.
  async function readImage(file: File) {
    if (busy || disabled) return;

    setError("");

    // Accept only the image formats supported by this upload component.
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError("اختر صورة PNG أو JPG أو WEBP.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    // Limit file size to reduce browser memory use during image processing.
    if (file.size > 10 * 1024 * 1024) {
      setError("حجم الصورة يجب ألا يتجاوز 10 ميجابايت.");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    const currentJob = ++job.current;
    setBusy(true);
    onBusy(true);
    setProgress(0);
    setMessage("جاري تحميل قارئ الصور...");

    if (imageUrl.current) URL.revokeObjectURL(imageUrl.current);
    const url = URL.createObjectURL(file);
    imageUrl.current = url;
    setPreview(url);

    let worker: Worker | null = null;

    try {
      const image = new Image();
      image.src = url;
      await image.decode();

      if (currentJob !== job.current) return;

      if (image.naturalWidth * image.naturalHeight > 20_000_000) {
        throw new Error("large-image");
      }

      // Resize large images before OCR to improve browser performance.
      const scale = Math.min(
        1,
        2400 / Math.max(image.naturalWidth, image.naturalHeight)
      );

      // Canvas creates a clean image that can be passed to the OCR worker.
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));

      const context = canvas.getContext("2d");
      if (!context) throw new Error("canvas");

      context.fillStyle = "white";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      // Load the OCR library only when an image is selected.
      const { createWorker } = await import("tesseract.js");

      if (currentJob !== job.current) return;

      // The OCR worker is configured to recognize Arabic and English text.
      worker = await createWorker(["ara", "eng"], 1, {
        logger: (event) => {
          if (currentJob !== job.current) return;

          if (event.status === "recognizing text") {
            setMessage("جاري قراءة النص من الصورة...");
            setProgress(Math.round(event.progress * 100));
          }
        },
      });

      if (currentJob !== job.current) return;
      workerRef.current = worker;

      const { data } = await worker.recognize(canvas);

      if (currentJob !== job.current) return;

      const text = data.text.trim();

      if (!text || !/[\p{L}\p{N}]/u.test(text)) {
        setMessage("");
        setError("لم أجد نصًا واضحًا. جرّب صورة أوضح.");
        return;
      }

      onText(text);
      setProgress(100);
      setMessage("تم استخراج النص. راجعه ثم اضغط «تحقق الآن».");
    } catch (cause) {
      if (currentJob === job.current) {
        setMessage("");
        setError(
          cause instanceof Error && cause.message === "large-image"
            ? "أبعاد الصورة كبيرة جدًا. اختر صورة أصغر."
            : "تعذرت قراءة الصورة. تأكد من الإنترنت وجرّب صورة واضحة."
        );
      }
    } finally {
      if (workerRef.current === worker) workerRef.current = null;
      await worker?.terminate().catch(() => undefined);

      if (currentJob === job.current) {
        setBusy(false);
        onBusy(false);
        if (inputRef.current) inputRef.current.value = "";
      }
    }
  }

  // The upload button and its preview panel share this positioned container.
  return (
    <div style={{ position: "relative" }}>
      {/* Hidden file input: the round upload button opens this field. */}
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        disabled={busy || disabled}
        style={{ display: "none" }}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void readImage(file);
        }}
      />

      {/* Upload button: edit its circular size, pale-blue background, border, and icon here. */}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy || disabled}
        aria-label="إرفاق صورة الخبر"
        title="إرفاق صورة الخبر"
        style={{
          width: 40,
          height: 40,
          display: "grid",
          placeItems: "center",
          padding: 0,
          border: "1px solid #BFDBFE",
          borderRadius: "50%",
          background: "#EFF6FF",
          color: "#2563EB",
          cursor: busy || disabled ? "not-allowed" : "pointer",
          opacity: busy || disabled ? 0.6 : 1,
        }}
      >
        {/* Image icon: adjust its width, height, or stroke to change its visual weight. */}
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="18" height="18" rx="4" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <path d="m21 15-5-5L5 21" />
        </svg>
      </button>

      {/* Preview panel: edit its position, width, white background, border, and shadow here. */}
      {(preview || message || error) && (
        <div
          style={{
            position: "absolute",
            bottom: 50,
            right: 0,
            width: 230,
            maxWidth: "65vw",
            padding: 12,
            borderRadius: 12,
            border: "1px solid #DBEAFE",
            background: "#FFFFFF",
            boxShadow: "0 8px 25px rgba(0,0,0,0.12)",
            zIndex: 10,
            color: "#1E3A8A",
            fontSize: 13,
            lineHeight: 1.7,
          }}
        >
          {/* Image preview: object-fit keeps the selected image visible without cropping it. */}
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview}
              alt="معاينة صورة الخبر"
              style={{
                width: "100%",
                maxHeight: 100,
                objectFit: "contain",
                borderRadius: 8,
              }}
            />
          )}

          {/* OCR progress bar: adjust its width and spacing to change the progress display. */}
          {busy && (
            <progress
              value={progress}
              max={100}
              aria-label="تقدم قراءة الصورة"
              style={{ width: "100%", marginTop: 8 }}
            />
          )}

          <p role="status" aria-live="polite">
            {message}
          </p>

          {/* Error message: the red text color highlights an upload or OCR problem. */}
          {error && (
            <p role="alert" style={{ color: "#B91C1C" }}>
              {error}
            </p>
          )}

          {/* Close preview button: update its padding, blue surface, and border here. */}
          <button
            type="button"
            onClick={removeImage}
            disabled={disabled}
            style={{
              padding: "5px 10px",
              border: "1px solid #DBEAFE",
              borderRadius: 8,
              background: "#EFF6FF",
              color: "#2563EB",
              cursor: "pointer",
            }}
          >
            {busy ? "إلغاء القراءة" : "إغلاق المعاينة"}
          </button>
        </div>
      )}
    </div>
  );
}