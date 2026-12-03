import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { GuideCard } from "@/components/site";
import { fetchPublishedGuides, filterGuides, LANGUAGES, SPECIALTIES } from "@/lib/guides";

const searchSchema = z.object({
  q: z.string().max(80).optional(),
  idioma: z.string().max(40).optional(),
  tipo: z.string().max(40).optional(),
  max: z.coerce.number().min(0).max(10000).optional(),
});

export const Route = createFileRoute("/guias/")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Buscar guías turísticos — Guía Match" },
      { name: "description", content: "Filtra guías por destino, idioma, tipo de turismo y presupuesto." },
      { property: "og:title", content: "Buscar guías turísticos — Guía Match" },
      { property: "og:description", content: "Filtra guías por destino, idioma, tipo de turismo y presupuesto." },
    ],
  }),
  component: GuidesPage,
});

function GuidesPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/guias/" });
  const { data = [], isLoading } = useQuery({ queryKey: ["guides"], queryFn: fetchPublishedGuides });
  const results = filterGuides(data, search);
  const set = (patch: Partial<typeof search>) =>
    navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });

  const sel = "h-11 w-full rounded-md border bg-card px-3";
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="text-3xl font-bold">Encuentra tu guía</h1>
      <div className="mt-5 grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-5">
        <Input className="h-11 lg:col-span-2" placeholder="Destino (ciudad o país)" defaultValue={search.q} maxLength={80}
          onChange={(e) => set({ q: e.target.value || undefined })} />
        <select className={sel} value={search.idioma ?? ""} onChange={(e) => set({ idioma: e.target.value || undefined })} aria-label="Idioma">
          <option value="">Todos los idiomas</option>
          {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
        </select>
        <select className={sel} value={search.tipo ?? ""} onChange={(e) => set({ tipo: e.target.value || undefined })} aria-label="Tipo de turismo">
          <option value="">Todo tipo de turismo</option>
          {SPECIALTIES.map((l) => <option key={l}>{l}</option>)}
        </select>
        <select className={sel} value={search.max ?? ""} onChange={(e) => set({ max: e.target.value ? Number(e.target.value) : undefined })} aria-label="Presupuesto">
          <option value="">Cualquier presupuesto</option>
          {[20, 30, 40, 60].map((m) => <option key={m} value={m}>Hasta Bs {m}/h</option>)}
        </select>
      </div>
      <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
        <span>{isLoading ? "Cargando…" : `${results.length} guía(s) encontrados`}</span>
        <Button variant="ghost" size="sm" onClick={() => navigate({ search: {}, replace: true })}>Limpiar filtros</Button>
      </div>
      <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {results.map((g) => <GuideCard key={g.id} guide={g} />)}
      </div>
      {!isLoading && results.length === 0 && (
        <p className="mt-10 text-center text-muted-foreground">No hay guías con esos filtros. Prueba ampliando la búsqueda.</p>
      )}
    </div>
  );
}
