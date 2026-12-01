"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { AuthUser } from "../components/AuthModal";

type HistoryItem = {
  id: number;
  news: string;
  status: string;
  best_match: { account?: string; match_score?: number } | null;
  created_at: number;
};

export default function AccountPage() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // ACCOUNT THEME CONTROL: Selects the light or dark color palette used on the history page.
  const [darkMode, setDarkMode] = useState(false);
  // ACCOUNT LANGUAGE CONTROL: To add or remove a language, update this type, the saved-language check, changeLanguage(), both copy dictionaries, and the language buttons below.
  const [language, setLanguage] = useState<"ar" | "en">("ar");

  // Restore the user's saved theme and language preferences before showing the history page.
  useEffect(() => {
    let savedDarkMode = false;
    let savedLanguage: "ar" | "en" = "ar";

    try {
      savedDarkMode = localStorage.getItem("factroot-dark-mode") === "true";
      const storedLanguage = localStorage.getItem("factroot-language");

      if (storedLanguage === "ar" || storedLanguage === "en") {
        savedLanguage = storedLanguage;
      }
    } catch {}

    setDarkMode(savedDarkMode);
    setLanguage(savedLanguage);

    document.documentElement.classList.toggle("factroot-dark", savedDarkMode);
    document.documentElement.lang = savedLanguage;
    document.documentElement.dir = savedLanguage === "ar" ? "rtl" : "ltr";
  }, []);

  useEffect(() => {
    Promise.all([
      fetch("http://localhost:8000/auth/me", { credentials: "include" }),
      fetch("http://localhost:8000/auth/history", { credentials: "include" }),
    ])
      .then(async ([userResponse, historyResponse]) => {
        if (userResponse.status === 401 || historyResponse.status === 401) {
          window.location.href = "/";
          return;
        }
        if (!userResponse.ok || !historyResponse.ok) {
          throw new Error("request failed");
        }
        const userData = await userResponse.json();
        const historyData = await historyResponse.json();
        setUser(userData.user);
        setHistory(historyData.history);
      })
      .catch(() => {
        setError("تعذر تحميل سجل التحققات.");
      })
      .finally(() => setLoading(false));
  }, []);

  // THEME BEHAVIOR: Updates the page theme class and stores the user's light/dark selection.
  function setTheme(mode: "dark" | "light") {
    const isDark = mode === "dark";
    setDarkMode(isDark);
    document.documentElement.classList.toggle("factroot-dark", isDark);

    try {
      localStorage.setItem("factroot-dark-mode", String(isDark));
    } catch {}
  }

  // LANGUAGE BEHAVIOR: Updates translated labels, RTL/LTR direction, and the saved language preference.
  function changeLanguage(newLanguage: "ar" | "en") {
    setLanguage(newLanguage);
    document.documentElement.lang = newLanguage;
    document.documentElement.dir = newLanguage === "ar" ? "rtl" : "ltr";

    try {
      localStorage.setItem("factroot-language", newLanguage);
    } catch {}
  }

  // ACCOUNT TRANSLATIONS: Keep the keys in the Arabic and English objects aligned. Add or remove matching labels here when changing supported languages.
  const copy =
    language === "ar"
      ? {
          back: "العودة للرئيسية ←",
          history: "السجل",
          greeting: "مرحبًا",
          intro: "هنا آخر الأخبار التي تحققتِ منها.",
          loading: "جاري تحميل السجل...",
          error: "تعذر تحميل سجل التحققات.",
          empty: "لا توجد عمليات تحقق محفوظة حتى الآن.",
          bestMatch: "أفضل تطابق:",
          darkMode: "الوضع الداكن",
          lightMode: "الوضع الفاتح",
          arabic: "العربية",
          english: "الإنجليزية",
        }
      : {
          back: "← Back to home",
          history: "Verification History",
          greeting: "Welcome",
          intro: "Here are your recent news verification checks.",
          loading: "Loading your history...",
          error: "Unable to load verification history.",
          empty: "You do not have any saved verification checks yet.",
          bestMatch: "Best match:",
          darkMode: "Dark mode",
          lightMode: "Light mode",
          arabic: "Arabic",
          english: "English",
        };

  function localizeStatus(status: string) {
    if (language === "ar") return status;

    const translations: Record<string, string> = {
      "الخبر مدعوم من مصدر رسمي": "Claim supported by an official source",
      "الخبر متعارض مع مصدر رسمي": "Claim conflicts with an official source",
      "لم نجد دليلًا رسميًا كافيًا": "Insufficient official evidence found",
      "تعذر تشغيل تحليل الذكاء الاصطناعي مؤقتًا. حاول مرة أخرى.":
        "AI analysis is temporarily unavailable. Please try again.",
      "تم اكتشاف تهديد محتمل في الرابط": "A potential threat was detected in this link",
      "لم يتم العثور على تهديد معروف للرابط": "No known threat was found for this link",
    };

    return translations[status] || status;
  }

  // ACCOUNT COLOR PALETTE: Edit these light/dark values to change the page background, cards, borders, headings, body text, links, and shadows.
  const colors = darkMode
    ? {
        page: "radial-gradient(circle at 15% 20%, rgba(37,99,235,.12), transparent 350px), linear-gradient(180deg,#0F172A 0%,#132039 100%)",
        card: "#1C2A40",
        cardBorder: "#2D405C",
        heading: "#BFDBFE",
        text: "#CBD5E1",
        muted: "#94A3B8",
        status: "#93C5FD",
        divider: "#334760",
        brand: "#E2E8F0",
        blue: "#60A5FA",
        shadow: "0 8px 24px rgba(0,0,0,.18)",
      }
    : {
        page: "linear-gradient(180deg,#F8FBFF 0%,#EEF4FB 100%)",
        card: "#FFFFFF",
        cardBorder: "#E2E8F0",
        heading: "#14213D",
        text: "#334155",
        muted: "#64748B",
        status: "#1E3A8A",
        divider: "#EEF2F7",
        brand: "#111827",
        blue: "#2563EB",
        shadow: "0 8px 24px rgba(15,23,42,.08)",
      };

  // The layout below controls the history page background, text color, and outer spacing.
  return (
    <main
      lang={language}
      dir={language === "ar" ? "rtl" : "ltr"}
      style={{
        minHeight: "100vh",
        padding: "32px 20px 70px",
        background: colors.page,
        color: colors.text,
        // ACCOUNT FONT: Change this value to update the history page typography.
        fontFamily: "Arial, sans-serif",
        transition: "background .25s ease, color .25s ease",
      }}
    >
      {/* History page canvas: adjust the page background, padding, and base text style here. */}
      {/* Page header: contains the brand logo, display settings, and the link back to the home page. */}
      <header
        style={{
          maxWidth: 1000,
          margin: "0 auto 32px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 20,
          flexWrap: "wrap",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {/* Brand logo: update its width and height to change the logo size in the header. */}
          <img src="/logo.png" width={58} height={58} alt="FactRoot logo" />
          <strong style={{ fontSize: 27, color: colors.brand }}>
            Fact<span style={{ color: colors.blue }}>Root</span>
          </strong>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            flexWrap: "wrap",
            gap: 14,
          }}
        >
          {/* Display settings group: the controls below change the page theme and language. */}
          <div
            aria-label="Display and language settings"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              direction: "ltr",
              transform: "scale(.88)",
              transformOrigin: "center",
            }}
          >
            {/* Theme switcher: update the container surface, border, and spacing here. */}
            <div
              style={{
                width: 118,
                height: 50,
                padding: 4,
                display: "flex",
                alignItems: "center",
                borderRadius: 999,
                border: darkMode ? "1px solid #40577B" : "1px solid #CBD5E1",
                background: darkMode ? "#17263D" : "#F1F5F9",
                boxSizing: "border-box",
              }}
            >
              {/* Dark mode button: edit its active background, icon color, and shadow here. */}
              <button
                type="button"
                onClick={() => setTheme("dark")}
                aria-label={copy.darkMode}
                title={copy.darkMode}
                aria-pressed={darkMode}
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
                  color: darkMode ? "#FFFFFF" : "#64748B",
                  boxShadow: darkMode
                    ? "0 4px 14px rgba(37,99,235,.45)"
                    : "none",
                }}
              >
                ☾
              </button>

              {/* Light mode button: edit its active background, icon color, and shadow here. */}
              <button
                type="button"
                onClick={() => setTheme("light")}
                aria-label={copy.lightMode}
                title={copy.lightMode}
                aria-pressed={!darkMode}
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
                  background: !darkMode ? "#FFFFFF" : "transparent",
                  color: !darkMode ? "#2563EB" : "#94A3B8",
                  boxShadow: !darkMode
                    ? "0 3px 10px rgba(15,23,42,.12)"
                    : "none",
                }}
              >
                ☼
              </button>
            </div>

            <div
              style={{
                width: 1,
                height: 40,
                background: darkMode ? "#3B4E6A" : "#CBD5E1",
              }}
            />

            {/* Language switcher: the selected language is highlighted by its border and background. */}
            <div
              style={{
                height: 50,
                padding: 4,
                display: "flex",
                alignItems: "center",
                gap: 2,
                borderRadius: 999,
                border: darkMode ? "1px solid #40577B" : "1px solid #CBD5E1",
                background: darkMode ? "#17263D" : "#F1F5F9",
                boxSizing: "border-box",
              }}
            >
              {/* Arabic language button: change its selected-state colors and circular shape here. */}
              <button
                type="button"
                onClick={() => changeLanguage("ar")}
                aria-label={copy.arabic}
                title={copy.arabic}
                aria-pressed={language === "ar"}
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

              {/* English language button: keep its active style consistent with the Arabic control. */}
              <button
                type="button"
                onClick={() => changeLanguage("en")}
                aria-label={copy.english}
                title={copy.english}
                aria-pressed={language === "en"}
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

          {/* Home link: change its blue text color and weight to restyle this navigation action. */}
          <Link
            href="/"
            style={{
              color: colors.blue,
              fontWeight: 800,
              textDecoration: "none",
              whiteSpace: "nowrap",
            }}
          >
            {copy.back}
          </Link>
        </div>
      </header>

      {/* History content area: this width keeps the cards readable on wide screens. */}
      <section style={{ maxWidth: 1000, margin: "0 auto" }}>
        {/* History heading card: edit the surface, border, radius, and shadow through the color palette. */}
        <div
          style={{
            background: colors.card,
            border: "1px solid " + colors.cardBorder,
            borderRadius: 18,
            padding: "26px 30px",
            boxShadow: colors.shadow,
            marginBottom: 24,
            transition: "background .25s ease, border-color .25s ease",
          }}
        >
          <h1 style={{ margin: "0 0 8px", color: colors.heading, fontSize: 29 }}>
            {copy.history}
          </h1>
          {user && (
            <p style={{ margin: 0, color: colors.muted }}>
              {copy.greeting} {user.name}, {copy.intro}
            </p>
          )}
        </div>

        {/* Loading state: adjust the centered message spacing and muted text color here. */}
        {loading && (
          <div
            role="status"
            aria-live="polite"
            style={{ textAlign: "center", color: colors.muted, padding: 40 }}
          >
            {copy.loading}
          </div>
        )}

        {/* Error state: the red panel makes loading problems easy to notice. */}
        {error && (
          <div
            role="alert"
            style={{
              padding: 18,
              borderRadius: 12,
              background: darkMode ? "#3B1F2A" : "#FEF2F2",
              color: darkMode ? "#FCA5A5" : "#B91C1C",
              textAlign: "center",
            }}
          >
            {language === "ar" ? error : copy.error}
          </div>
        )}

        {/* Empty state: this card appears when the account has no saved verification records. */}
        {!loading && !error && history.length === 0 && (
          <div
            style={{
              padding: 45,
              borderRadius: 18,
              background: colors.card,
              border: "1px solid " + colors.cardBorder,
              color: colors.muted,
              textAlign: "center",
              boxShadow: colors.shadow,
            }}
          >
            {copy.empty}
          </div>
        )}

        {/* Verification history list: edit the grid gap to change the space between records. */}
        <div style={{ display: "grid", gap: 16 }}>
          {history.map((item) => (
            <article
              key={item.id}
              style={{
                padding: 22,
                borderRadius: 16,
                background: colors.card,
                border: "1px solid " + colors.cardBorder,
                boxShadow: darkMode
                  ? "0 5px 16px rgba(0,0,0,.14)"
                  : "0 5px 16px rgba(15,23,42,.05)",
                transition: "background .25s ease, border-color .25s ease",
              }}
            >
              {/* History item card: update its background, border, radius, and shadow for each record. */}
              {/* Record metadata row: status and date stay on opposite sides when space allows. */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 15,
                  flexWrap: "wrap",
                  marginBottom: 12,
                }}
              >
                <strong style={{ color: colors.status }}>
                  {localizeStatus(item.status)}
                </strong>
                <time style={{ color: colors.muted, fontSize: 13 }}>
                  {new Date(item.created_at * 1000).toLocaleString(
                    language === "ar" ? "ar-SA" : "en-US"
                  )}
                </time>
              </div>

              {/* Submitted news text: adjust line height and wrapping for long news or URLs. */}
              <p
                style={{
                  margin: "0 0 12px",
                  color: colors.text,
                  lineHeight: 1.9,
                  overflowWrap: "anywhere",
                }}
              >
                {item.news}
              </p>

              {item.best_match && (
                <div
                  style={{
                    paddingTop: 12,
                    borderTop: "1px solid " + colors.divider,
                    color: colors.blue,
                    fontWeight: 700,
                  }}
                >
                  {/* Best-match row: the top border separates the source details from the news text. */}
                  {copy.bestMatch} {item.best_match.account}
                  {typeof item.best_match.match_score === "number"
                    ? " — " + item.best_match.match_score + "%"
                    : ""}
                </div>
              )}
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
