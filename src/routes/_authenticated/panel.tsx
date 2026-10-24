import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Trash2, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { LANGUAGES, SPECIALTIES, STATUS_LABEL, type Booking, type Guide } from "@/lib/guides";
import { Photo } from "@/components/site";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/_authenticated/panel")({
  head: () => ({
    meta: [
      { title: "Mi panel — Guía Match" },
      { name: "description", content: "Gestiona tus reservas y tu perfil en Guía Match." },
      { property: "og:title", content: "Mi panel — Guía Match" },
      { property: "og:description", content: "Gestiona tus reservas y tu perfil." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Panel,
});

function Panel() {
  const { role, fullName, loading } = useAuth();
  if (loading) return <p className="p-10 text-center text-muted-foreground">Cargando…</p>;
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-3xl font-bold">Hola{fullName ? `, ${fullName.split(" ")[0]}` : ""}</h1>
      {role === "guide" ? <GuidePanel /> : <TouristPanel />}
    </div>
  );
}

const statusVariant = (s: Booking["status"]) =>
  s === "accepted" || s === "completed" ? "default" : s === "pending" ? "secondary" : "outline";

function BookingMeta({ b }: { b: Booking }) {
  return (
    <p className="text-sm text-muted-foreground">
      {new Date(b.booking_date + "T00:00").toLocaleDateString("es-BO", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
      {" · "}{b.start_time.slice(0, 5)} · {Number(b.duration_hours)} h
    </p>
  );
}

/* ---------------- Tourist ---------------- */
function TouristPanel() {
  const { session } = useAuth();
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({
    queryKey: ["my-bookings", session?.user.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("bookings")
        .select("*, guides(id, display_name, city, photo_url), reviews(id)")
        .eq("tourist_id", session!.user.id)
        .order("booking_date", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const cancel = async (id: string) => {
    const { error } = await supabase.from("bookings").update({ status: "cancelled" }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Reserva cancelada");
    qc.invalidateQueries({ queryKey: ["my-bookings"] });
  };

  return (
    <section className="mt-6">
      <h2 className="text-xl font-bold">Mis reservas</h2>
      {isLoading ? <p className="mt-4 text-muted-foreground">Cargando…</p> : data.length === 0 ? (
        <div className="mt-4 rounded-2xl border bg-card p-6 text-center">
          <p className="text-muted-foreground">Aún no tienes reservas.</p>
          <Button className="mt-3" asChild><Link to="/guias">Buscar guía</Link></Button>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {data.map((b) => (
            <li key={b.id} className="rounded-2xl border bg-card p-4">
              <div className="flex gap-3">
                <Photo src={b.guides?.photo_url ?? null} alt="" className="size-14 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link to="/guias/$id" params={{ id: b.guide_id }} className="font-semibold hover:underline">{b.guides?.display_name}</Link>
                    <Badge variant={statusVariant(b.status)}>{STATUS_LABEL[b.status]}</Badge>
                  </div>
                  <BookingMeta b={b} />
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {(b.status === "pending" || b.status === "accepted") && (
                  <Button size="sm" variant="outline" onClick={() => cancel(b.id)}>Cancelar</Button>
                )}
                {b.status === "completed" && (b.reviews ? (
                  <span className="text-sm text-success">✓ Reseña enviada</span>
                ) : (
                  <ReviewForm bookingId={b.id} guideId={b.guide_id} />
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ReviewForm({ bookingId, guideId }: { bookingId: string; guideId: string }) {
  const { session } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  if (!open) return <Button size="sm" variant="warm" onClick={() => setOpen(true)}>Dejar reseña</Button>;
  const send = async () => {
    const { error } = await supabase.from("reviews").insert({ booking_id: bookingId, guide_id: guideId, tourist_id: session!.user.id, rating, comment: comment.trim().slice(0, 1000) });
    if (error) { toast.error(error.message); return; }
    toast.success("¡Gracias por tu reseña!");
    qc.invalidateQueries();
  };
  return (
    <div className="w-full space-y-2 rounded-xl bg-muted p-3">
      <div className="flex gap-1" role="radiogroup" aria-label="Calificación">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" onClick={() => setRating(n)} aria-label={`${n} estrellas`} className={`text-2xl ${n <= rating ? "text-accent" : "text-border"}`}>★</button>
        ))}
      </div>
      <Textarea maxLength={1000} placeholder="¿Cómo fue tu experiencia?" value={comment} onChange={(e) => setComment(e.target.value)} />
      <Button size="sm" onClick={send}>Publicar reseña</Button>
    </div>
  );
}

/* ---------------- Guide ---------------- */
function GuidePanel() {
  const { session } = useAuth();
  const { data: guide, refetch } = useQuery({
    queryKey: ["my-guide", session?.user.id],
    queryFn: async () => {
      const { data, error } = await supabase.from("guides").select("*").eq("user_id", session!.user.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  if (!guide) return <p className="mt-6 text-muted-foreground">Cargando perfil…</p>;
  return (
    <>
      {!guide.published && (
        <p className="mt-4 rounded-xl border border-warning bg-card p-3 text-sm">Tu perfil aún no es público. Complétalo y activa “Perfil visible” para aparecer en las búsquedas.</p>
      )}
      <Tabs defaultValue="reservas" className="mt-6">
        <TabsList className="grid w-full grid-cols-3 sm:w-auto">
          <TabsTrigger value="reservas">Reservas</TabsTrigger>
          <TabsTrigger value="perfil">Perfil</TabsTrigger>
          <TabsTrigger value="galeria">Galería</TabsTrigger>
        </TabsList>
        <TabsContent value="reservas"><GuideBookings guideId={guide.id} /></TabsContent>
        <TabsContent value="perfil"><ProfileForm guide={guide} onSaved={refetch} /></TabsContent>
        <TabsContent value="galeria"><Gallery guide={guide} /></TabsContent>
      </Tabs>
    </>
  );
}

function GuideBookings({ guideId }: { guideId: string }) {
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery({
    queryKey: ["guide-bookings", guideId],
    queryFn: async () => {
      const { data, error } = await supabase.from("bookings").select("*").eq("guide_id", guideId).order("booking_date");
      if (error) throw error;
      return data;
    },
  });
  const setStatus = async (id: string, status: Booking["status"]) => {
    const { error } = await supabase.from("bookings").update({ status }).eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success(`Reserva ${STATUS_LABEL[status].toLowerCase()}`);
    qc.invalidateQueries({ queryKey: ["guide-bookings"] });
  };
  if (isLoading) return <p className="mt-4 text-muted-foreground">Cargando…</p>;
  if (!data.length) return <p className="mt-4 rounded-2xl border bg-card p-6 text-center text-muted-foreground">Aún no recibiste solicitudes.</p>;
  return (
    <ul className="mt-4 space-y-3">
      {data.map((b) => (
        <li key={b.id} className="rounded-2xl border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">{b.tourist_name || "Turista"}</span>
            <Badge variant={statusVariant(b.status)}>{STATUS_LABEL[b.status]}</Badge>
          </div>
          <BookingMeta b={b} />
          {b.message && <p className="mt-2 rounded-lg bg-muted p-3 text-sm">{b.message}</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            {b.status === "pending" && (
              <>
                <Button size="sm" onClick={() => setStatus(b.id, "accepted")}>Aceptar</Button>
                <Button size="sm" variant="outline" onClick={() => setStatus(b.id, "rejected")}>Rechazar</Button>
              </>
            )}
            {b.status === "accepted" && <Button size="sm" variant="secondary" onClick={() => setStatus(b.id, "completed")}>Marcar como completada</Button>}
          </div>
        </li>
      ))}
    </ul>
  );
}

const profileSchema = z.object({
  display_name: z.string().trim().min(2, "Nombre requerido").max(80),
  bio: z.string().trim().max(2000),
  city: z.string().trim().min(2, "Ciudad requerida").max(80),
  country: z.string().trim().min(2, "País requerido").max(80),
  price_per_hour: z.coerce.number().min(0).max(10000),
  years_experience: z.coerce.number().int().min(0).max(80),
});

function ProfileForm({ guide, onSaved }: { guide: Guide; onSaved: () => void }) {
  const { session } = useAuth();
  const [langs, setLangs] = useState<string[]>(guide.languages);
  const [specs, setSpecs] = useState<string[]>(guide.specialties);
  const [published, setPublished] = useState(guide.published);
  const [photo, setPhoto] = useState(guide.photo_url);
  const [busy, setBusy] = useState(false);
  useEffect(() => setPublished(guide.published), [guide.published]);
  const toggle = (arr: string[], v: string, set: (a: string[]) => void) => set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const uploadAvatar = async (file: File) => {
    const path = await uploadImage(session!.user.id, file);
    if (path) setPhoto(path);
  };

  const save = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsed = profileSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)));
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Datos inválidos"); return; }
    if (published && (!langs.length || !specs.length)) { toast.error("Elige al menos un idioma y una especialidad para publicar"); return; }
    setBusy(true);
    const { error } = await supabase.from("guides").update({ ...parsed.data, languages: langs, specialties: specs, published, photo_url: photo }).eq("id", guide.id);
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Perfil guardado");
    onSaved();
  };

  const chip = (on: boolean) => `rounded-full border px-3 py-1 text-sm ${on ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`;
  return (
    <form onSubmit={save} className="mt-4 space-y-4 rounded-2xl border bg-card p-5">
      <div className="flex items-center gap-4">
        <Photo src={photo} alt="Foto de perfil" className="size-20 rounded-2xl" />
        <label className="cursor-pointer text-sm font-medium text-primary">
          <Upload className="mr-1 inline size-4" /> Cambiar foto
          <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && uploadAvatar(e.target.files[0])} />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><Label>Nombre público</Label><Input name="display_name" defaultValue={guide.display_name} maxLength={80} /></div>
        <div><Label>Ciudad</Label><Input name="city" defaultValue={guide.city} maxLength={80} /></div>
        <div><Label>País</Label><Input name="country" defaultValue={guide.country} maxLength={80} /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><Label>Precio USD/h</Label><Input name="price_per_hour" type="number" min={0} defaultValue={Number(guide.price_per_hour)} /></div>
          <div><Label>Años exp.</Label><Input name="years_experience" type="number" min={0} defaultValue={guide.years_experience} /></div>
        </div>
      </div>
      <div><Label>Biografía</Label><Textarea name="bio" rows={5} maxLength={2000} defaultValue={guide.bio} /></div>
      <div><Label>Idiomas</Label><div className="mt-2 flex flex-wrap gap-2">{LANGUAGES.map((l) => <button type="button" key={l} className={chip(langs.includes(l))} onClick={() => toggle(langs, l, setLangs)}>{l}</button>)}</div></div>
      <div><Label>Especialidades</Label><div className="mt-2 flex flex-wrap gap-2">{SPECIALTIES.map((l) => <button type="button" key={l} className={chip(specs.includes(l))} onClick={() => toggle(specs, l, setSpecs)}>{l}</button>)}</div></div>
      <label className="flex items-center gap-3"><Switch checked={published} onCheckedChange={setPublished} /> Perfil visible en búsquedas</label>
      <Button disabled={busy} className="h-11 w-full sm:w-auto">{busy ? "Guardando…" : "Guardar perfil"}</Button>
    </form>
  );
}

async function uploadImage(userId: string, file: File): Promise<string | null> {
  if (!file.type.startsWith("image/")) { toast.error("Solo imágenes"); return null; }
  if (file.size > 5 * 1024 * 1024) { toast.error("Máximo 5 MB"); return null; }
  const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("guide-photos").upload(path, file, { contentType: file.type });
  if (error) { toast.error(error.message); return null; }
  return path;
}

function Gallery({ guide }: { guide: Guide }) {
  const { session } = useAuth();
  const qc = useQueryClient();
  const { data = [] } = useQuery({
    queryKey: ["gallery", guide.id],
    queryFn: async () => (await supabase.from("guide_photos").select("*").eq("guide_id", guide.id).order("created_at")).data ?? [],
  });
  const add = async (file: File) => {
    const path = await uploadImage(session!.user.id, file);
    if (!path) return;
    const { error } = await supabase.from("guide_photos").insert({ guide_id: guide.id, url: path });
    if (error) { toast.error(error.message); return; }
    qc.invalidateQueries({ queryKey: ["gallery"] });
  };
  const remove = async (id: string, url: string) => {
    await supabase.from("guide_photos").delete().eq("id", id);
    if (!url.startsWith("/") && !url.startsWith("http")) await supabase.storage.from("guide-photos").remove([url]);
    qc.invalidateQueries({ queryKey: ["gallery"] });
  };
  return (
    <div className="mt-4 rounded-2xl border bg-card p-5">
      <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
        <Upload className="size-4" /> Agregar foto
        <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && add(e.target.files[0])} />
      </label>
      {data.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">Sube fotos de tus recorridos para mostrar tu experiencia.</p> : (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {data.map((p) => (
            <div key={p.id} className="relative">
              <Photo src={p.url} alt="" className="aspect-square w-full rounded-xl" />
              <Button size="icon" variant="destructive" className="absolute right-2 top-2" onClick={() => remove(p.id, p.url)} aria-label="Eliminar"><Trash2 /></Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
