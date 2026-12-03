import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { MapPin, Languages, Award, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Photo, Stars, DemoBadge } from "@/components/site";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/guias/$id")({
  head: () => ({
    meta: [
      { title: "Perfil del guía — Guía Match" },
      { name: "description", content: "Conoce al guía, sus idiomas, especialidades, precio y reseñas, y solicita una reserva." },
      { property: "og:title", content: "Perfil del guía — Guía Match" },
      { property: "og:description", content: "Conoce al guía y solicita una reserva." },
    ],
  }),
  component: GuideDetail,
});

function GuideDetail() {
  const { id } = Route.useParams();
  const { data, isLoading } = useQuery({
    queryKey: ["guide", id],
    queryFn: async () => {
      const [g, p, r] = await Promise.all([
        supabase.from("guides").select("*").eq("id", id).maybeSingle(),
        supabase.from("guide_photos").select("*").eq("guide_id", id).order("created_at"),
        supabase.from("reviews").select("*").eq("guide_id", id).order("created_at", { ascending: false }),
      ]);
      return { guide: g.data, photos: p.data ?? [], reviews: r.data ?? [] };
    },
  });
  if (isLoading) return <p className="p-10 text-center text-muted-foreground">Cargando…</p>;
  const guide = data?.guide;
  if (!guide) return <p className="p-10 text-center">Guía no encontrado. <Link to="/guias" className="text-primary underline">Volver</Link></p>;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
        <div>
          <div className="flex flex-col gap-5 sm:flex-row">
            <Photo src={guide.photo_url} alt={guide.display_name} className="aspect-square w-full rounded-2xl sm:w-56" />
            <div className="space-y-2">
              {guide.is_demo && <DemoBadge />}
              <h1 className="text-3xl font-bold">{guide.display_name}</h1>
              <Stars value={Number(guide.rating_avg)} count={guide.rating_count} />
              <p className="flex items-center gap-2 text-muted-foreground"><MapPin className="size-4" />{guide.city}, {guide.country}</p>
              <p className="flex items-center gap-2 text-muted-foreground"><Languages className="size-4" />{guide.languages.join(", ")}</p>
              <p className="flex items-center gap-2 text-muted-foreground"><Award className="size-4" />{guide.years_experience} años de experiencia</p>
              <div className="flex flex-wrap gap-1">{guide.specialties.map((s) => <Badge key={s} variant="secondary">{s}</Badge>)}</div>
            </div>
          </div>
          <h2 className="mt-8 text-xl font-bold">Sobre mí</h2>
          <p className="mt-2 whitespace-pre-line text-muted-foreground">{guide.bio || "Este guía aún no agregó su biografía."}</p>

          {data.photos.length > 0 && (
            <>
              <h2 className="mt-8 text-xl font-bold">Galería</h2>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {data.photos.map((p) => <Photo key={p.id} src={p.url} alt={p.caption || "Foto"} className="aspect-square rounded-xl" />)}
              </div>
            </>
          )}

          <h2 className="mt-8 text-xl font-bold">Reseñas</h2>
          {data.reviews.length === 0 ? (
            <p className="mt-2 text-muted-foreground">Todavía no hay reseñas.</p>
          ) : (
            <ul className="mt-3 space-y-3">
              {data.reviews.map((r) => (
                <li key={r.id} className="rounded-xl border bg-card p-4">
                  <div className="flex justify-between">
                    <span className="font-semibold">{r.reviewer_name || "Viajero"}</span>
                    <span className="text-accent">{"★".repeat(r.rating)}<span className="text-muted">{"★".repeat(5 - r.rating)}</span></span>
                  </div>
                  {r.comment && <p className="mt-1 text-sm text-muted-foreground">{r.comment}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <BookingForm guideId={guide.id} price={Number(guide.price_per_hour)} isDemo={guide.is_demo} isOwn={false} />
        </aside>
      </div>
    </div>
  );
}

const bookingSchema = z.object({
  booking_date: z.string().refine((d) => d >= new Date().toISOString().slice(0, 10), "La fecha debe ser hoy o futura"),
  start_time: z.string().regex(/^\d{2}:\d{2}$/, "Hora inválida"),
  duration_hours: z.coerce.number().min(1, "Mínimo 1 hora").max(12, "Máximo 12 horas"),
  message: z.string().trim().max(1000, "Máximo 1000 caracteres"),
});

function BookingForm({ guideId, price, isDemo }: { guideId: string; price: number; isDemo: boolean; isOwn: boolean }) {
  const { session, role } = useAuth();
  const [form, setForm] = useState({ booking_date: "", start_time: "09:00", duration_hours: "3", message: "" });
  const [sending, setSending] = useState(false);
  const total = price * (Number(form.duration_hours) || 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = bookingSchema.safeParse(form);
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Datos inválidos"); return; }
    setSending(true);
    const { error } = await supabase.from("bookings").insert({ ...parsed.data, guide_id: guideId, tourist_id: session!.user.id });
    setSending(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Solicitud enviada. El guía te responderá pronto.");
    setForm({ ...form, message: "" });
  };

  return (
    <div className="rounded-2xl border bg-card p-5 shadow-soft">
      <p className="text-2xl font-bold">Bs {price.toFixed(0)} <span className="text-base font-normal text-muted-foreground">/ hora</span></p>
      {isDemo ? (
        <p className="mt-3 rounded-lg bg-muted p-3 text-sm text-muted-foreground">Este es un perfil de demostración y no acepta reservas.</p>
      ) : !session ? (
        <Button className="mt-4 w-full" asChild><Link to="/auth">Inicia sesión como turista para reservar</Link></Button>
      ) : role !== "tourist" ? (
        <p className="mt-3 text-sm text-muted-foreground">Solo las cuentas de turista pueden enviar solicitudes de reserva.</p>
      ) : (
        <form onSubmit={submit} className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><Label htmlFor="d">Fecha</Label><Input id="d" type="date" required min={new Date().toISOString().slice(0, 10)} value={form.booking_date} onChange={(e) => setForm({ ...form, booking_date: e.target.value })} /></div>
            <div><Label htmlFor="t">Hora</Label><Input id="t" type="time" required value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} /></div>
          </div>
          <div><Label htmlFor="h">Duración (horas)</Label><Input id="h" type="number" min={1} max={12} step={0.5} required value={form.duration_hours} onChange={(e) => setForm({ ...form, duration_hours: e.target.value })} /></div>
          <div><Label htmlFor="m">Mensaje para el guía</Label><Textarea id="m" maxLength={1000} placeholder="Cuéntale qué te gustaría conocer, cuántas personas son…" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} /></div>
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Clock className="size-4" /> Estimado: <b className="text-foreground">Bs {total.toFixed(0)}</b> (se acuerda y paga directamente con el guía)</p>
          <Button type="submit" variant="warm" className="h-11 w-full" disabled={sending}>{sending ? "Enviando…" : "Solicitar reserva"}</Button>
        </form>
      )}
    </div>
  );
}
