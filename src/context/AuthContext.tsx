import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { supabase } from "@/integrations/supabase/client";
import { norskAuthFeil } from "@/lib/authfeil";

export interface Bruker {
  id: string;
  epost: string;
}

export type Registreringssvar =
  { ok: true; måBekrefte: boolean } | { ok: false; feil: string };

interface AuthValue {
  /** Økten er lest fra nettleseren, så «ikke innlogget» er et sikkert svar. */
  klar: boolean;
  bruker: Bruker | null;
  /** Styrer bare hva som vises. Databasen avgjør selv hvem som får skrive. */
  erAdmin: boolean;
  /** Returnerer feilteksten, eller null når innloggingen lyktes. */
  loggInn: (epost: string, passord: string) => Promise<string | null>;
  registrer: (epost: string, passord: string) => Promise<Registreringssvar>;
  loggUt: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

/** Innlogging og rolle. Kartløsningen selv krever aldri innlogging. */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [bruker, setBruker] = useState<Bruker | null>(null);
  const [klar, setKlar] = useState(false);
  const [adminFor, setAdminFor] = useState<string | null>(null);

  useEffect(() => {
    const sett = (ny: { id: string; email?: string | undefined } | undefined) => {
      setBruker((forrige) => {
        if (!ny) return null;
        const epost = ny.email ?? "";
        return forrige?.id === ny.id && forrige.epost === epost ? forrige : { id: ny.id, epost };
      });
      setKlar(true);
    };
    const { data } = supabase.auth.onAuthStateChange((_hendelse, økt) => sett(økt?.user));
    void supabase.auth.getSession().then(({ data: svar }) => sett(svar.session?.user));
    return () => data.subscription.unsubscribe();
  }, []);

  const brukerId = bruker?.id ?? null;
  useEffect(() => {
    if (!brukerId) {
      setAdminFor(null);
      return;
    }
    let avbrutt = false;
    void supabase.rpc("has_role", { _user_id: brukerId, _role: "admin" }).then(({ data }) => {
      if (!avbrutt) setAdminFor(data === true ? brukerId : null);
    });
    return () => {
      avbrutt = true;
    };
  }, [brukerId]);

  const loggInn = useCallback(async (epost: string, passord: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: epost, password: passord });
    return error ? norskAuthFeil(error) : null;
  }, []);

  const registrer = useCallback(async (epost: string, passord: string): Promise<Registreringssvar> => {
    const { data, error } = await supabase.auth.signUp({
      email: epost,
      password: passord,
      options: { emailRedirectTo: window.location.origin },
    });
    if (error) return { ok: false, feil: norskAuthFeil(error) };
    /* En adresse som allerede er registrert gir en bruker uten identiteter, ikke en feil. */
    if (data.user && data.user.identities?.length === 0)
      return { ok: false, feil: norskAuthFeil({ code: "user_already_exists" }) };
    return { ok: true, måBekrefte: data.session === null };
  }, []);

  const loggUt = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  const verdi = useMemo<AuthValue>(
    () => ({
      klar,
      bruker,
      erAdmin: brukerId !== null && adminFor === brukerId,
      loggInn,
      registrer,
      loggUt,
    }),
    [klar, bruker, brukerId, adminFor, loggInn, registrer, loggUt],
  );

  return <AuthContext.Provider value={verdi}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const verdi = useContext(AuthContext);
  if (!verdi) throw new Error("useAuth må brukes inne i AuthProvider");
  return verdi;
}
