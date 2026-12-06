"use client";

import Link from "next/link";
import { useState } from "react";
import { useLearningRequest } from "@/components/learning-hooks";
import { LuCalendar, LuClipboardCheck, LuFolder, LuNewspaper, LuReceipt, LuUsers } from "react-icons/lu";
import { AdminShell } from "@/components/admin-shell";
import { AdminBreadcrumb, AdminDataTable, AdminPageHeader, AdminSection, AdminStatusBadge } from "@/components/admin-primitives";
import { AdminUserDetail, AdminUserSummary, adminMembershipLabel, loadAdminUsers } from "@/components/admin-users-prototype";

const quickActions = [
  { label: "Tinjau Invoice", href: "/admin/invoice", detail: "Tinjau invoice dan status pembayaran.", icon: LuReceipt, tone: "orange", highlight: false },
  { label: "Kelola Pengguna", href: "/admin/pengguna-akses", detail: "Tinjau pengguna dan hak akses.", icon: LuUsers, tone: "navy", highlight: true },
  { label: "Kelola Artikel", href: "/admin/blog-seo", detail: "Buka area artikel publik.", icon: LuNewspaper, tone: "orange", highlight: false },
  { label: "Kelola Materi", href: "/admin/video-lesson", detail: "Buka area materi pembelajaran.", icon: LuFolder, tone: "navy", highlight: false },
  { label: "Kelola Jadwal", href: "/admin/kelas-jadwal", detail: "Buka jadwal kelas live.", icon: LuCalendar, tone: "orange", highlight: false },
  { label: "Kelola Placement Test", href: "/admin/placement-hasil", detail: "Buka area Placement Test.", icon: LuClipboardCheck, tone: "navy", highlight: false },
];

export default function AdminDashboardPage() {
  const request = useLearningRequest(loadAdminUsers, "admin-dashboard-users");
  const users = request.data ?? [];
  const error = request.error;
  const [selectedId, setSelected] = useState<number>();
  const selected = users.find(row => row.id === selectedId);
  return <AdminShell current="/admin"><main className="admin-page admin-dashboard">
    <AdminBreadcrumb items={[{ label: "Admin" }, { label: "Dashboard" }]} />
    <AdminPageHeader title="Dashboard Admin" description="Pilih area pengelolaan dan tinjau status hak akses siswa." />
    <AdminSection title="Menu Cepat" className="admin-dashboard-menu"><div className="admin-quick-actions">{quickActions.map((item) => <Link href={item.href} key={item.href} className={item.highlight ? "admin-quick-action-highlight" : undefined}><span className={`admin-quick-action-icon tone-${item.tone}`}><item.icon size={24} aria-hidden="true" /></span><strong>{item.label}</strong><span className="admin-quick-action-description">{item.detail}</span></Link>)}</div></AdminSection>
    {error && <p role="alert">{error}</p>}
    <AdminSection title="Daftar Pengguna dan Status Hak Akses">
      <AdminUserSummary users={request.data} loading={request.loading} />
      <AdminDataTable loading={request.loading && !request.data} caption="Pengguna dan hak akses" rows={users} rowKey={(row) => String(row.id)} columns={[
        { key: "name", header: "Nama Siswa", cell: (row) => <strong>{row.name}</strong> },
        { key: "email", header: "Email", cell: (row) => row.email },
        { key: "whatsapp", header: "WhatsApp", cell: (row) => row.whatsapp },
        { key: "membership", header: "Membership", cell: (row) => adminMembershipLabel(row.effective_access.source_grants) },
        { key: "program", header: "Level / Program", cell: (row) => row.effective_access.source_grants.map(grant => grant.program_code.toUpperCase()).join(", ") || "—" },
        { key: "activeUntil", header: "Aktif Sampai", cell: (row) => row.effective_access.source_grants.map(grant => grant.ends_at).sort().at(-1)?.slice(0, 10) ?? "—" },
        { key: "status", header: "Status", cell: (row) => <AdminStatusBadge status={row.account_status === "active" ? "Aktif" : "Nonaktif"} /> },
      ]} actions={{ header: "Aksi", cell: (row) => <button className="admin-detail-button" type="button" onClick={() => setSelected(row.id)} aria-label={`Detail ${row.name}`}>Detail</button> }} />
    </AdminSection>
    {selected && <AdminUserDetail key={selected.id} selectedUser={selected} close={() => setSelected(undefined)} />}
  </main></AdminShell>;
}
