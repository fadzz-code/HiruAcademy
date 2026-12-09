"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { StudentNavigation } from "@/components/student-navigation";
import { StudentTopbar } from "@/components/student-topbar";
import { LuArrowRight, LuCalendarDays, LuClock, LuFileText, LuLayers3, LuLockKeyhole } from "react-icons/lu";
import { useRouter, useSearchParams } from "next/navigation";
import { findTryOutCatalogProgram, isSswTryOutProgram, jlptTryOutCatalog, tryOutCatalogPath, type TryOutProgram } from "@/lib/tryout-programs";
import type { StudentBreadcrumbItem } from "@/components/student-breadcrumb";
import styles from "./assessment-access.module.css";
import { useCallback, useEffect, useState } from "react";
import { LoadingSkeleton } from "@/components/loading-skeleton";
import { apiRequest } from "@/lib/api";
import { useLearningRequest } from "@/components/learning-hooks";
import { BackendAssessmentRunner } from "@/components/backend-assessment-runner";
import { normalizeTryOutDurations, tryOutTimingSessions, type AttemptResult } from "@/lib/assessment-attempt";

const collectionKey = (item: TryOut) => item.collection ? String(item.collection.id) : "other";
const historyDate = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });
const collectionTitle = (collection: TryOut["collection"]) => collection ? `Try Out ${collection.year}` : "Try Out Lainnya";
const jlptLevels = ["N5", "N4", "N3", "N2", "N1"];

function estimatedMinutes(item: TryOut, sessions: number) {
  if (!item.session_duration_minutes || item.break_duration_minutes == null) return item.duration_minutes;
  return Object.values(normalizeTryOutDurations(item.session_duration_minutes)).reduce((total, minutes) => total + minutes, 0)
    + item.break_duration_minutes * Math.max(0, sessions - 1);
}

type TryOut = { program_name?: string; session_count?: number; collection?: { id: number; year: number; sort_order: number } | null; session_duration_minutes?: Record<string, number> | null; break_duration_minutes?: number | null; duration_minutes?: number | null; question_count?: number; published_question_count?: number; access_type?: "free" | "membership"; can_access?: boolean; id: number; program_id: number; level: string; title: string; max_score: number; section_passing_score: number; total_passing_score: number | null; sessions: Record<string, string> };
export function SenseiTryoutScreen({ membership = "sensei", kind = "tryout", programSegment = "", programs = [] }: { membership?: "free" | "lms" | "sensei"; kind?: "tryout" | "checkpoint"; programSegment?: string; programs?: TryOutProgram[] }) {
  const checkpoint = kind === "checkpoint";
  const scope = checkpoint ? undefined : findTryOutCatalogProgram(programs, programSegment);
  const title = checkpoint ? "Checkpoint" : scope?.label ?? "Try Out";
  const programScope = scope?.scope;
  const jlpt = programScope === "jlpt";
  const endpoint = checkpoint ? "/api/student/checkpoint-packages" : "/api/student/try-outs";
  const catalogUrl = checkpoint ? endpoint : programScope ? `${endpoint}?program=${encodeURIComponent(programScope)}` : "";
  const loadCatalog = useCallback((signal: AbortSignal) => catalogUrl ? apiRequest<{ data: TryOut[] }>(catalogUrl, { signal }).then(response => response.data) : Promise.resolve([]), [catalogUrl]);
  const catalog = useLearningRequest(loadCatalog, `${endpoint}:${programScope ?? ""}`);
  const router = useRouter();
  const params = useSearchParams();
  const packageId = params.get("tryout");
  const [showResult, setShowResult] = useState(false);
  const [selected, setSelected] = useState<TryOut>();
  const [resumeId, setResumeId] = useState<number>();
  const [resumeRevision, setResumeRevision] = useState(0);
  const [historyRevision, setHistoryRevision] = useState(0);
  const refreshHistory = useCallback(() => setHistoryRevision(value => value + 1), []);
  useEffect(() => {
    if (!checkpoint) return;
    const timer = window.setTimeout(() => {
      const match = new URLSearchParams(window.location.search).get(kind);
      if (match && /^[1-9]\d*$/.test(match)) setResumeId(Number(match));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [checkpoint, kind]);
  const active = checkpoint ? selected ?? catalog.data?.find(item => item.id === resumeId) : catalog.data?.find(item => String(item.id) === packageId);
  const legacyLink = !checkpoint && !programSegment && Boolean(packageId && /^[1-9]\d{0,17}$/.test(packageId) && catalog.data && !active);
  const resolveLegacy = useCallback(async (signal: AbortSignal) => {
    if (!legacyLink || !packageId) return null;
    const { data } = await apiRequest<{ data: TryOut[] }>(`${endpoint}?${new URLSearchParams({ package: packageId })}`, { signal });
    return data[0]?.program_id ?? null;
  }, [endpoint, legacyLink, packageId]);
  const legacy = useLearningRequest(resolveLegacy, `tryout-legacy-${legacyLink}-${packageId}`);
  const legacyProgram = legacy.data ? programs.find(program => program.id === legacy.data && isSswTryOutProgram(program)) : undefined;
  const legacySegment = legacyProgram?.slug || legacyProgram?.code;
  useEffect(() => {
    if (legacySegment) router.replace(`${tryOutCatalogPath("/tryout", legacySegment)}?${params}`);
  }, [legacySegment, params, router]);
  const groups = new Map<string, TryOut[]>();
  if (!checkpoint && !jlpt) for (const item of catalog.data ?? []) {
    const key = collectionKey(item);
    const items = groups.get(key);
    if (items) items.push(item);
    else groups.set(key, [item]);
  }
  const groupKey = jlpt ? null : active && !checkpoint ? collectionKey(active) : params.get("collection");
  const group = !checkpoint && groupKey ? groups.get(groupKey) : undefined;
  const groupCollection = group?.[0].collection;
  const selectedLevel = params.get("level") ?? "";
  const level = jlpt && jlptLevels.includes(selectedLevel) ? selectedLevel : "";
  const loadHistory = useCallback((signal: AbortSignal) => active && active.can_access !== false ? apiRequest<{ data: { best_score: number | null; attempts: { id: number; status: string; completed_at?: string | null; result?: AttemptResult | null; timing_mode?: string; expires_at?: string | null; server_now?: string }[] } }>(`${endpoint}/${active.id}/history`, { signal }).then(response => response.data) : Promise.resolve({ best_score: null, attempts: [] }), [active, endpoint]);
  const history = useLearningRequest(loadHistory, `tryout-history-${active?.id ?? ""}-${historyRevision}`);
  const resumable = history.data?.attempts.find(item => item.status === "in_progress" && ((!checkpoint && item.timing_mode === "per_session") || item.expires_at === null || (item.expires_at && item.server_now && Date.parse(item.expires_at) > Date.parse(item.server_now))));
  const completed = checkpoint ? [] : history.data?.attempts.filter(item => item.status === "completed" && item.result) ?? [];
  const openAttempt = (id: number) => {
    const url = new URL(window.location.href);
    url.searchParams.set("attempt", String(id));
    url.searchParams.delete(`${kind}_stage`);
    url.searchParams.delete(`${kind}_question`);
    window.history.replaceState(null, "", url);
    setResumeRevision(value => value + 1);
  };
  function navigate(collection: string | null, item?: TryOut) {
    const url = new URL(window.location.href);
    for (const key of [kind, "attempt", `${kind}_stage`, `${kind}_question`]) url.searchParams.delete(key);
    if (!checkpoint) {
      if (collection) url.searchParams.set("collection", collection);
      else url.searchParams.delete("collection");
      setShowResult(false);
      if (item && item.id === active?.id) setResumeRevision(value => value + 1);
    } else { setSelected(item); setResumeId(undefined); }
    if (item) url.searchParams.set(kind, String(item.id));
    window.history.replaceState(null, "", url);
  }
  const backToList = () => navigate(checkpoint ? null : groupKey);
  const breadcrumbs: StudentBreadcrumbItem[] | undefined = checkpoint ? active ? [{ label: title, onSelect: backToList }, { label: active.title }] : undefined : [
    { label: title, onSelect: () => navigate(null) },
    ...(group ? [{ label: groupCollection ? String(groupCollection.year) : "Lainnya", onSelect: backToList }] : []),
    ...(active ? [{ label: active.title, onSelect: () => navigate(groupKey, active) }] : []),
    ...(active && showResult ? [{ label: "Hasil" }] : []),
  ];
  const frame = (content: ReactNode) => <div className="supporting-shell student-shell"><StudentNavigation membership={membership} /><div className="supporting-body"><StudentTopbar membership={membership} backToDashboard breadcrumbs={breadcrumbs} /><main className="supporting-main">{content}</main></div></div>;
  const content = () => {
  if (!checkpoint && !scope) return <div className="sensei-tryout"><h1>Program Try Out tidak ditemukan</h1><Link href={`/tryout?membership=${membership}`}>Lihat {jlptTryOutCatalog.label}</Link></div>;
  if (active?.can_access === false) return <div className={styles.page}><header><p className="dash-kicker">{title.toUpperCase()}</p><h1>{active.title}</h1></header><section className={styles.locked} aria-labelledby="assessment-access-title"><span className={styles.icon} aria-hidden="true"><LuLockKeyhole /></span><div><h2 id="assessment-access-title">Buka akses {scope?.program ? title : `${title} ${active.level.toUpperCase()}`}</h2><p>{checkpoint ? `Checkpoint ini tersedia untuk siswa JLPT ${active.level.toUpperCase()} dengan paket Belajar dengan Sensei.` : `Try Out ini memerlukan membership program ${active.program_name ?? scope?.program?.name ?? active.level.toUpperCase()}.`}</p><p className={styles.hint}>Program dan paket yang sesuai akan langsung dipilihkan di halaman membership.</p><div className={styles.actions}><Link className="button button-primary" href={`/renewal?target=${encodeURIComponent(active.level)}&plan=${checkpoint ? "sensei" : "lms"}`}>Lihat Paket {checkpoint ? "Belajar dengan Sensei" : "Belajar Mandiri"}</Link><button type="button" className="button button-secondary" onClick={backToList}>Kembali ke Daftar</button></div></div></section></div>;
  if (active) return <div className="sensei-tryout" data-membership={membership}>{history.error && <p role="alert">{history.error}</p>}<BackendAssessmentRunner key={`${active.id}-${resumeRevision}`} startActions={resumable || completed.length ? busy => <>
    {resumable && <div className="tryout-resume-notice"><p>Ada {title} yang masih aktif. Lanjutkan untuk memakai jawaban dan waktu yang tersimpan, atau mulai attempt baru.</p><button className="button button-secondary" type="button" disabled={busy} onClick={() => openAttempt(resumable.id)}>Lanjutkan {title}</button></div>}
    {completed.length > 0 && <details><summary>Riwayat Try Out</summary><ul>{completed.map(item => <li key={item.id}><button className="button button-secondary" type="button" disabled={busy} onClick={() => openAttempt(item.id)}>{item.completed_at ? historyDate.format(new Date(item.completed_at)) : `Pengerjaan ${item.id}`} · {item.result?.earned} / {item.result?.max} poin{item.result?.sessions?.length ? ` · ${item.result.sessions.length} ${item.result.sessions.some(session => session.code === "session_1") ? "sesi" : "bagian penilaian"}` : ""}</button></li>)}</ul></details>}
  </> : undefined} path={`${endpoint}/${active.id}/attempts`} domain={kind} title={active.title} resultContext={{ level: active.level, bestScore: history.data?.best_score ?? null }} className="tryout-runner tryout-clean-focus" onComplete={refreshHistory} onResultViewChange={checkpoint ? undefined : setShowResult} onBack={backToList} /></div>;
  if (jlpt) {
    const packages = catalog.data?.filter(item => !level || item.level.toUpperCase() === level);
    const resolvingLegacy = legacyLink && (legacy.loading || Boolean(legacySegment));
    const loading = catalog.loading || resolvingLegacy;
    return <div className="sensei-tryout">
      <header className="tryout-page-header"><div><h1>{title}</h1><p>Pilih paket simulasi sesuai level JLPT.</p></div>
        <label className="tryout-level-select">Level<select value={level} onChange={event => {
          const url = new URL(window.location.href);
          url.searchParams.delete("collection");
          if (event.target.value) url.searchParams.set("level", event.target.value);
          else url.searchParams.delete("level");
          window.history.replaceState(null, "", url);
        }}><option value="">Semua Level</option>{jlptLevels.map(code => <option key={code} value={code}>{code}</option>)}</select></label>
      </header>
      {catalog.error && <p role="alert">{catalog.error} <button type="button" onClick={catalog.retry}>Coba Lagi</button></p>}
      {loading && <LoadingSkeleton variant="cards" label="Memuat paket Try Out…" />}
      {!loading && catalog.data && packageId && <p role="status">Paket Try Out tidak tersedia.</p>}
      {!loading && packages?.length === 0 && <p role="status">{level ? `Tidak ada paket Try Out untuk ${level}.` : `Belum ada paket ${title} yang dipublikasikan.`}</p>}
      {!loading && packages && packages.length > 0 && <section className="jlpt-tryout-grid" aria-label={`Paket ${title}`}>
        {packages.map(item => {
          const sessions = item.session_count ?? tryOutTimingSessions.length;
          const minutes = estimatedMinutes(item, sessions);
          const questions = item.published_question_count ?? item.question_count;
          const locked = item.can_access === false;
          return <article className="tryout-card jlpt-tryout-card" key={item.id}>
            <header><span className="jlpt-tryout-level">JLPT {item.level.toUpperCase()}</span><span className="tryout-status-badge status-tersedia">{item.access_type === "free" ? "Gratis" : "Membership"}</span></header>
            <h2>{item.title}</h2>
            <ul className="jlpt-tryout-meta">
              <li><LuLayers3 aria-hidden="true" />{sessions} sesi</li>
              {questions != null && <li><LuFileText aria-hidden="true" />{questions} soal</li>}
              {minutes != null && <li><LuClock aria-hidden="true" />Perkiraan {minutes} menit</li>}
            </ul>
            <footer>{locked ? <><span className="jlpt-tryout-locked"><LuLockKeyhole aria-hidden="true" />Terkunci</span><Link className="button button-primary" href={`/renewal?target=${encodeURIComponent(item.level)}&plan=lms`}>Upgrade Membership</Link></> : <button className="button button-primary" type="button" onClick={() => navigate(null, item)}>Mulai Try Out</button>}</footer>
          </article>;
        })}
      </section>}
    </div>;
  }
  if (!checkpoint && !group) return <div className="sensei-tryout">
    <header className="tryout-page-header"><div><h1>{title}</h1><p>Pilih koleksi untuk melihat paket simulasi.</p></div></header>
    {catalog.error && <p role="alert">{catalog.error} <button type="button" onClick={catalog.retry}>Coba Lagi</button></p>}
    {!catalog.data && !catalog.error && <LoadingSkeleton variant="cards" label="Memuat koleksi…" />}
    {legacyLink && (legacy.loading || legacySegment) ? <LoadingSkeleton variant="cards" label="Memuat paket Try Out…" /> : catalog.data && (packageId || groupKey) && <p role="status">{packageId ? "Paket Try Out" : "Koleksi"} tidak tersedia.</p>}
    {catalog.data && !groups.size && <p role="status">Belum ada paket {title} yang dipublikasikan.</p>}
    <section className="level-grid tryout-collection-grid" aria-label="Koleksi Try Out">{Array.from(groups, ([key, items]) => {
      const collection = items[0].collection;
      return <article className="level-card tryout-collection-card" key={key}>
        <div className="level-card-top"><span className="level-code"><LuCalendarDays aria-hidden="true" /></span></div>
        <h2>{collectionTitle(collection)}</h2>
        <p>{items.length} paket simulasi{collection ? ` dalam koleksi ${collection.year}.` : " di luar koleksi tahun."}</p>
        <button type="button" className="button button-primary" onClick={() => navigate(key)}>Lihat Try Out <LuArrowRight aria-hidden="true" /></button>
      </article>;
    })}</section>
  </div>;
  const packages = checkpoint ? catalog.data : group;
  return <div className="sensei-tryout"><header className="tryout-page-header"><div><h1>{title}</h1><p>{checkpoint ? "Simulasikan ujian sebelum ujian sebenarnya." : collectionTitle(groupCollection)}</p></div></header>{catalog.error && <p role="alert">{catalog.error}<button type="button" onClick={catalog.retry}>Coba Lagi</button></p>}{!catalog.data && !catalog.error && <LoadingSkeleton variant="list" label="Memuat…" />}<section className="tryout-catalog"><div className="tryout-catalog-toolbar"><h2>Simulasi yang tersedia</h2></div><div>{packages?.length === 0 && <p role="status">{checkpoint ? `Belum ada ${title} yang dipublikasikan.` : "Tidak ada paket Try Out untuk program ini."}</p>}{packages?.map((item, index) => {
    const count = checkpoint ? Object.keys(item.sessions).length : item.session_count ?? tryOutTimingSessions.length;
    const breaks = Math.max(0, count - 1);
    return <article className="tryout-card" key={item.id}><div className="tryout-card-number">{String(index + 1).padStart(2, "0")}</div><div className="tryout-card-main"><header className="tryout-card-header"><h3>{item.title}</h3><span className="tryout-status-badge status-tersedia">{item.can_access === false ? "TERKUNCI" : "TERSEDIA"} {"\u00b7"} {item.access_type === "free" ? "GRATIS" : "MEMBERSHIP"}</span></header><div className="tryout-card-meta"><span>{item.program_name ?? item.level.toUpperCase()} {"\u00b7"} {count} sesi{item.published_question_count != null ? ` \u00b7 ${item.published_question_count} soal` : ""}{!checkpoint && item.session_duration_minutes && item.break_duration_minutes != null ? ` \u00b7 Perkiraan ${Object.values(normalizeTryOutDurations(item.session_duration_minutes)).reduce((total, minutes) => total + minutes, 0) + item.break_duration_minutes * breaks} menit${breaks ? ` termasuk ${breaks} kali istirahat` : ""}` : item.duration_minutes != null ? ` \u00b7 ${item.duration_minutes} menit` : ""}</span></div></div><footer>{item.can_access === false ? <><Link className="button button-primary" href={`/renewal?target=${encodeURIComponent(item.level)}&plan=${checkpoint ? "sensei" : "lms"}`}>Upgrade Membership</Link></> : <button className="button button-primary" type="button" onClick={() => navigate(groupKey, item)}>Mulai {checkpoint ? title : "Try Out"}</button>}</footer></article>; })}</div></section></div>;
  };
  return frame(content());
}
