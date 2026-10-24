import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type Role = "tourist" | "guide";
type AuthState = {
  session: Session | null;
  role: Role | null;
  fullName: string;
  loading: boolean;
};

const Ctx = createContext<AuthState>({ session: null, role: null, fullName: "", loading: true });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, role: null, fullName: "", loading: true });

  useEffect(() => {
    let active = true;
    const load = async (session: Session | null) => {
      if (!session) {
        if (active) setState({ session: null, role: null, fullName: "", loading: false });
        return;
      }
      const [{ data: roles }, { data: profile }] = await Promise.all([
        supabase.from("user_roles").select("role").eq("user_id", session.user.id),
        supabase.from("profiles").select("full_name").eq("id", session.user.id).maybeSingle(),
      ]);
      const role = (roles?.find((r) => r.role === "guide") ? "guide" : roles?.length ? "tourist" : null) as Role | null;
      if (active) setState({ session, role, fullName: profile?.full_name ?? "", loading: false });
    };
    supabase.auth.getSession().then(({ data }) => load(data.session));
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        setTimeout(() => load(session), 0);
      }
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
