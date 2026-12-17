import { DummyText } from "@/components/DummyText";
import type { ReactNode } from "react";
import { Info, TriangleAlert } from "lucide-react";
import type { Register } from "@/lib/situasjonsbilde";
import type { Tilgjengelighetsendring } from "@/utils/schemaValidation";

/** Endringer en bruker kan gjøre på en ressurs. Alle går via scenarioet i ruten. */
export interface Ressurshandlinger {
  onTilgjengelighet: (ressursId: string, endring: Tilgjengelighetsendring) => void;
  onTilordne: (ressursId: string, hendelseId: string) => void;
  onFrigi: (ressursId: string) => void;
  onSynsfelt: (droneId: string) => void;
}

export function Lenke({
  id,
  register,
  onVelg,
  tittel,
}: {
  id: string;
  register: Register;
  onVelg: (id: string) => void;
  tittel?: string;
}) {
  const mål = register.get(id);
  if (!mål) return <code className="font-mono text-[11px] text-muted-foreground">{id}</code>;
  return (
    <button
      type="button"
      onClick={() => onVelg(id)}
      className="block w-full rounded-sm border border-border bg-card px-2 py-1 text-left hover:border-primary hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
    >
      <span className="block truncate text-xs font-semibold text-foreground">
        <DummyText truncate text={tittel ?? mål.tittel} />
      </span>
      <span className="block truncate font-mono text-[10px] text-muted-foreground">
        <DummyText
          truncate
          text={`${mål.klasse}${mål.undertittel && !tittel ? ` · ${mål.undertittel}` : ""}`}
        />
      </span>
    </button>
  );
}

export function Merknad({ children, fagmerknad }: { children: ReactNode; fagmerknad?: boolean }) {
  const Ikon = fagmerknad ? TriangleAlert : Info;
  return (
    <p
      className={`mb-4 flex gap-2 rounded-sm border px-3 py-2 text-xs leading-relaxed ${
        fagmerknad
          ? "border-varsel bg-varsel/10 text-foreground"
          : "border-border bg-card text-muted-foreground"
      }`}
    >
      <Ikon className={`mt-0.5 size-3.5 shrink-0 ${fagmerknad ? "text-varsel" : ""}`} aria-hidden />
      <span>{children}</span>
    </p>
  );
}

export function Tilleggstittel({ children }: { children: ReactNode }) {
  return (
    <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
      {children}
    </h3>
  );
}
