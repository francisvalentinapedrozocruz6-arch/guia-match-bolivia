import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Map, Backpack } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth, type Role } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/auth")({
  validateSearch: z.object({
    modo: z.enum(["ingreso", "registro"]).optional(),
    rol: z.enum(["tourist", "guide"]).optional(),
  }),
  head: () => ({
    meta: [
      { title: "Ingresar o registrarse — Guía Match" },
      { name: "description", content: "Crea tu cuenta de turista o de guía en Guía Match." },
      { property: "og:title", content: "Ingresar o registrarse — Guía Match" },
      { property: "og:description", content: "Crea tu cuenta de turista o de guía en Guía Match." },
    ],
  }),
  component: AuthPage,
});

const signUpSchema = z.object({
  full_name: z.string().trim().min(2, "Ingresa tu nombre").max(80),
  email: z.string().trim().email("Correo inválido").max(255),
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres").max(72),
});

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const { session } = useAuth();
  const [role, setRole] = useState<Role>(search.rol ?? "tourist");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (session) navigate({ to: "/panel" });
  }, [session, navigate]);

  const login = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: String(f.get("email")), password: String(f.get("password")) });
    setBusy(false);
    if (error) toast.error(error.message === "Invalid login credentials" ? "Correo o contraseña incorrectos" : error.message);
  };

  const register = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    const parsed = signUpSchema.safeParse(f);
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? "Datos inválidos"); return; }
    setBusy(true);
    const { error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: { emailRedirectTo: window.location.origin + "/panel", data: { full_name: parsed.data.full_name, role } },
    });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    setSent(true);
  };

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <h1 className="text-center text-3xl font-bold">Bienvenido a Guía Match</h1>
      <p className="mt-1 text-center text-muted-foreground">Tu destino, tu idioma, tu guía</p>
      <Tabs defaultValue={search.modo ?? "ingreso"} className="mt-6">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="ingreso">Iniciar sesión</TabsTrigger>
          <TabsTrigger value="registro">Crear cuenta</TabsTrigger>
        </TabsList>
        <TabsContent value="ingreso">
          <form onSubmit={login} className="space-y-3 rounded-2xl border bg-card p-5">
            <div><Label htmlFor="le">Correo</Label><Input id="le" name="email" type="email" required autoComplete="email" /></div>
            <div><Label htmlFor="lp">Contraseña</Label><Input id="lp" name="password" type="password" required autoComplete="current-password" /></div>
            <Button className="h-11 w-full" disabled={busy}>Ingresar</Button>
            <p className="text-center text-xs text-muted-foreground">Entrarás a tu panel de turista o de guía según tu cuenta.</p>
          </form>
        </TabsContent>
        <TabsContent value="registro">
          {sent ? (
            <div className="rounded-2xl border bg-card p-6 text-center">
              <h2 className="text-xl font-bold">Revisa tu correo</h2>
              <p className="mt-2 text-muted-foreground">Te enviamos un enlace para confirmar tu cuenta. Luego podrás iniciar sesión.</p>
            </div>
          ) : (
            <form onSubmit={register} className="space-y-3 rounded-2xl border bg-card p-5">
              <p className="text-sm font-medium">Quiero registrarme como</p>
              <div className="grid grid-cols-2 gap-2">
                {([["tourist", "Turista", Backpack], ["guide", "Guía", Map]] as const).map(([v, l, I]) => (
                  <button type="button" key={v} onClick={() => setRole(v)} aria-pressed={role === v}
                    className={`flex flex-col items-center gap-1 rounded-xl border-2 p-3 text-sm font-semibold transition ${role === v ? "border-primary bg-secondary" : "border-border"}`}>
                    <I className="size-5" /> {l}
                  </button>
                ))}
              </div>
              <div><Label htmlFor="n">Nombre completo</Label><Input id="n" name="full_name" required maxLength={80} autoComplete="name" /></div>
              <div><Label htmlFor="e">Correo</Label><Input id="e" name="email" type="email" required autoComplete="email" /></div>
              <div><Label htmlFor="p">Contraseña</Label><Input id="p" name="password" type="password" required minLength={8} autoComplete="new-password" /></div>
              <Button variant="warm" className="h-11 w-full" disabled={busy}>Crear cuenta de {role === "guide" ? "guía" : "turista"}</Button>
            </form>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
