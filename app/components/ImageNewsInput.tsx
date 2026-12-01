"use client";

import { useEffect, useRef, useState } from "react";
import type { Worker } from "tesseract.js";

type Props = {
  disabled: boolean;
  onText: (text: string) => void;
  onBusy: (busy: boolean) => void;
  // IMAGE INPUT LANGUAGES: Keep this type and the Arabic/English labels in this component aligned when adding or removing a language.
  language: "ar" | "en";
};
export default function ImageNewsInput({
  disabled,
  onText,
  onBusy,
  language,
}: Props) {
  // IMAGE INPUT DESIGN: The upload button, camera icon, preview image, progress bar, and cancel button are styled in the JSX below. The active component is imported by app/page.tsx.
  // Image input state: these values control the preview, progress message, and upload feedback.
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(0);

  // References keep the hidden file input, OCR worker, and temporary preview URL available between renders.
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

  // Clear the selected image and stop any active OCR task when the user closes the preview.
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

  // Validate and process the selected image before extracting its text for the news field.
  async function readImage(file: File) {
    if (busy || disabled) return;

    setError("");

    // Accept only the image formats supported by this upload control.
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setError(
        language === "ar"
          ? "اختر صورة PNG أو JPG أو WEBP."
          : "Choose a PNG, JPG, or WEBP image."
      );
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    // Keep the upload size limited to protect browser memory and processing time.
    if (file.size > 10 * 1024 * 1024) {
      setError(
        language === "ar"
          ? "حجم الصورة يجب ألا يتجاوز 10 ميجابايت."
          : "The image must be no larger than 10 MB."
      );
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    const currentJob = ++job.current;

    setBusy(true);
    onBusy(true);
    setProgress(0);
    setMessage(
      language === "ar"
        ? "جاري تحميل قارئ الصور..."
        : "Loading the image reader..."
    );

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

      // Resize large images before OCR so the browser can process them more efficiently.
      const scale = Math.min(
        1,
        2400 / Math.max(image.naturalWidth, image.naturalHeight)
      );

      // Canvas prepares a normalized image for the text recognition worker.
      const canvas = document.createElement("canvas");

      canvas.width = Math.max(
        1,
        Math.round(image.naturalWidth * scale)
      );

      canvas.height = Math.max(
        1,
        Math.round(image.naturalHeight * scale)
      );

      const context = canvas.getContext("2d");
      if (!context) throw new Error("canvas");

      context.fillStyle = "white";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      // Load OCR only when needed to keep the initial page bundle smaller.
      const { createWorker } = await import("tesseract.js");

      if (currentJob !== job.current) return;

      // The OCR worker supports Arabic and English text in the uploaded image.
      worker = await createWorker(["ara", "eng"], 1, {
        logger: (event) => {
          if (currentJob !== job.current) return;

          if (event.status === "recognizing text") {
            setMessage(
              language === "ar"
                ? "جاري قراءة النص من الصورة..."
                : "Reading text from the image..."
            );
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
        setError(
          language === "ar"
            ? "لم أجد نصًا واضحًا. جرّب صورة أوضح."
            : "No clear text was found. Try a clearer image."
        );
        return;
      }

      onText(text);
      setProgress(100);
      setMessage(
        language === "ar"
          ? "تم استخراج النص. راجعه ثم اضغط «تحقق الآن»."
          : "Text extracted. Review it, then select Verify Now."
      );
    } catch (cause) {
      if (currentJob === job.current) {
        setMessage("");
        setError(
          cause instanceof Error && cause.message === "large-image"
            ? language === "ar"
              ? "أبعاد الصورة كبيرة جدًا. اختر صورة أصغر."
              : "The image dimensions are too large. Choose a smaller image."
            : language === "ar"
              ? "تعذرت قراءة الصورة. تأكد من الإنترنت وجرّب صورة واضحة."
              : "The image could not be read. Check your connection and try a clear image."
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

  // The upload control and preview are positioned together so the preview can open beside the button.
  return (
    <div style={{ position: "relative", display: "inline-flex" }}>
      {/* Hidden file input: the visible round button opens this control. */}
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        disabled={busy || disabled}
        aria-label={
  language === "ar"
    ? "اختيار صورة الخبر"
    : "Choose News Image"
}
        style={{ display: "none" }}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void readImage(file);
        }}
      />

      {/* Image upload button: adjust the circle size, pale-blue surface, border, and camera icon here. */}
      <button
        type="button"
        className="factroot-round-button"
        onClick={() => inputRef.current?.click()}
        disabled={busy || disabled}
        aria-label={
  language === "ar"
    ? "إرفاق صورة الخبر"
    : "Upload News Image"
}
        style={{
          position: "relative",
          width: 54,
          height: 54,
          padding: 0,
          display: "grid",
          placeItems: "center",
          border: "1px solid #DCE5F5",
          borderRadius: "50%",
          background: "#EDF2FF",
          color: "#1769CC",
          cursor: busy || disabled ? "not-allowed" : "pointer",
          opacity: busy || disabled ? 0.6 : 1,
        }}
      >
        <span className="factroot-button-tooltip">
  {language === "ar"
    ? "أرفق صورة الخبر"
    : "Upload News Image"}
</span>

        {/* Camera icon: change its dimensions or stroke width to adjust the icon appearance. */}
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M14.5 4h-5L7.5 7H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2.5z" />
          <circle cx="12" cy="13" r="4" />
        </svg>
      </button>

      {/* Preview panel: edit its width, white background, border, shadow, and position here. */}
      {(preview || message || error) && (
        <div
          dir={language === "ar" ? "rtl" : "ltr"}
          style={{
            position: "absolute",
            bottom: 68,
            left: 0,
            width: 230,
            maxWidth: "65vw",
            padding: 12,
            borderRadius: 12,
            border: "1px solid #DBEAFE",
            background: "#FFFFFF",
            boxShadow: "0 8px 25px rgba(0,0,0,0.12)",
            zIndex: 20,
            color: "#1E3A8A",
            fontSize: 13,
            lineHeight: 1.7,
            direction: language === "ar" ? "rtl" : "ltr",
          }}
        >
          {/* Selected image preview: object-fit keeps the full image visible inside the preview. */}
          {preview && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={preview}
              alt={language === "ar" ? "معاينة صورة الخبر" : "News image preview"}
              style={{
                width: "100%",
                maxHeight: 100,
                objectFit: "contain",
                borderRadius: 8,
              }}
            />
          )}

          {/* OCR progress bar: update its width and spacing to change the progress display. */}
          {busy && (
            <progress
              value={progress}
              max={100}
              aria-label={
                language === "ar"
                  ? `تقدم قراءة الصورة ${progress} بالمئة`
                  : `Image reading progress ${progress} percent`
              }
              style={{ width: "100%", marginTop: 8 }}
            />
          )}

          <p role="status" aria-live="polite">
            {message}
          </p>

          {/* Upload error text: the red color makes image and OCR issues easy to notice. */}
          {error && (
            <p role="alert" style={{ color: "#B91C1C" }}>
              {error}
            </p>
          )}

          {/* Close or cancel button: edit its pale-blue style and padding to restyle this action. */}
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
            {language === "ar"
              ? busy
                ? "إلغاء القراءة"
                : "إغلاق المعاينة"
              : busy
                ? "Cancel Reading"
                : "Close Preview"}
          </button>
        </div>
      )}
    </div>
  );
}
