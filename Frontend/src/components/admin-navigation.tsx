"use client";

import Link from "next/link";
import { useEditorNavigation } from "./admin-editor-navigation";
import { usePathname, useRouter } from "next/navigation";
import { LuChevronDown, LuLogOut } from "react-icons/lu";
import { useAuth } from "@/components/auth-provider";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { BrandLogo } from "@/components/brand-logo";
import { adminGroups } from "@/lib/admin-console";
import { useLearningRequest } from "@/components/learning-hooks";
import { findTryOutCatalogProgram, loadAdminTryOutPrograms, tryOutCatalogPath, tryOutCatalogPrograms } from "@/lib/tryout-programs";

const tryOutPath = "/admin/try-out";

let savedSidebarScroll = 0;
let savedMenuScroll = 0;

function isActive(pathname: string, href: string) { const path = href.split("?")[0]; return path === "/admin" ? pathname === path : pathname === path || pathname.startsWith(`${path}/`); }

export function AdminNavigation({ current }: { current: string }) {
  const navigation = useEditorNavigation();
  const pathname = usePathname() || current;
  const [open, setOpen] = useState(false);
  const tryOutCurrent = isActive(pathname, tryOutPath);
  const [tryOutToggle, setTryOutToggle] = useState<{ path: string; open: boolean }>();
  const tryOutOpen = tryOutToggle?.path === pathname ? tryOutToggle.open : tryOutCurrent;
  const loadPrograms = useCallback((signal: AbortSignal) => tryOutOpen ? loadAdminTryOutPrograms(signal).then(programs => programs.filter(program => program.status !== "draft")) : Promise.resolve([]), [tryOutOpen]);
  const tryOutPrograms = useLearningRequest(loadPrograms, `admin-tryout-navigation-${tryOutOpen}`);
  const activeTryOut = tryOutCurrent ? findTryOutCatalogProgram(tryOutPrograms.data ?? [], pathname.slice(tryOutPath.length + 1))?.scope : undefined;
  const router = useRouter();
  const { logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const logoutPending = useRef(false);

  async function handleLogout() {
    if (logoutPending.current) return;
    logoutPending.current = true;
    setLoggingOut(true);
    setLogoutError("");
    try {
      await logout();
      router.replace("/login");
    } catch {
      setLogoutError("Gagal keluar. Periksa koneksi, lalu coba lagi.");
    } finally {
      logoutPending.current = false;
      setLoggingOut(false);
    }
  }
  const trigger = useRef<HTMLButtonElement>(null);
  const sidebar = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const panel = sidebar.current;
    const menu = panel?.querySelector("nav");
    if (!panel || !menu) return;
    panel.scrollTop = savedSidebarScroll;
    menu.scrollTop = savedMenuScroll;
    const rememberPanel = () => { savedSidebarScroll = panel.scrollTop; };
    const rememberMenu = () => { savedMenuScroll = menu.scrollTop; };
    panel.addEventListener("scroll", rememberPanel, { passive: true });
    menu.addEventListener("scroll", rememberMenu, { passive: true });
    return () => {
      panel.removeEventListener("scroll", rememberPanel);
      menu.removeEventListener("scroll", rememberMenu);
    };
  }, []);
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusable = () => [...(sidebar.current?.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])") ?? [])];
    (sidebar.current?.querySelector<HTMLElement>('a[aria-current="page"]') ?? focusable()[0])?.focus({ preventScroll: true });
    function keydown(event: KeyboardEvent) {
      if (event.key === "Escape") { event.preventDefault(); setOpen(false); requestAnimationFrame(() => trigger.current?.focus()); return; }
      if (event.key !== "Tab") return;
      const elements = focusable();
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (!first || !last) { event.preventDefault(); return; }
      if (event.shiftKey && (document.activeElement === first || !sidebar.current?.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !sidebar.current?.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", keydown);
    return () => { document.removeEventListener("keydown", keydown); document.body.style.overflow = previousOverflow; };
  }, [open]);
  function follow(event: MouseEvent<HTMLAnchorElement>, href: string) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const proceed = () => { setOpen(false); window.location.assign(href); };
    if (navigation) navigation.request(proceed); else proceed();
  }

  return <><button ref={trigger} className="admin-mobile-toggle" type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-controls="admin-sidebar" aria-label={open ? "Tutup navigasi admin" : "Buka navigasi admin"}><span aria-hidden="true">≡</span></button><aside ref={sidebar} id="admin-sidebar" className={`admin-sidebar ${open ? "open" : ""}`} aria-hidden={!open ? undefined : false}><div className="admin-brand"><BrandLogo/><p>ADMIN CONSOLE</p></div><nav aria-label="Navigasi admin">{adminGroups.map((group) => <section className="console-nav-group" key={group.label}><p>{group.label}</p>{group.items.map((item) => item.href === tryOutPath ? <div className="admin-nav-group" key={item.href}>
    <button type="button" className={`admin-nav-parent${tryOutCurrent ? " current" : ""}`} aria-expanded={tryOutOpen} onClick={() => setTryOutToggle({ path: pathname, open: !tryOutOpen })}>{item.label}<LuChevronDown aria-hidden="true" className={tryOutOpen ? "open" : ""} /></button>
    {tryOutOpen && <div className="admin-submenu">{tryOutCatalogPrograms(tryOutPrograms.data ?? []).map(program => {
      const href = tryOutCatalogPath(tryOutPath, program.segment);
      const active = activeTryOut === program.scope;
      return <Link key={program.scope} className={active ? "active" : ""} href={href} aria-current={active ? "page" : undefined} onClick={event => follow(event, href)}>{program.label}</Link>;
    })}{tryOutPrograms.error && <button className="button" type="button" onClick={tryOutPrograms.retry}>Muat ulang program Try Out</button>}</div>}
  </div> : <Link key={item.href} href={item.href} className={`admin-nav-item ${isActive(pathname, item.href) ? "active" : ""}`} aria-current={isActive(pathname, item.href) ? "page" : undefined} onClick={event => follow(event, item.href)}>{item.label}</Link>)}</section>)}</nav><div className="admin-nav-footer"><Link href="/" className="admin-nav-item" onNavigate={event => { if (navigation) { event.preventDefault(); navigation.request(() => router.push("/")); } }}>Kembali ke Situs</Link>{logoutError && <p role="alert">{logoutError}</p>}<button type="button" className="admin-nav-item logout" disabled={loggingOut} onClick={() => navigation ? navigation.request(() => void handleLogout()) : void handleLogout()}><LuLogOut aria-hidden="true" />{loggingOut ? "Keluar…" : "Keluar"}</button></div></aside>{open && <div className="admin-mobile-backdrop" role="presentation" onMouseDown={() => { setOpen(false); requestAnimationFrame(() => trigger.current?.focus()); }} />}</>;
}
