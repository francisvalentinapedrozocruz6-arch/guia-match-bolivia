import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Compass, Star, MapPin, Languages, LogOut, LayoutDashboard } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { signedUrl, type Guide } from "@/lib/guides";

export function SiteHeader() {
  const { session, role, loading } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };
  return (
    <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
        <Link to="/" className="flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
            <Compass className="size-5" />
          </span>
          <span className="font-display text-lg font-bold">Guía Match</span>
        </Link>
        <nav className="flex items-center gap-1 sm:gap-2">
          <Button variant="ghost" size="sm" asChild>
            <Link to="/guias">Explorar</Link>
          </Button>
          {!loading && session ? (
            <>
              <Button variant="secondary" size="sm" asChild>
                <Link to="/panel">
                  <LayoutDashboard /> <span className="hidden sm:inline">{role === "guide" ? "Panel de guía" : "Mis reservas"}</span>
                </Link>
              </Button>
              <Button variant="ghost" size="icon" onClick={signOut} aria-label="Cerrar sesión">
                <LogOut />
              </Button>
            </>
          ) : (
            !loading && (
              <Button size="sm" asChild>
                <Link to="/auth">Ingresar</Link>
              </Button>
            )
          )}
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t py-8 text-center text-sm text-muted-foreground">
      <p className="font-display font-semibold text-foreground">Guía Match</p>
      <p>Tu destino, tu idioma, tu guía</p>
    </footer>
  );
}

export function Stars({ value, count }: { value: number; count?: number }) {
  return (
    <span className="inline-flex items-center gap-1 text-sm">
      <Star className="size-4 fill-accent text-accent" />
      {count ? (
        <>
          <span className="font-semibold">{Number(value).toFixed(1)}</span>
          <span className="text-muted-foreground">({count})</span>
        </>
      ) : (
        <span className="text-muted-foreground">Sin reseñas</span>
      )}
    </span>
  );
}

export function Photo({ src, alt, className }: { src: string | null; alt: string; className?: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let on = true;
    if (src) signedUrl(src).then((u) => on && setUrl(u));
    else setUrl(null);
    return () => {
      on = false;
    };
  }, [src]);
  if (!url) return <div className={`bg-muted ${className ?? ""}`} aria-label={alt} />;
  return <img src={url} alt={alt} loading="lazy" className={`object-cover ${className ?? ""}`} />;
}

export function DemoBadge() {
  return <Badge variant="outline" className="border-warning bg-background/90 text-foreground">Demostración</Badge>;
}

export function GuideCard({ guide }: { guide: Guide }) {
  return (
    <Link
      to="/guias/$id"
      params={{ id: guide.id }}
      className="group overflow-hidden rounded-2xl border bg-card shadow-soft transition hover:-translate-y-0.5"
    >
      <div className="relative aspect-[4/3]">
        <Photo src={guide.photo_url} alt={guide.display_name} className="size-full" />
        {guide.is_demo && <div className="absolute left-3 top-3"><DemoBadge /></div>}
        <div className="absolute bottom-3 right-3 rounded-full bg-background px-3 py-1 text-sm font-semibold">
          Bs {Number(guide.price_per_hour).toFixed(0)}/h
        </div>
      </div>
      <div className="space-y-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-lg font-semibold">{guide.display_name}</h3>
          <Stars value={Number(guide.rating_avg)} count={guide.rating_count} />
        </div>
        <p className="flex items-center gap-1 text-sm text-muted-foreground">
          <MapPin className="size-4" /> {guide.city}, {guide.country}
        </p>
        <p className="flex items-center gap-1 text-sm text-muted-foreground">
          <Languages className="size-4" /> {guide.languages.join(" · ")}
        </p>
        <div className="flex flex-wrap gap-1 pt-1">
          {guide.specialties.map((s) => (
            <Badge key={s} variant="secondary">{s}</Badge>
          ))}
        </div>
      </div>
    </Link>
  );
}
