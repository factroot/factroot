"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import ImageNewsInput from "./components/ImageNewsInput";
import AuthModal, { AuthUser } from "./components/AuthModal";

type Post = {
  id: string;
  created_at?: string;
  text: string;
  match_score: number;
};

type ResultItem = {
  account: string;
  found: boolean;
  posts: Post[];
  error?: string | object;
};

type CheckResult = {
  status: string;
  news: string;
  keywords: string[];
  accounts_checked: string[];
  best_match: {
    account: string;
    id: string;
    created_at?: string;
    text: string;
    match_score: number;
    ai_confidence?: number;
  } | null;
  results: ResultItem[];
  guest_usage?: {
    used: number;
    limit: number;
    remaining: number;
  };
  url_safety?: {
    verdict: string;
    score: number;
    message: string;
  };
  ai_analysis?: {
  available: boolean;
  model?: string;
  verdict?: "supported" | "contradicted" | "insufficient_evidence";
  confidence?: number;
  explanation_ar?: string;
  explanation_en?: string;
  selected_post_id?: string | null;
  error?: string;
};
};

type GuestUsage = {
  used: number;
  limit: number;
  remaining: number;
};

type SpeechRecognitionResultEventLike = {
  results: ArrayLike<{ 0: { transcript: string } }>;
};

type SpeechRecognitionErrorEventLike = {
  error: string;
};

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
};

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

export default function Home() {
  // THEME CONTROL: The darkMode state selects the light or dark appearance. Theme colors are defined in this file and in app/globals.css.
  const [darkMode, setDarkMode] = useState(false);
  // LANGUAGE CONTROL: To add or remove a language, update this type, the saved-language check below, changeLanguage(), the language buttons, and every translated label in this component.
  const [language, setLanguage] = useState<"ar" | "en">("ar");

  // Load the user's saved theme and language preferences when the home page opens.
  useEffect(() => {
    let savedDarkMode = false;
    let savedLanguage: "ar" | "en" = "ar";

    try {
      savedDarkMode =
        localStorage.getItem("factroot-dark-mode") === "true";

      const storedLanguage =
        localStorage.getItem("factroot-language");

      if (storedLanguage === "ar" || storedLanguage === "en") {
        savedLanguage = storedLanguage;
      }
    } catch {}

    setDarkMode(savedDarkMode);
    setLanguage(savedLanguage);

    document.documentElement.classList.toggle(
      "factroot-dark",
      savedDarkMode
    );

    document.documentElement.lang = savedLanguage;
    document.documentElement.dir =
      savedLanguage === "ar" ? "rtl" : "ltr";
  }, []);

  // THEME BEHAVIOR: This function changes the active theme, updates the document class, and saves the choice. The matching dark colors are in app/globals.css.
  function setTheme(mode: "dark" | "light") {
    const isDark = mode === "dark";

    setDarkMode(isDark);

    document.documentElement.classList.toggle(
      "factroot-dark",
      isDark
    );

    try {
      localStorage.setItem(
        "factroot-dark-mode",
        String(isDark)
      );
    } catch {}
  }

  // LANGUAGE BEHAVIOR: This updates the displayed language, page direction (RTL/LTR), and saved preference. Keep the language buttons and translated text in sync when editing supported languages.
  function changeLanguage(newLanguage: "ar" | "en") {
    setLanguage(newLanguage);

    document.documentElement.lang = newLanguage;
    document.documentElement.dir =
      newLanguage === "ar" ? "rtl" : "ltr";

    try {
      localStorage.setItem(
        "factroot-language",
        newLanguage
      );
    } catch {}
  }
  const [news, setNews] = useState("");
  const [imageReading, setImageReading] = useState(false);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [showTopButton, setShowTopButton] = useState(false);
  const [error, setError] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [guestUsage, setGuestUsage] = useState<GuestUsage | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState("");
  const [speechSupported, setSpeechSupported] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const resultRef = useRef<HTMLElement>(null);
  const accountButtonRef = useRef<HTMLButtonElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);

  async function checkNews() {
    if (!news.trim()) {
      setError("فضلاً أدخل الخبر أولاً.");
      return;
    }
    const inputText = news.trim();

const hasHttpScheme = /^https?:\/\//i.test(inputText);

// Detect inputs that look like URLs, including URLs without a protocol.
const looksLikeUrl =
  /^(?:[a-z][a-z0-9+.-]*:\/\/|www\.)/i.test(inputText) ||
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}(?:[/:?#][^\s]*)?$/i.test(inputText);

// Do not automatically add HTTPS to incomplete URLs.
if (looksLikeUrl && !hasHttpScheme) {
  setError(
    language === "ar"
      ? "الرابط غير مكتمل. يجب أن يبدأ بـ http:// أو https://."
      : "The URL is incomplete. It must start with http:// or https://."
  );
  setResult(null);
  return;
}

const isUrl = hasHttpScheme;
const normalizedUrl = isUrl ? inputText : "";


    const endpoint = isUrl
      ? "http://localhost:8000/check-url"
      : "http://localhost:8000/check";

    const payload = isUrl
      ? { url: normalizedUrl }
      : { text: news };
    setLoading(true);
    setError("");
    setResult(null);

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.detail?.code === "guest_limit_reached") {
          setError(data.detail.message);
          setAuthOpen(true);
          return;
        }
        const detail =
          typeof data.detail === "string"
            ? data.detail
            : typeof data.message === "string"
            ? data.message
            : "";
        setError(detail || "حدث خطأ أثناء التحقق من الخبر.");
        return;
      }

      if (data.status === "خطأ") {
        setError(data.message || "حدث خطأ أثناء التحقق.");
        return;
      }

      setResult(data);
      if (data.guest_usage) setGuestUsage(data.guest_usage);
    } catch (err) {
      setError(
        "تعذر الاتصال بالخادم. تأكدي من تشغيل Backend على المنفذ 8000."
      );
    } finally {
      setLoading(false);
    }
  }

  function startVoiceInput() {
    const speechWindow = window as typeof window & {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };

    const Recognition =
      speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;

    if (!Recognition) {
      setSpeechSupported(false);
      setVoiceStatus(
        language === "ar"
          ? "ميزة تحويل الصوت إلى نص غير مدعومة في هذا المتصفح. جرّب Chrome أو Edge."
          : "Speech input is not supported in this browser. Try Chrome or Edge."
      );
      return;
    }

    const recognition = new Recognition();
    recognition.lang = language === "ar" ? "ar-SA" : "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = () => {
      setIsListening(true);
      setVoiceStatus(
        language === "ar"
          ? "الميكروفون يعمل الآن. ابدأ بالتحدث."
          : "The microphone is listening. Start speaking."
      );
      setError("");
    };

    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript ?? "")
        .join(" " )
        .trim();

      if (transcript) {
        setNews((current) =>
          current.trim() ? `${current.trim()} ${transcript}` : transcript
        );
        setVoiceStatus("");
      }
    };

    recognition.onerror = (event) => {
      setIsListening(false);
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setVoiceStatus(
          language === "ar"
            ? "لم يتم السماح باستخدام الميكروفون. اسمح للموقع بالوصول إلى الميكروفون ثم حاول مرة أخرى."
            : "Microphone access was not allowed. Allow access, then try again."
        );
      } else if (event.error === "no-speech") {
        setVoiceStatus(
          language === "ar"
            ? "لم أسمع كلامًا واضحًا. حاول مرة أخرى وتحدث بالقرب من الميكروفون."
            : "No clear speech was detected. Try again and speak near the microphone."
        );
      } else {
        setVoiceStatus(
          language === "ar"
            ? "تعذر تحويل الصوت إلى نص. حاول مرة أخرى."
            : "Speech could not be converted to text. Please try again."
        );
      }
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognition.start();
  }

  function speakText(text: string, customRate?: number) {
    if (!("speechSynthesis" in window)) {
      setVoiceStatus(
        language === "ar"
          ? "ميزة قراءة النص غير مدعومة في هذا المتصفح."
          : "Text-to-speech is not supported in this browser."
      );
      return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === "ar" ? "ar-SA" : "en-US";
    utterance.rate = customRate ?? (language === "ar" ? 1.03 : 0.95);
    utterance.pitch = 1;

    const voices = window.speechSynthesis.getVoices();
    const matchingVoice =
      voices.find((voice) => voice.lang.toLowerCase() === utterance.lang.toLowerCase()) ||
      voices.find((voice) =>
        voice.lang.toLowerCase().startsWith(language === "ar" ? "ar" : "en")
      );

    if (matchingVoice) utterance.voice = matchingVoice;

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => {
      setIsSpeaking(false);
      setVoiceStatus(
        language === "ar"
          ? "تعذر تشغيل القراءة الصوتية."
          : "The page could not be read aloud. Please try again."
      );
    };

    window.speechSynthesis.speak(utterance);
  }

  function stopSpeaking() {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
  }

  function readResultAloud() {
  if (!result) return;

  if (result.url_safety) {
    if (language === "en") {
      const linkResult =
        result.url_safety.verdict === "unsafe"
          ? "A known threat was detected. This link is dangerous. Do not open it."
          : "No known threat was found. However, this does not guarantee that the link is one hundred percent safe.";

      speakText(`Verification result. ${linkResult}`);
      return;
    }

    const linkResult =
      result.url_safety.verdict === "unsafe"
        ? "تم اكتشاف تهديد معروف. الرابط خطر. لا تفتحه."
        : "لم يتم العثور على تهديد معروف. ولكن هذا لا يضمن سلامة الرابط مئة بالمئة.";

    speakText(`نتيجة التحقق. ${linkResult}`);
    return;
  }

  const aiResult = result.ai_analysis;

  if (language === "en") {
    const statusText =
      aiResult?.available === false
        ? "AI analysis is temporarily unavailable."
        : aiResult?.verdict === "supported"
          ? "The claim is supported by an official source."
          : aiResult?.verdict === "contradicted"
            ? "The claim contradicts an official source."
            : "There is insufficient official evidence.";

    const confidenceText =
      aiResult?.available &&
      aiResult.verdict !== "insufficient_evidence" &&
      typeof aiResult.confidence === "number"
        ? `AI confidence is ${aiResult.confidence} percent.`
        : "";

    const explanationText = aiResult?.explanation_en ?? "";

    speakText(
      `Verification result. ${statusText} ${explanationText} ${confidenceText}`
    );
    return;
  }

  const statusText =
    aiResult?.available === false
      ? "تحليل الذكاء الاصطناعي غير متاح مؤقتًا."
      : aiResult?.verdict === "supported"
        ? "الخبر مدعوم من مصدر رسمي."
        : aiResult?.verdict === "contradicted"
          ? "الخبر متعارض مع مصدر رسمي."
          : "لم نجد دليلًا رسميًا كافيًا.";

  const confidenceText =
    aiResult?.available &&
    aiResult.verdict !== "insufficient_evidence" &&
    typeof aiResult.confidence === "number"
      ? `درجة ثقة الذكاء الاصطناعي ${aiResult.confidence} بالمئة.`
      : "";

  const explanationText = (aiResult?.explanation_ar ?? "").replace(
  / و/g,
  "، و"
);

    speakText(
  `نتيجة التحقق. ${statusText} ${explanationText} ${confidenceText}`,
  0.98
);

}

  function readPageAloud() {
    setVoiceStatus("");
    if (language === "ar") {
      speakText(
        "أهلًا بك في منصة جذر الحقيقة. هذه منصة للتحقق من الأخبار. يمكنك إدخال الخبر بالكتابة، أو بالصوت، أو من صورة. بعد إدخال الخبر، اختر زر تحقق الآن. ستعرض المنصة نتيجة التحقق، وأي مصدر رسمي مرتبط بالخبر."
      );
      return;
    }

    speakText(
      "Welcome to FactRoot. This platform helps you verify news using trusted official sources. You can type the news, enter it by voice, or extract it from an image, then select Verify Now. The website will display the verification result and any related official sources."
    );
  }

  useEffect(() => {
    fetch("http://localhost:8000/auth/me", {
      credentials: "include",
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (data?.user) setCurrentUser(data.user);
      })
      .catch(() => undefined);

    fetch("http://localhost:8000/auth/guest-usage", {
      credentials: "include",
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (data) setGuestUsage(data);
      })
      .catch(() => undefined);

    const handleScroll = () => {
      setShowTopButton(window.scrollY > 300);
    };

    window.addEventListener("scroll", handleScroll);

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  async function logout() {
    try {
      await fetch("http://localhost:8000/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } finally {
      setCurrentUser(null);
      setAccountMenuOpen(false);
    }
  }

  function scrollToSection(id: string) {
    const section = document.getElementById(id);

    if (section) {
      window.scrollTo({
        top: section.offsetTop - 60,
        behavior: "smooth",
      });
    }
  }

 const aiVerdict = result?.ai_analysis?.verdict;
const hasStrongMatch = aiVerdict === "supported";
const hasContradiction = aiVerdict === "contradicted";
const aiUnavailable = result?.ai_analysis?.available === false;
const aiExplanation =
  language === "ar"
    ? result?.ai_analysis?.explanation_ar
    : result?.ai_analysis?.explanation_en;

// Result color tokens: update these colors to change the AI status panel for each verdict.
const aiStatusBackground = aiUnavailable
  ? "#FEE2E2"
  : hasStrongMatch
    ? "#E8F5E9"
    : hasContradiction
      ? "#FEE2E2"
      : "#FFF7E6";

const aiStatusColor = aiUnavailable
  ? "#B91C1C"
  : hasStrongMatch
    ? "#2E7D32"
    : hasContradiction
      ? "#B91C1C"
      : "#B45309";

const aiStatusText =
  language === "ar"
    ? aiUnavailable
      ? "⚠️ تعذر تشغيل تحليل الذكاء الاصطناعي مؤقتًا"
      : hasStrongMatch
        ? "✅ الخبر مدعوم من مصدر رسمي"
        : hasContradiction
          ? "❌ الخبر متعارض مع مصدر رسمي"
          : "ℹ️ لم نجد دليلًا رسميًا كافيًا"
    : aiUnavailable
      ? "⚠️ AI analysis is temporarily unavailable"
      : hasStrongMatch
        ? "✅ The claim is supported by an official source"
        : hasContradiction
          ? "❌ The claim contradicts an official source"
          : "ℹ️ Insufficient official evidence";

  const guestLimitReached = !currentUser && guestUsage?.remaining === 0;

  useEffect(() => {
    if (result) resultRef.current?.focus();
  }, [result]);

  useEffect(() => {
    if (!accountMenuOpen) return;
    accountMenuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
    const closeMenu = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setAccountMenuOpen(false);
      accountButtonRef.current?.focus();
    };
    window.addEventListener("keydown", closeMenu);
    return () => window.removeEventListener("keydown", closeMenu);
  }, [accountMenuOpen]);

  // The main page styles below control the page background, spacing, and overall visual layout.
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="factroot-home"
      lang={language}
      dir={language === "ar" ? "rtl" : "ltr"}
      style={{
        minHeight: "100vh",
        background: `
          radial-gradient(
            circle at 15% 20%,
            rgba(37,99,235,.08), 
            transparent 350px
          ),
          radial-gradient(
            circle at 85% 70%,
            rgba(96,165,250,.08),
            transparent 350px
          ),
          linear-gradient(
            180deg,
            #f8fbff 0%,
            #eef4fb 100%
          )
        `,
        padding: "50px 20px",
        // PAGE FONT: Change this fontFamily value to update the main page typography.
        fontFamily: "Arial, sans-serif",
        position: "relative",
        overflowX: "clip",
      }}
    >
      {/* Main page canvas: adjust the gradient, spacing, and font here to restyle the full page. */}
      <a className="factroot-skip-link" href="#news-input">
        {language === "ar" ? "تجاوز إلى إدخال الخبر" : "Skip to news input"}
      </a>
      {/* Decorative blue glow on the left side of the page background. */}
 {/* دائرة كبيرة يسار */}
<div
  style={{
    position: "absolute",
    width: 520,
    height: 520,
    borderRadius: "50%",
    background: "rgba(59,130,246,.10)",
    top: -80,
    left: -220,
    filter: "blur(25px)",
    zIndex: 0,
  }}
/>

{/* Decorative blue glow on the right side of the page background. */}
{/* دائرة كبيرة يمين */}
<div
  style={{
    position: "absolute",
    width: 450,
    height: 450,
    borderRadius: "50%",
    background: "rgba(96,165,250,.08)",
    bottom: -120,
    right: -180,
    filter: "blur(25px)",
    zIndex: 0,
  }}
/>

{/* Low-opacity background logo; change its size or opacity for a softer watermark. */}
{/* شعار بالخلفية */}
<img
  src="/logo.png"
  alt=""
  style={{
    position: "absolute",
    left: 60,
    top: 180,
    width: 320,
    opacity: 0.035,
    filter: "grayscale(100%)",
    pointerEvents: "none",
    zIndex: 0,
  }}
/>

{/* Decorative dot pattern; adjust its color, size, and opacity to change the background detail. */}
{/* نقاط زخرفية */}
<div
  style={{
    position: "absolute",
    left: 60,
    top: 420,
    width: 120,
    height: 120,
    backgroundImage:
      "radial-gradient(#60A5FA 2px, transparent 2px)",
    backgroundSize: "18px 18px",
    opacity: .25,
    zIndex: 0,
  }}
/>

<div
  style={{
    position: "absolute",
    right: 70,
    top: 250,
    width: 120,
    height: 120,
    backgroundImage:
      "radial-gradient(#60A5FA 2px, transparent 2px)",
    backgroundSize: "18px 18px",
    opacity: .25,
    zIndex: 0,
  }}
/>

      {/* Header: this section controls the logo, navigation, and top-level account actions. */}
      {/* =========================
          الهيدر
      ========================= */}

      <header
        className="factroot-header"
        dir="ltr"
        style={{
          background: "#fff",
          borderRadius: 16,
          padding: "18px 40px",
          margin: "0 auto 35px",
          position: "relative",
          zIndex: 2,
          boxShadow: "0 4px 12px rgba(0,0,0,0.06)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 30,
          flexWrap: "wrap",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
          }}
        >
          {/* Main brand logo: adjust width and height to change its display size. */}
          <img
            src="/logo.png"
            className="factroot-logo"
            width={130}
            height={130}
            alt="FactRoot logo"
          />

          <div>
            <h1
              style={{
                margin: 0,
                fontSize: 45,
                fontWeight: "bold",
                color: "#000",
              }}
            >
              Fact
              <span style={{ color: "#2563EB" }}>
                Root
              </span>
            </h1>

            <p
              style={{
                margin: 0,
                fontSize: 16,
                color: "#555",
              }}
            >
            {language === "ar"
  ? "تحقق من الأخبار من مصادر موثوقة"
  : "Verify news using trusted sources"}
            </p>
          </div>
        </div>

       <nav
  className="factroot-nav"
  dir={language === "ar" ? "rtl" : "ltr"}
  style={{
    alignItems: "center",
    flexWrap: "wrap",
    display: "flex",
    gap: 30,
    fontSize: 17,
    fontWeight: 600,
    paddingRight: 210,
  }}
>
  <div
  style={{
    position: "absolute",
    top: 18,
    right: 24,
    display: "flex",
    alignItems: "center",
    gap: 8,
    direction: "ltr",
    zIndex: 20,
    transform: "scale(0.88)",
    transformOrigin: "top right",
  }}
>
  {/* Theme switcher container: edit its size, border, and surface colors here. */}
  {/* Dark / Light */}
  <div
    style={{
      width: 118,
      height: 50,
      padding: 4,
      display: "flex",
      alignItems: "center",
      borderRadius: 999,
      border: darkMode
        ? "1px solid #40577B"
        : "1px solid #CBD5E1",
      background: darkMode
        ? "#17263D"
        : "#F1F5F9",
      boxSizing: "border-box",
    }}
  >
    {/* Dark mode button: update its active background, icon color, and shadow here. */}
    {/* Moon */}
    <button
      type="button"
      onClick={() => setTheme("dark")}
      aria-label="Dark mode"
      title="Dark mode"
      style={{
        width: 42,
        height: 42,
        border: "none",
        borderRadius: "50%",
        cursor: "pointer",
        display: "grid",
        placeItems: "center",
        fontSize: 22,
        transition: "all .25s ease",

        background: darkMode
          ? "linear-gradient(135deg,#2563EB,#4F7CFF)"
          : "transparent",

        color: darkMode
          ? "#FFFFFF"
          : "#64748B",

        boxShadow: darkMode
          ? "0 4px 14px rgba(37,99,235,.45)"
          : "none",
      }}
    >
      ☾
    </button>

    {/* Light mode button: update its active background, icon color, and shadow here. */}
    {/* Sun */}
    <button
      type="button"
      onClick={() => setTheme("light")}
      aria-label="Light mode"
      title="Light mode"
      style={{
        width: 42,
        height: 42,
        border: "none",
        borderRadius: "50%",
        cursor: "pointer",
        display: "grid",
        placeItems: "center",
        fontSize: 20,
        transition: "all .25s ease",

        background: !darkMode
          ? "#FFFFFF"
          : "transparent",

        color: !darkMode
          ? "#2563EB"
          : "#94A3B8",

        boxShadow: !darkMode
          ? "0 3px 10px rgba(15,23,42,.12)"
          : "none",
      }}
    >
      ☼
    </button>
  </div>

  {/* Divider between the theme and language controls. */}
  {/* Divider */}
  <div
    style={{
      width: 1,
      height: 40,
      background: darkMode
        ? "#3B4E6A"
        : "#CBD5E1",
    }}
  />

  {/* Language switcher container: edit the selected and unselected button colors here. */}
  {/* AR / EN */}
  <div
    style={{
      height: 50,
      padding: 4,
      display: "flex",
      alignItems: "center",
      gap: 2,
      borderRadius: 999,
      border: darkMode
        ? "1px solid #40577B"
        : "1px solid #CBD5E1",
      background: darkMode
        ? "#17263D"
        : "#F1F5F9",
      boxSizing: "border-box",
    }}
  >
    {/* Arabic language button: change its label, selected background, border, or text color here. */}
    <button
      type="button"
      onClick={() => changeLanguage("ar")}
      aria-label="العربية"
      style={{
        width: 42,
        height: 42,
        borderRadius: "50%",
        cursor: "pointer",
        fontSize: 14,
        fontWeight: 800,
        transition: "all .25s ease",

        border:
          language === "ar"
            ? "2px solid #477AFF"
            : "2px solid transparent",

        background:
          language === "ar"
            ? darkMode
              ? "#1C3154"
              : "#FFFFFF"
            : "transparent",

        color:
          language === "ar"
            ? "#4F7CFF"
            : darkMode
            ? "#94A3B8"
            : "#64748B",
      }}
    >
      AR
    </button>

    {/* English language button: change its label, selected background, border, or text color here. */}
    <button
      type="button"
     onClick={() => changeLanguage("en")}
      aria-label="English"
      style={{
        width: 42,
        height: 42,
        border: "none",
        borderRadius: "50%",
        cursor: "pointer",
        fontSize: 14,
        fontWeight: 700,
        transition: "all .25s ease",

        background:
          language === "en"
            ? "linear-gradient(135deg,#2563EB,#4F7CFF)"
            : "transparent",

        color:
          language === "en"
            ? "#FFFFFF"
            : darkMode
            ? "#CBD5E1"
            : "#64748B",
      }}
    >
      EN
    </button>
  </div>
</div>

          {/* Navigation button: adjust the font, spacing, and hover treatment for this link. */}
          <button
            type="button"
            style={{
              cursor: "pointer",
              border: "none",
              background: "transparent",
              color: "inherit",
              font: "inherit",
              padding: 4,
            }}
            onClick={() =>
              scrollToSection("how-it-works")
            }
          >
           {language === "ar" ? "كيف يعمل؟" : "How It Works?"}
          </button>

          {/* About navigation button: keep its style consistent with the other header links. */}
          <button
            type="button"
            style={{
              cursor: "pointer",
              border: "none",
              background: "transparent",
              color: "inherit",
              font: "inherit",
              padding: 4,
            }}
            onClick={() =>
              scrollToSection("about")
            }
          >
           {language === "ar" ? "من نحن" : "About Us"}
          </button>
          {currentUser ? (
            <div style={{ position: "relative" }}>
              {/* Account menu button: its pill shape, avatar, and blue surface define the signed-in state. */}
              <button
                ref={accountButtonRef}
                type="button"
                onClick={() => setAccountMenuOpen((open) => !open)}
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                aria-controls="account-menu"
                aria-label={
                  language === "ar"
                    ? `فتح قائمة حساب ${currentUser.name}`
                    : `Open ${currentUser.name}'s account menu`
                }
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 7,
                  padding: "5px 10px 5px 13px",
                  border: "1px solid #38BDF8",
                  borderRadius: 999,
                  background: "#38BDF8",
                  color: "#FFFFFF",
                  fontWeight: 700,
                  fontSize: 14,
                  cursor: "pointer",
                  boxShadow: "0 4px 12px rgba(14,165,233,.2)",
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    display: "grid",
                    placeItems: "center",
                    width: 26,
                    height: 26,
                    borderRadius: "50%",
                    background: "#2563EB",
                    color: "#FFFFFF",
                    fontSize: 12,
                  }}
                >
                  {currentUser.name.trim().charAt(0).toUpperCase()}
                </span>
                <span>{currentUser.name}</span>
                <span aria-hidden="true" style={{ color: "#FFFFFF", fontSize: 11 }}>⌄</span>
              </button>

              {accountMenuOpen && (
                <div
                  ref={accountMenuRef}
                  id="account-menu"
                  role="menu"
                  aria-label={language === "ar" ? "قائمة الحساب" : "Account menu"}
                  style={{
                    position: "absolute",
                    top: "calc(100% + 10px)",
                    left: 0,
                    zIndex: 50,
                    width: 230,
                    padding: 10,
                    border: "1px solid #E2E8F0",
                    borderRadius: 14,
                    background: "#FFFFFF",
                    boxShadow: "0 14px 35px rgba(15,23,42,.16)",
                  }}
                >
                  <div style={{ padding: "8px 10px 12px", borderBottom: "1px solid #EEF2F7" }}>
                    <strong style={{ display: "block", color: "#172033", marginBottom: 4 }}>
                      {currentUser.name}
                    </strong>
                    <span style={{ color: "#64748B", fontSize: 13, overflowWrap: "anywhere" }}>
                      {currentUser.email}
                    </span>
                  </div>
                  {/* History menu link: adjust its padding and text color to restyle this menu item. */}
                  <Link
                    href="/account"
                    role="menuitem"
                    style={{
                      display: "block",
                      marginTop: 8,
                      padding: "10px 12px",
                      borderRadius: 9,
                      color: "#1D4ED8",
                      textDecoration: "none",
                      fontWeight: 700,
                    }}
                  >
                    {language === "ar" ? "السجل" : "History"}
                  </Link>
                  {currentUser.role === "admin" && (
                    <Link
                      href="/admin"
                      role="menuitem"
                      style={{
                        display: "block",
                        padding: "10px 12px",
                        borderRadius: 9,
                        color: "#7C3AED",
                        textDecoration: "none",
                        fontWeight: 700,
                      }}
                    >
                      {/* Admin menu link: this item is shown only to users with the admin role. */}
                      {language === "ar" ? "لوحة الإدارة" : "Admin Dashboard"}
                    </Link>
                  )}
                  {/* Logout button: edit the red text color and spacing to change its visual priority. */}
                  <button
                    type="button"
                    onClick={logout}
                    role="menuitem"
                    style={{
                      width: "100%",
                      marginTop: 8,
                      padding: "10px 12px",
                      border: "none",
                      borderRadius: 9,
                      background: "transparent",
                      color: "#DC2626",
                      textAlign: "right",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {language === "ar" ? "تسجيل الخروج" : "Log Out"}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              style={{
                padding: "10px 18px",
                border: "none",
                borderRadius: 11,
                background: "#2563EB",
                color: "#FFFFFF",
                fontSize: 15,
                fontWeight: 800,
                cursor: "pointer",
                boxShadow: "0 5px 12px rgba(37,99,235,.22)",
              }}
            >
              {/* Login button: update the blue fill, radius, and shadow to restyle the main account action. */}
             {language === "ar" ? "تسجيل الدخول" : "Login"}
            </button>
          )}
        </nav>
      </header>

      {/* Hero section: change the heading size, text width, and spacing to adjust the first impression. */}
      <div
  className="factroot-hero"
  style={{
    position: "relative",
    zIndex: 1,
    textAlign: "center",
    marginBottom: 45,
  }}
>
  <h1
    style={{
      fontSize: 48,
      fontWeight: "bold",
      color: "#14213D",
      marginBottom: 15,
      lineHeight: 1.2,
    }}
  >
   {language === "ar"
  ? "منصة ذكية للتحقق من الأخبار"
  : "Smart News Verification Platform"}
  </h1>

  <p
    style={{
      fontSize: 22,
      color: "#6B7280",
      maxWidth: 800,
      margin: "0 auto",
      lineHeight: 1.8,
    }}
  >
   {language === "ar"
  ? "أدخل الخبر الذي تريد التحقق منه، وسنقوم بمقارنته مع المصادر الرسمية لإخبارك بالحقيقة."
  : "Enter the news you want to verify, and we will compare it with official sources to help verify the information."}
  </p>
</div>


      {/* Shared sign-in and registration dialog; its detailed appearance is styled in AuthModal.tsx. */}
      <AuthModal
        isOpen={authOpen}
        language={language}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={setCurrentUser}
      />

      {/* Verification panel: the white card, border radius, and shadow define the main input area. */}
      {/* =========================
          مربع التحقق
      ========================= */}

      <section
        className="factroot-check"
        style={{
          maxWidth: 1100,
          margin: "0 auto",
          background: "#fff",
          padding: 50,
          borderRadius: 20,
          boxShadow:
            "0 8px 25px rgba(0,0,0,0.08)",
          position: "relative",
          zIndex: 2,
        }}
      >
        <div style={{ position: "relative" }}>
  <label className="factroot-visually-hidden" htmlFor="news-input">
    {language === "ar"
      ? "الخبر أو الرابط المراد التحقق منه"
      : "News or link to verify"}
  </label>
  {/* News input: adjust the field background, border, padding, and height to change the input design. */}
  <textarea
    id="news-input"
    disabled={imageReading}
    rows={4}
    aria-describedby="voice-status"
    style={{
      width: "100%",
      boxSizing: "border-box",
      padding: "18px 18px 76px",
      borderRadius: 16,
      border: "1px solid #D1D5DB",
      fontSize: 16,
      resize: "vertical",
      outline: "none",
      lineHeight: "1.8",
      color: "#374151",
      background: "#FCFCFD",
      display: "block",
    }}
    placeholder={
  language === "ar"
    ? "ألصق الخبر أو الرابط الذي تريد التحقق منه هنا"
    : "Paste the news or link you want to verify here"
}
    value={news}
    onChange={(e) => setNews(e.target.value)}
  />

  <div
    style={{
      position: "absolute",
      bottom: 16,
      right: 16,
      display: "flex",
      alignItems: "center",
      gap: 8,
    }}
  >
    {/* Image upload control: its button and preview panel are styled in the shared image input component. */}
    <ImageNewsInput
      disabled={loading || isListening}
      language={language}
      onBusy={setImageReading}
      onText={(text: string) => {
        setNews(text);
        setResult(null);
        setError("");
      }}
    />
    {/* Voice input button: edit the circular size, active color, and microphone icon here. */}
    <button
  type="button"
  className="factroot-round-button"
  onClick={startVoiceInput}
  disabled={isListening || imageReading || loading}
 aria-label={
  language === "ar"
    ? isListening
      ? "أستمع الآن"
      : "تحدث بالخبر"
    : isListening
    ? "Listening now"
    : "Speak the News"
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
    background: isListening ? "#DBEAFE" : "#EDF2FF",
    color: "#1769CC",
    cursor: isListening || imageReading || loading
      ? "not-allowed"
      : "pointer",
  }}
>
 <span className="factroot-button-tooltip">
  {language === "ar"
    ? "تحدث بالخبر"
    : "Speak the News"}
</span>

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
    <rect x="9" y="2" width="6" height="12" rx="3" />
    <path d="M5 10v2a7 7 0 0 0 14 0v-2" />
    <path d="M12 19v3M8 22h8" />
  </svg>
</button>

    
  </div>
</div>

        <div
          style={{
            display: "flex",
            gap: 10,
            justifyContent: "center",
            flexWrap: "wrap",
            marginTop: 14,
          }}
        >
          

        
        </div>

        <p
          id="voice-status"
          role="status"
          aria-live="polite"
          style={{
            minHeight: 24,
            margin: "10px 0 0",
            textAlign: "center",
            color: speechSupported ? "#4B5563" : "#B45309",
            fontSize: 14,
          }}
        >
          {voiceStatus}
        </p>

        {error && (
          <div
            role="alert"
            aria-live="assertive"
            style={{
              marginTop: 15,
              padding: 12,
              borderRadius: 10,
              background: "#FDECEC",
              color: "#C62828",
              textAlign: "center",
              fontWeight: "bold",
            }}
          >
            {error}
          </div>
        )}

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: 10,
            flexWrap: "wrap",
            marginTop: 18,
          }}
        >
          {/* Page read-aloud button: change its purple surface, border, and text style here. */}
          <button
            type="button"
            onClick={isSpeaking ? stopSpeaking : readPageAloud}
            aria-label={
              language === "ar"
                ? isSpeaking
                  ? "إيقاف القراءة الصوتية"
                  : "قراءة محتوى الصفحة بصوت واضح"
                : isSpeaking
                  ? "Stop reading the page"
                  : "Read the page aloud"
            }
            title={
              language === "ar"
                ? "استمع إلى شرح مختصر وواضح للصفحة"
                : "Listen to a clear overview of the page"
            }
            style={{
              padding: "10px 16px",
              border: "1px solid #C7D2FE",
              borderRadius: 11,
              background: "#F5F3FF",
              color: "#5B21B6",
              fontWeight: 800,
              cursor: "pointer",
            }}
          >
            {language === "ar"
              ? isSpeaking
                ? "⏹️ إيقاف القراءة"
                : "🔊 استمع لشرح الصفحة"
              : isSpeaking
                ? "⏹️ Stop Reading"
                : "🔊 Listen to Page Guide"}
          </button>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            marginTop: 25,
          }}
        >
          {/* Main verification button: its width, height, blue fill, and shadow control the primary action. */}
          <button
            type="button"
            aria-label={
              language === "ar"
                ? guestLimitReached
                  ? "تسجيل الدخول للمتابعة"
                  : loading
                    ? "جار التحقق"
                    : "تحقق من الخبر أو الرابط"
                : guestLimitReached
                  ? "Sign in to continue"
                  : loading
                    ? "Verification in progress"
                    : "Verify the news or link"
            }
            onClick={guestLimitReached ? () => setAuthOpen(true) : checkNews}
            disabled={loading || imageReading}
            style={{
              width: 220,
              height: 50,
              background: loading
                ? "#93C5FD"
                : "#3B82F6",
              color: "#fff",
              border: "none",
              borderRadius: 14,
              fontSize: 17,
              fontWeight: "bold",
              cursor: loading
                ? "not-allowed"
                : "pointer",
              transition: "all 0.25s ease",
              boxShadow:
                "0 8px 18px rgba(59,130,246,0.25)",
            }}
          >
           {guestLimitReached
  ? language === "ar" ? "سجّل الدخول للمتابعة" : "Sign In to Continue"
  : loading
  ? "⏳ جاري التحقق..."
  : language === "ar"
  ? "🔍 تحقق الآن"
  : "🔍 Verify Now"}
          </button>
        </div>

        {!currentUser && guestUsage && (
          <div
            style={{
              marginTop: 18,
              padding: 12,
              borderRadius: 10,
              background: guestUsage.remaining > 0 ? "#EFF6FF" : "#FFF7ED",
              color: guestUsage.remaining > 0 ? "#1D4ED8" : "#C2410C",
              textAlign: "center",
              fontWeight: 700,
            }}
          >
            {/* Guest usage notice: these background and text colors distinguish remaining attempts from the limit. */}
            {guestUsage.remaining > 0
              ? language === "ar"
                ? `تبقّى لك ${guestUsage.remaining} من أصل ${guestUsage.limit} محاولات كزائر.`
                : `${guestUsage.remaining} of ${guestUsage.limit} guest attempts remaining.`
              : language === "ar"
                ? "انتهت محاولات الزائر. سجّلي الدخول للمتابعة بلا حد."
                : "Your guest attempts have ended. Sign in to continue without this limit."}
          </div>
        )}

      {/* Result area: edit the card background, border, and spacing to restyle the verification output. */}
      {/* =========================
          النتيجة
      ========================= */}

      {result && (
        <section
          ref={resultRef}
          tabIndex={-1}
          className="factroot-result"
          aria-live="polite"
          style={{
            marginTop: 30,
            background: "#F8FAFC",
            border: "1px solid #E5E7EB",
            padding: 20,
            borderRadius: 12,
          }}
        >
          <h2
            style={{
              marginTop: 0,
              color: "#14213D",
            }}
          >
            {language === "ar" ? "نتيجة التحقق" : "Verification Result"}
          </h2>

          {result.url_safety && (
            <div
              role="status"
              aria-live="polite"
              style={{
                padding: 18, marginBottom: 18, borderRadius: 12,
                border: `1px solid ${result.url_safety.verdict === "unsafe" ? "#FCA5A5" : "#BFDBFE"}`,
                background: result.url_safety.verdict === "unsafe" ? "#FEF2F2" : "#EFF6FF",
                color: result.url_safety.verdict === "unsafe" ? "#991B1B" : "#1E3A8A",
              }}
            >
              {/* URL safety panel: update the warning and safe-state colors without changing the verdict logic. */}
              <h3 style={{ marginTop: 0 }}>
  {language === "ar" ? "فحص أمان الرابط" : "Link Safety Check"}
</h3>

<p>
  <strong>{language === "ar" ? "الرابط:" : "Link:"}</strong>{" "}
  <span style={{ overflowWrap: "anywhere" }}>
    {result.news}
  </span>
</p>

<p>
  <strong>{language === "ar" ? "النتيجة:" : "Result:"}</strong>{" "}
  {result.url_safety.verdict === "unsafe"
    ? language === "ar"
      ? "تم اكتشاف تهديد معروف"
      : "A known threat was detected"
    : language === "ar"
      ? "لم يتم العثور على تهديد معروف"
      : "No known threat was found"}
</p>

<p>
  {result.url_safety.verdict === "unsafe"
    ? language === "ar"
      ? "تحذير: الرابط خطر أو مضلل. تجنب فتحه."
      : "Warning: The link is dangerous or deceptive. Avoid opening it."
    : language === "ar"
      ? "لم يتم العثور على تهديد معروف، ولكن هذا لا يضمن سلامة الرابط مئة بالمئة."
      : "No known threat was found, but this does not guarantee that the link is one hundred percent safe."}
</p>

<p style={{ fontSize: 13 }}>
  {language === "ar"
    ? "مهم: لا تدخل كلمات المرور أو البيانات الشخصية في مواقع غير موثوقة."
    : "Important: Do not enter passwords or personal information on untrusted websites."}
</p>
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-start", marginBottom: 16 }}>
            {/* Result read-aloud button: keep this control visually consistent with the page guide button. */}
            <button
              type="button"
              onClick={isSpeaking ? stopSpeaking : readResultAloud}
              aria-label={
                language === "ar"
                  ? isSpeaking
                    ? "إيقاف قراءة نتيجة التحقق"
                    : "قراءة نتيجة التحقق بصوت عال"
                  : isSpeaking
                    ? "Stop reading the result"
                    : "Read the verification result aloud"
              }
              style={{
                padding: "10px 16px",
                border: "1px solid #C7D2FE",
                borderRadius: 11,
                background: "#F5F3FF",
                color: "#5B21B6",
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              {language === "ar"
                ? isSpeaking
                  ? "⏹️ إيقاف القراءة"
                  : "🔊 قراءة النتيجة"
                : isSpeaking
                  ? "⏹️ Stop Reading"
                  : "🔊 Read Result"}
            </button>
          </div>

          {!result.url_safety && (
            <>
          {/* الحالة */}

          {/* AI verdict banner: its background and text colors come from the verdict color tokens above. */}
          <div
            style={{
              padding: 20,
              borderRadius: 14,
              background: aiStatusBackground,
              color: aiStatusColor,
              fontWeight: "bold",
              fontSize: 19,
              marginBottom: 25,
              textAlign: "center",
            }}
          >
            {aiStatusText}
          </div>
          {aiExplanation && (
  <div
    style={{
      padding: 18,
      marginBottom: 25,
      borderRadius: 12,
      background: "#EFF6FF",
      color: "#1E3A8A",
      lineHeight: 1.9,
    }}
  >
    {/* AI explanation card: edit its pale-blue surface, text color, and line spacing here. */}
    <strong>
      {language === "ar" ? "تحليل الذكاء الاصطناعي:" : "AI analysis:"}
    </strong>{" "}
    {aiExplanation}

    {result.ai_analysis?.model && (
      <div style={{ marginTop: 8, fontSize: 12, color: "#64748B" }}>
        {language === "ar" ? "المودل المستخدم: " : "Model: "}
        {result.ai_analysis?.model}
      </div>
    )}
  </div>
)}

          {/* أفضل مصدر */}

          {result.best_match ? (
            <div
              style={{
                background: "#F8FAFC",
                border: "1px solid #E2E8F0",
                borderRadius: 15,
                padding: 25,
              }}
            >
              {/* Official evidence card: this container groups the trusted account and matching post. */}
              <h3
                style={{
                  color: "#1E3A8A",
                  marginTop: 0,
                }}
              >
               {language === "ar"
                 ? "🏛️ الدليل الرسمي المستخدم"
                 : "🏛️ Official Evidence"}
              </h3>

              <p>
                <strong>الحساب الرسمي:</strong>{" "}
                <span dir="ltr" style={{ display: "inline-block" }}>
                  {result.best_match.account}
                </span>
              </p>

              <p>
                <strong>
                  {language === "ar"
                     ? "درجة ثقة الذكاء الاصطناعي:"
                     : "AI confidence:"}
                </strong>{" "}
                <span
                  style={{
                    color: "#2563EB",
                    fontWeight: "bold",
                    fontSize: 20,
                  }}
                >
                  {result.best_match.ai_confidence ??
                    result.ai_analysis?.confidence ??
                    0}%
                </span>
              </p>

              {result.best_match.created_at && (
                <p>
                  <strong>تاريخ المنشور:</strong>{" "}
                  {new Date(
                    result.best_match.created_at
                  ).toLocaleString("ar-SA")}
                </p>
              )}

              {/* Evidence text box: change the white surface, border, and padding to improve readability. */}
              <div
                style={{
                  marginTop: 20,
                  padding: 20,
                  background: "#fff",
                  borderRadius: 12,
                  lineHeight: 1.9,
                  color: "#374151",
                  border:
                    "1px solid #E5E7EB",
                }}
              >
                {result.best_match.text}
              </div>

              {/* Source link: update its blue color and spacing to change the external-link appearance. */}
              <a
                href={`https://x.com/i/status/${result.best_match.id}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: "inline-block",
                  marginTop: 18,
                  color: "#2563EB",
                  fontWeight: "bold",
                  textDecoration: "none",
                }}
              >
                🔗 عرض المنشور الرسمي في X
              </a>
            </div>
          ) : (
            <div
              style={{
                padding: 25,
                borderRadius: 14,
                background: "#F8FAFC",
                color: "#6B7280",
                textAlign: "center",
              }}
            >
             {language === "ar"
               ? "لا يوجد مصدر رسمي يمكن عرضه لهذه النتيجة."
               : "No official source can be displayed for this result."}
            </div>
          )}

          {/* المنشورات المرتبطة */}

          {result.results.some(
            (item) => item.posts.length > 0
          ) && (
            <div style={{ display: "none", marginTop: 35 }}>
              <h3
                style={{
                  color: "#1E3A8A",
                }}
              >
                المنشورات الحكومية المرتبطة
              </h3>

              {result.results.map(
                (accountResult) =>
                  accountResult.posts.length > 0 && (
                    <div
                      key={accountResult.account}
                      style={{
                        marginTop: 20,
                      }}
                    >
                      <h4
                        style={{
                          color: "#14213D",
                          fontSize: 17,
                        }}
                      >
                        {accountResult.account}
                      </h4>

                      {accountResult.posts.map(
                        (post) => (
                          <div
                            key={post.id}
                            style={{
                              background: "#F8FAFC",
                              borderRadius: 12,
                              padding: 18,
                              marginBottom: 12,
                              border:
                                "1px solid #E2E8F0",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                justifyContent:
                                  "space-between",
                                gap: 15,
                                flexWrap: "wrap",
                                marginBottom: 10,
                              }}
                            >
                              <strong>
                                درجة التطابق:{" "}
                                {post.match_score}%
                              </strong>

                              {post.created_at && (
                                <span
                                  style={{
                                    color:
                                      "#6B7280",
                                    fontSize: 13,
                                  }}
                                >
                                  {new Date(
                                    post.created_at
                                  ).toLocaleString(
                                    "ar-SA"
                                  )}
                                </span>
                              )}
                            </div>

                            <p
                              style={{
                                color: "#374151",
                                lineHeight: 1.8,
                              }}
                            >
                              {post.text}
                            </p>

                            <a
                              href={`https://x.com/i/status/${post.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                color: "#2563EB",
                                textDecoration:
                                  "none",
                                fontWeight: "bold",
                              }}
                            >
                              عرض المنشور ↗
                            </a>
                          </div>
                        )
                      )}
                    </div>
                  )
              )}
            </div>
          )}
            </>
          )}
        </section>
      )}

      </section>
    <div
  style={{
    maxWidth: 1100,
    margin: "60px auto 0",
  }}
>
  <div
  style={{
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    gap: 15,
    marginBottom: 35,
  }}
>
  <div
    style={{
      width: 80,
      height: 2,
      background: "#1E3A8A",
      position: "relative",
    }}
  >
    <div
      style={{
        width: 7,
        height: 7,
        borderRadius: "50%",
        background: "#1E3A8A",
        position: "absolute",
        right: -3,
        top: -2.5,
      }}
    />
  </div>

  <h2
  aria-label={language === "ar" ? "لماذا فاكت روت؟" : "Why FactRoot?"}
    style={{
       color: "#1E3A8A",

      fontSize: 30,
      margin: 0,
    }}
  >
   {language === "ar" ? (
  <>
    <span className="factroot-visually-hidden">
  لماذا منصة جذر الحقيقة؟
</span>
    <span aria-hidden="true">
      لماذا FactRoot؟
    </span>
  </>
) : (
  "Why FactRoot?"
)}
  </h2>

  <div
    style={{
      width: 80,
      height: 2,
      background: "#1E3A8A",
      position: "relative",
    }}
  >
    <div
      style={{
        width: 7,
        height: 7,
        borderRadius: "50%",
        background: "#1E3A8A",
        position: "absolute",
        left: -3,
        top: -2.5,
      }}
    />
  </div>
</div>

  <div
    style={{
      display: "flex",
      justifyContent: "space-between",
      gap: 20,
      flexWrap: "wrap",
    }}
  >
    {/* Benefit card: edit the card surface, shadow, radius, and hover movement as one design unit. */}
    <div
  onMouseEnter={(e) => {
    e.currentTarget.style.transform = "translateY(-8px)";
    e.currentTarget.style.boxShadow = "0 15px 35px rgba(0,0,0,0.12)";
  }}
  onMouseLeave={(e) => {
    e.currentTarget.style.transform = "translateY(0)";
    e.currentTarget.style.boxShadow = "0 6px 20px rgba(0,0,0,0.08)";
  }}
  style={{
    flex: 1,
    minWidth: 250,
    background: "#fff",
    padding: 20,
    borderRadius: 16,
    boxShadow: "0 6px 20px rgba(0,0,0,0.08)",
    textAlign: "center",
    transition: "0.3s",
    cursor: "pointer",
  }}
>
      <div style={{ fontSize: 52 }}>🛡️</div>

      <h3 style={{ color: "#1E3A8A" }}>
       {language === "ar" ? "مصادر رسمية" : "Official Sources"}
      </h3>

      <p style={{ color: "#6B7280", lineHeight: 1.8 }}>
       {language === "ar"
  ? "يعتمد FactRoot على مصادر موثوقة للتحقق من صحة الأخبار."
  : "FactRoot relies on trusted official sources to verify news."}
      </p>
    </div>

    {/* Second benefit card: keep its spacing and hover effects consistent with the first card. */}
    <div
  onMouseEnter={(e) => {
    e.currentTarget.style.transform = "translateY(-8px)";
    e.currentTarget.style.boxShadow = "0 15px 35px rgba(0,0,0,0.12)";
  }}
  onMouseLeave={(e) => {
    e.currentTarget.style.transform = "translateY(0)";
    e.currentTarget.style.boxShadow = "0 6px 20px rgba(0,0,0,0.08)";
  }}
  style={{
    flex: 1,
    minWidth: 250,
    background: "#fff",
    padding: 20,
    borderRadius: 16,
    boxShadow: "0 6px 20px rgba(0,0,0,0.08)",
    textAlign: "center",
    transition: "0.3s",
    cursor: "pointer",
  }}
>
      <div style={{ fontSize: 52 }}>🤖</div>

      <h3 style={{ color: "#1E3A8A" }}>
       {language === "ar" ? "ذكاء اصطناعي" : "Artificial Intelligence"}
      </h3>

      <p style={{ color: "#6B7280", lineHeight: 1.8 }}>
       {language === "ar"
  ? "يحلل الخبر ويقارنه بالمصادر الرسمية لإعطاء نتيجة دقيقة."
  : "It analyzes the news and compares it with official sources to provide an accurate result."}
      </p>
    </div>

    {/* Third benefit card: adjust the same card styles to keep the row visually balanced. */}
    <div
  onMouseEnter={(e) => {
    e.currentTarget.style.transform = "translateY(-8px)";
    e.currentTarget.style.boxShadow = "0 15px 35px rgba(0,0,0,0.12)";
  }}
  onMouseLeave={(e) => {
    e.currentTarget.style.transform = "translateY(0)";
    e.currentTarget.style.boxShadow = "0 6px 20px rgba(0,0,0,0.08)";
  }}
  style={{
    flex: 1,
    minWidth: 250,
    background: "#fff",
    padding: 20,
    borderRadius: 16,
    boxShadow: "0 6px 20px rgba(0,0,0,0.08)",
    textAlign: "center",
    transition: "0.3s",
    cursor: "pointer",
  }}
>
      <div style={{ fontSize: 52 }}>⚡</div>

      <h3 style={{ color: "#1E3A8A" }}>
       {language === "ar" ? "نتائج سريعة" : "Fast Results"}
      </h3>

      <p style={{ color: "#6B7280", lineHeight: 1.8 }}>
       {language === "ar"
  ? "احصل على نتيجة التحقق خلال ثوانٍ مع عرض المصادر المرتبطة."
  : "Get verification results within seconds with related sources displayed."}
      </p>
    </div>
  </div>
</div>
{/* How it works section: edit the heading, subtitle, and three step cards below. */}
{/* كيف يعمل؟ */}

<div
  id="how-it-works"
  style={{
    marginTop: 80,
    textAlign: "center",
  }}
>
  <h2
    style={{
      fontSize: 38,
      color: "#14213D",
      fontWeight: "bold",
      marginBottom: 10,
    }}
  >
   {language === "ar" ? "كيف يعمل؟" : "How It Works?"}
  </h2>

  <p
    style={{
      color: "#6B7280",
      fontSize: 18,
      marginBottom: 45,
    }}
  >
   {language === "ar"
  ? "تحقق من الأخبار في ثلاث خطوات بسيطة"
  : "Verify news in three simple steps"}
  </p>

  <div
    style={{
      display: "flex",
      gap: 25,
      justifyContent: "center",
      flexWrap: "wrap",
    }}
  >

    {/* Step card: change its width, white surface, and hover shadow to restyle each step. */}
    <div
  onMouseEnter={(e) => {
    e.currentTarget.style.transform = "translateY(-8px)";
    e.currentTarget.style.boxShadow = "0 15px 35px rgba(0,0,0,0.12)";
  }}
  onMouseLeave={(e) => {
    e.currentTarget.style.transform = "translateY(0)";
    e.currentTarget.style.boxShadow = "0 8px 20px rgba(0,0,0,0.08)";
  }}
  style={{
    width: 300,
    background: "#fff",
    borderRadius: 18,
    padding: 30,
    boxShadow: "0 8px 20px rgba(0,0,0,0.08)",
    transition: "0.3s",
    cursor: "pointer",
  }}
>
      <div style={{ fontSize: 45 }}>📰</div>

      <h3 style={{ color: "#14213D" }}>
       {language === "ar" ? "أدخل الخبر" : "Enter the News"}
      </h3>

      <p style={{ color: "#6B7280" }}>
      {language === "ar"
  ? "الصق الخبر الذي تريد التحقق منه داخل مربع البحث."
  : "Paste the news you want to verify into the search box."}
      </p>
    </div>

    {/* Second step card: use the same visual settings as the other step cards. */}
    <div
  onMouseEnter={(e) => {
    e.currentTarget.style.transform = "translateY(-8px)";
    e.currentTarget.style.boxShadow = "0 15px 35px rgba(0,0,0,0.12)";
  }}
  onMouseLeave={(e) => {
    e.currentTarget.style.transform = "translateY(0)";
    e.currentTarget.style.boxShadow = "0 8px 20px rgba(0,0,0,0.08)";
  }}
  style={{
    width: 300,
    background: "#fff",
    borderRadius: 18,
    padding: 30,
    boxShadow: "0 8px 20px rgba(0,0,0,0.08)",
    transition: "0.3s",
    cursor: "pointer",
  }}
>
      <div style={{ fontSize: 45 }}>🤖</div>

      <h3 style={{ color: "#14213D" }}>
       {language === "ar" ? "تحليل ذكي" : "Smart Analysis"}
      </h3>

      <p style={{ color: "#6B7280" }}>
       {language === "ar"
  ? "يقوم FactRoot بمقارنة الخبر مع المصادر الرسمية باستخدام الذكاء الاصطناعي."
  : "FactRoot compares the news with official sources using artificial intelligence."}
      </p>
    </div>

    {/* Third step card: keep the card dimensions and hover motion consistent. */}
    <div
  onMouseEnter={(e) => {
    e.currentTarget.style.transform = "translateY(-8px)";
    e.currentTarget.style.boxShadow = "0 15px 35px rgba(0,0,0,0.12)";
  }}
  onMouseLeave={(e) => {
    e.currentTarget.style.transform = "translateY(0)";
    e.currentTarget.style.boxShadow = "0 8px 20px rgba(0,0,0,0.08)";
  }}
  style={{
    width: 300,
    background: "#fff",
    borderRadius: 18,
    padding: 30,
    boxShadow: "0 8px 20px rgba(0,0,0,0.08)",
    transition: "0.3s",
    cursor: "pointer",
  }}
>
      <div style={{ fontSize: 45 }}>✅</div>

      <h3 style={{ color: "#14213D" }}>
       {language === "ar" ? "اعرض النتيجة" : "View the Result"}
      </h3>

      <p style={{ color: "#6B7280" }}>
      {language === "ar"
  ? "تحصل على نتيجة التحقق مع المصدر الرسمي إذا كان الخبر موثقًا."
  : "View the verification result along with the official source when a match is found."}
      </p>
    </div>

  </div>
</div>



{/* About section: change the white card background, padding, and typography in this block. */}
{/* ================= من نحن ================= */}
<div

  id="about"

  style={{

    maxWidth: 1100,

    margin: "90px auto",

    background: "#fff",

    borderRadius: 20,

    padding: "50px",

    boxShadow: "0 8px 25px rgba(0,0,0,0.08)",

    textAlign: "center",

  }}

>

  <div style={{ fontSize: 55, marginBottom: 15 }}>

    🛡️

  </div>



  <h2

    style={{

      color: "#14213D",
      fontSize: 32,

      marginBottom: 20,

    }}

  >

    {language === "ar" ? "من نحن؟" : "About Us"}

  </h2>



  <p

    style={{

      color: "#6B7280",

      fontSize: 18,

      lineHeight: 2,

      maxWidth: 850,

      margin: "0 auto",

    }}

  >

    {language === "ar" ? (
  <>
    <strong>FactRoot</strong> هي منصة ذكية للتحقق من صحة الأخبار باستخدام
    تقنيات الذكاء الاصطناعي ومقارنة الأخبار بالمصادر الرسمية الموثوقة.
    نهدف إلى الحد من انتشار الأخبار المضللة ومساعدة المستخدمين على الوصول
    إلى المعلومات الصحيحة بسرعة وموثوقية.
  </>
) : (
  <>
    <strong>FactRoot</strong> is an intelligent platform for verifying news
    using artificial intelligence and comparing information with trusted
    official sources. Our goal is to reduce the spread of misinformation and
    help users access accurate information quickly and reliably.
  </>
)}
  </p>

</div>
{/* Footer: edit the navy background, white text, and spacing to restyle the bottom area. */}
{/* ================= Footer ================= */}

<footer

  style={{

    marginTop: 100,

    background: "#14213D",

    color: "#fff",

    borderRadius: 0,

    padding: "10px 30px",

  }}

>

  <div

    style={{

      maxWidth: 1100,

      margin: "0 auto",

      display: "flex",

      justifyContent: "space-between",

      alignItems: "center",

      flexWrap: "wrap",

      gap: 10,

    }}

  >

    {/* Footer brand mark: change the icon, title size, and text color here. */}
    {/* اللوقو */}

    <div>

      <h2

        style={{

          margin: 0,

          fontSize: 26,

        }}

      >

        🛡 FactRoot

      </h2>



      <p

        style={{

          marginTop: 6,

          color: "#D1D5DB",

          lineHeight: 1.8,

          maxWidth: 280,

        }}

      >
{language === "ar"
  ? "منصة ذكية للتحقق من الأخبار باستخدام الذكاء الاصطناعي والمصادر الرسمية الموثوقة."
  : "An intelligent platform for verifying news using artificial intelligence and trusted official sources."}

      </p>

    </div>


  </div>



  <hr

    style={{

      margin: "15px 0 10px",

      border: "none",

      borderTop: "1px solid rgba(255,255,255,.2)",

    }}

  />



  <p

    style={{

      textAlign: "center",

      color: "#CBD5E1",

      margin: 0,

    }}

  >

    © 2026 FactRoot. All Rights Reserved.

  </p>

</footer>
      {/* =========================
          زر الرجوع للأعلى
      ========================= */}

      {/* Back-to-top button: change its fixed position, circular size, and blue background here. */}
      {showTopButton && (
        <button
          aria-label="العودة إلى أعلى الصفحة"
          onClick={() =>
            window.scrollTo({
              top: 0,
              behavior: "smooth",
            })
          }
          style={{
            position: "fixed",
            bottom: 30,
            right: 30,
            width: 55,
            height: 55,
            borderRadius: "50%",
            border: "none",
            background: "#2563EB",
            color: "#fff",
            fontSize: 20,
            cursor: "pointer",
            boxShadow:
              "0 6px 15px rgba(0,0,0,0.2)",
            zIndex: 20,
          }}
        >
          ↑
        </button>
      )}
    </main>
  );
}
