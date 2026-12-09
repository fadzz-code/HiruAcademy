import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/loading-skeleton";
import { StaticStudentRoute } from "@/components/static-student-route";
import { jlptTryOutCatalog } from "@/lib/tryout-programs";

export const metadata: Metadata = { title: jlptTryOutCatalog.label, description: "Simulasi Try Out resmi HIRU Academy.", robots: { index: false, follow: false } };

export default function TryoutPage() {
  return <Suspense fallback={<main className="public-main"><LoadingSkeleton variant="assessment" /></main>}><StaticStudentRoute kind="tryout" /></Suspense>;
}
