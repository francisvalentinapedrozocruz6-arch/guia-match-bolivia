import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type Guide = Database["public"]["Tables"]["guides"]["Row"];
export type Booking = Database["public"]["Tables"]["bookings"]["Row"];
export type Review = Database["public"]["Tables"]["reviews"]["Row"];
export type GuidePhoto = Database["public"]["Tables"]["guide_photos"]["Row"];

export const LANGUAGES = ["Español", "Inglés", "Portugués", "Francés", "Alemán", "Italiano", "Aymara", "Quechua", "Guaraní"];
export const SPECIALTIES = ["Cultural", "Aventura", "Naturaleza", "Historia", "Gastronomía", "Fotografía", "Ecoturismo"];

export const STATUS_LABEL: Record<Booking["status"], string> = {
  pending: "Pendiente",
  accepted: "Aceptada",
  rejected: "Rechazada",
  cancelled: "Cancelada",
  completed: "Completada",
};

/** Resolve a stored photo reference (public path, absolute URL, or storage path) to a displayable URL. */
export function photoUrl(ref: string | null | undefined): string | null {
  if (!ref) return null;
  if (ref.startsWith("/") || ref.startsWith("http")) return ref;
  return null; // storage paths are resolved asynchronously via useSignedUrl
}

export async function signedUrl(ref: string): Promise<string | null> {
  const direct = photoUrl(ref);
  if (direct) return direct;
  const { data } = await supabase.storage.from("guide-photos").createSignedUrl(ref, 60 * 60 * 24);
  return data?.signedUrl ?? null;
}

export type GuideFilters = { q?: string | undefined; idioma?: string | undefined; tipo?: string | undefined; max?: number | undefined };

export function filterGuides(guides: Guide[], f: GuideFilters): Guide[] {
  const q = f.q?.trim().toLowerCase();
  return guides.filter((g) => {
    if (q && !`${g.city} ${g.country} ${g.display_name}`.toLowerCase().includes(q)) return false;
    if (f.idioma && !g.languages.includes(f.idioma)) return false;
    if (f.tipo && !g.specialties.includes(f.tipo)) return false;
    if (f.max != null && Number(g.price_per_hour) > f.max) return false;
    return true;
  });
}

export async function fetchPublishedGuides(): Promise<Guide[]> {
  const { data, error } = await supabase
    .from("guides")
    .select("*")
    .eq("published", true)
    .order("is_demo", { ascending: true })
    .order("rating_avg", { ascending: false });
  if (error) throw error;
  return data;
}
