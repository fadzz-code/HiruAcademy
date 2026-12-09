import { apiRequest } from "@/lib/api";

export type TryOutProgram = { id: number; code: string; slug?: string; name: string; family: string; status?: string };
export type TryOutCatalogProgram = { segment: string; label: string; scope: string; program?: TryOutProgram };

export const jlptTryOutCatalog: TryOutCatalogProgram = { segment: "", label: "Try Out JLPT & JFT", scope: "jlpt" };
export const isJlptTryOutProgram = (program: TryOutProgram) => program.family === "jlpt" && /^n[1-5]$/.test(program.code);
// ponytail: Keep legacy SSW records visible until their DB family is corrected.
export const isSswTryOutProgram = (program: TryOutProgram) => program.family === "ssw"
  || (program.family === "interview" && program.name.trim().toLowerCase() === "ssw" && /^ssw(?:-|$)/i.test(program.code));
export const tryOutCatalogPath = (base: string, segment: string) => segment ? `${base}/${encodeURIComponent(segment)}` : base;

export function tryOutCatalogPrograms(programs: TryOutProgram[]): TryOutCatalogProgram[] {
  return [jlptTryOutCatalog, ...programs.filter(isSswTryOutProgram).map(program => ({
    segment: program.slug || program.code,
    label: program.name.trim().toLowerCase() === "ssw pengolahan makanan" ? "Try Out SSW" : `Try Out ${program.name}`,
    scope: String(program.id), program,
  }))];
}

export function findTryOutCatalogProgram(programs: TryOutProgram[], segment: string) {
  const entries = tryOutCatalogPrograms(programs);
  const exact = entries.find(entry => entry.segment === segment) ?? entries.find(entry => entry.program?.code === segment);
  if (exact) return exact;
  // ponytail: Support short URLs for existing named programs without inventing a stored alias. Ambiguous names require the DB slug.
  const named = entries.filter(entry => entry.program?.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-") === segment);
  if (named.length === 1) return named[0];
  const family = entries.filter(entry => entry.program?.family === segment && entry.program.name.toLowerCase().startsWith(`${segment} `));
  return family.length === 1 ? family[0] : undefined;
}

export const loadAdminTryOutPrograms = (signal: AbortSignal) => apiRequest<{ data: TryOutProgram[] }>("/api/admin/programs", { signal }).then(response => response.data);
export const loadStudentTryOutPrograms = (signal: AbortSignal) => apiRequest<{ data: TryOutProgram[] }>("/api/student/try-outs/programs", { signal }).then(response => response.data);
