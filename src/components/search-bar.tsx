import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LANGUAGES } from "@/lib/guides";

export function SearchBar() {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [idioma, setIdioma] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        navigate({ to: "/guias", search: { q: q || undefined, idioma: idioma || undefined } });
      }}
      className="grid gap-2 rounded-2xl bg-card p-2 shadow-soft sm:grid-cols-[1fr_180px_auto]"
    >
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="¿A dónde vas? Ej. Uyuni, La Paz" className="h-12 border-0 bg-muted text-base" maxLength={80} />
      <select value={idioma} onChange={(e) => setIdioma(e.target.value)} className="h-12 rounded-md bg-muted px-3 text-base" aria-label="Idioma">
        <option value="">Cualquier idioma</option>
        {LANGUAGES.map((l) => <option key={l}>{l}</option>)}
      </select>
      <Button type="submit" variant="warm" className="h-12 px-6 text-base">
        <Search /> Buscar guía
      </Button>
    </form>
  );
}
