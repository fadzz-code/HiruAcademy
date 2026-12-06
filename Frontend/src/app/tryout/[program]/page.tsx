import { Suspense } from "react";
import { LoadingSkeleton } from "@/components/loading-skeleton";
import { StaticStudentRoute } from "@/components/static-student-route";

export const metadata = { title: "Try Out", robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ program: string }> }) {
  const { program } = await params;
  return <Suspense fallback={<main className="public-main"><LoadingSkeleton variant="assessment" /></main>}><StaticStudentRoute key={program} kind="tryout" programSegment={program} /></Suspense>;
}
