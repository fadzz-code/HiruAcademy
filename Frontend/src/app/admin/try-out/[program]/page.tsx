import { AdminTryoutPrototype } from "@/components/admin-assessment-prototype";

export default async function Page({ params }: { params: Promise<{ program: string }> }) {
  const { program } = await params;
  return <AdminTryoutPrototype key={program} programSegment={program} />;
}
