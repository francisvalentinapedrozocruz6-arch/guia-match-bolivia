import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarCheck, Languages, ShieldCheck } from "lucide-react";
import hero from "@/assets/hero.jpg";
import { SearchBar } from "@/components/search-bar";
import { GuideCard } from "@/components/site";
import { fetchPublishedGuides } from "@/lib/guides";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Guía Match — Tu destino, tu idioma, tu guía" },
      { name: "description", content: "Encuentra guías turísticos locales en Bolivia que hablen tu idioma. Busca, compara y reserva." },
      { property: "og:title", content: "Guía Match — Tu destino, tu idioma, tu guía" },
      { property: "og:description", content: "Encuentra guías turísticos locales en Bolivia que hablen tu idioma." },
    ],
  }),
  component: Index,
});

function Index() {
  const { data: guides = [] } = useQuery({ queryKey: ["guides"], queryFn: fetchPublishedGuides });
  return (
    <>
      <section className="relative isolate overflow-hidden">
        <img src={hero} alt="Salar de Uyuni al atardecer" width={1920} height={1088} className="absolute inset-0 -z-20 size-full object-cover" />
        <div className="hero-overlay absolute inset-0 -z-10" />
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-20 sm:pb-24 sm:pt-32">
          <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-hero-foreground/90">Turismo en Bolivia</p>
          <h1 className="max-w-2xl text-4xl font-extrabold leading-tight text-hero-foreground sm:text-6xl">
            Tu destino, tu idioma, tu guía
          </h1>
          <p className="mt-4 max-w-xl text-lg text-hero-foreground/90">
            Conecta con guías locales que conocen cada rincón y hablan tu idioma.
          </p>
          <div className="mt-8 max-w-3xl"><SearchBar /></div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-12 sm:grid-cols-3">
        {[
          { icon: Languages, t: "En tu idioma", d: "Filtra por idioma, destino, tipo de turismo y presupuesto." },
          { icon: CalendarCheck, t: "Solicita tu fecha", d: "Envía una solicitud; el guía la acepta o rechaza." },
          { icon: ShieldCheck, t: "Reseñas reales", d: "Solo opina quien completó un recorrido con el guía." },
        ].map(({ icon: I, t, d }) => (
          <div key={t} className="rounded-2xl border bg-card p-5">
            <I className="size-6 text-primary" />
            <h3 className="mt-3 font-semibold">{t}</h3>
            <p className="text-sm text-muted-foreground">{d}</p>
          </div>
        ))}
      </section>

      <section className="mx-auto max-w-6xl px-4">
        <div className="mb-5 flex items-end justify-between">
          <h2 className="text-2xl font-bold sm:text-3xl">Guías destacados</h2>
          <Button variant="link" asChild><Link to="/guias">Ver todos</Link></Button>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {guides.slice(0, 6).map((g) => <GuideCard key={g.id} guide={g} />)}
        </div>
        <div className="mt-12 rounded-3xl bg-primary p-8 text-primary-foreground sm:flex sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold">¿Eres guía turístico?</h2>
            <p className="opacity-90">Crea tu perfil y recibe solicitudes de viajeros de todo el mundo.</p>
          </div>
          <Button variant="warm" size="lg" className="mt-4 sm:mt-0" asChild>
            <Link to="/auth" search={{ modo: "registro", rol: "guide" }}>Registrarme como guía</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
