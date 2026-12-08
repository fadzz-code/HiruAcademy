import { Noto_Sans_JP } from "next/font/google";
import type { ReactNode, Ref } from "react";
import { FiBookOpen } from "react-icons/fi";
import "./assessment-layout.css";
import "./tryout-timing.css";

export const tryOutJapaneseFont = Noto_Sans_JP({
  variable: "--font-tryout-japanese",
  weight: ["400", "700"],
  display: "swap",
  preload: false,
  fallback: ["Hiragino Kaku Gothic ProN", "Yu Gothic", "Meiryo", "sans-serif"],
});

export function ExamReadingPassage({ children, focusRef }: { children: ReactNode; focusRef?: Ref<HTMLDivElement> }) {
  return <section className={`exam-reading-passage ${tryOutJapaneseFont.variable}`} aria-label="Teks bacaan">
    <h2><FiBookOpen aria-hidden="true" /> Teks Bacaan</h2>
    <div ref={focusRef} className="exam-reading-scroll" role="region" aria-label="Isi teks bacaan" tabIndex={0} lang="ja">{children}</div>
  </section>;
}
