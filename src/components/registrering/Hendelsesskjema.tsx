import { Kodetekst } from "@/components/situasjon/Skjemamerknader";
import { ÅPNE_KODELISTER } from "@/lib/dummy";
import { HOVEDAKTØR, KOMPLEKSITET, PRIORITET_HENDELSE } from "@/data/codelists";
import {
  HENDELSESKLASSER,
  RESTRIKSJON_ANNEN_HENDELSE,
  UNDERTYPE,
  beskrivelseMangler,
  hendelsesmangler,
  utkastMedKlasse,
  type Hendelsesklasse,
} from "@/utils/registrering";
import type { Registrering } from "./useRegistrering";
import {
  Felt,
  INNDATA,
  Kodevalg,
  Lagrefelt,
  Posisjonsfelt,
  Seksjon,
  definisjon,
} from "./Skjemadeler";

const LOKALITETSFORSLAG = [
  "skog (dummy)",
  "jernbane (dummy)",
  "vei (dummy)",
  "tunnel (dummy)",
  "bebyggelse (dummy)",
  "bygning (dummy)",
  "vassdrag (dummy)",
  "fjell (dummy)",
  "sjø (dummy)",
  "militærtOmråde (dummy)",
];

export function Hendelsesskjema({ reg }: { reg: Registrering }) {
  const utkast = reg.hendelse;
  const sett = reg.setHendelse;
  const undertype = UNDERTYPE[utkast.klasse];
  const manglerBeskrivelse = beskrivelseMangler(utkast);

  return (
    <div className="space-y-5">
      <Seksjon tittel="Hendelse">
        <div className="grid grid-cols-2 gap-3">
          <Felt id="hendelse-klasse" navn="Hendelsesklasse" attributt="Hendelse (subtype)" påkrevd>
            <select
              id="hendelse-klasse"
              value={utkast.klasse}
              onChange={(e) => sett(utkastMedKlasse(utkast, e.target.value as Hendelsesklasse))}
              className={INNDATA}
            >
              {HENDELSESKLASSER.map((klasse) => (
                <option key={klasse} value={klasse}>
                  {klasse}
                </option>
              ))}
            </select>
          </Felt>
          {undertype ? (
            <Felt
              id="hendelse-undertype"
              navn="Underkategori"
              attributt={undertype.attributt}
              påkrevd
              hjelp={utkast.undertype && definisjon(undertype.liste, utkast.undertype)}
            >
              <Kodevalg
                id="hendelse-undertype"
                liste={undertype.liste}
                verdi={utkast.undertype}
                tom={`Velg blant ${undertype.liste.verdier.length} verdier i ${undertype.liste.navn} …`}
                onVelg={(kode) => sett({ ...utkast, undertype: kode })}
              />
            </Felt>
          ) : (
            <p className="self-end rounded-sm border border-border bg-card px-3 py-2 text-[12px] text-muted-foreground">
              <code className="font-mono text-foreground">AnnenHendelse</code> har ingen
              underkategori. Hendelsen forklares i stedet i{" "}
              <code className="font-mono text-foreground">beskrivelse</code>, som er påkrevd.
            </p>
          )}
        </div>

        <Felt id="hendelse-betegnelse" navn="Betegnelse" attributt="betegnelse">
          <input
            id="hendelse-betegnelse"
            type="text"
            value={utkast.betegnelse}
            onChange={(e) => sett({ ...utkast, betegnelse: e.target.value })}
            className={INNDATA}
          />
        </Felt>

        <div className="grid grid-cols-2 gap-3">
          <Felt id="hendelse-opphavsaktør" navn="Opphavsaktør" attributt="opphavsaktør" påkrevd>
            <Kodevalg
              id="hendelse-opphavsaktør"
              liste={HOVEDAKTØR}
              verdi={utkast.opphavsaktør}
              onVelg={(opphavsaktør) => sett({ ...utkast, opphavsaktør })}
            />
          </Felt>
          <Felt
            id="hendelse-lokalitetstype"
            navn="Lokalitetstype"
            attributt="lokalitetstype"
            påkrevd
            hjelp={<Kodetekst tekst={ÅPNE_KODELISTER.Lokalitetstype} />}
          >
            <input
              id="hendelse-lokalitetstype"
              type="text"
              list="lokalitetsforslag"
              value={utkast.lokalitetstype}
              onChange={(e) => sett({ ...utkast, lokalitetstype: e.target.value })}
              className={INNDATA}
            />
            <datalist id="lokalitetsforslag">
              {LOKALITETSFORSLAG.map((forslag) => (
                <option key={forslag} value={forslag} />
              ))}
            </datalist>
          </Felt>
          <Felt
            id="hendelse-prioritet"
            navn="Prioritet for opphavsaktøren"
            attributt="aktørPerspektiv.prioritet"
            påkrevd
            hjelp="/prioritet utledes fra aktørperspektivene."
          >
            <Kodevalg
              id="hendelse-prioritet"
              liste={PRIORITET_HENDELSE}
              verdi={utkast.prioritet}
              onVelg={(prioritet) => sett({ ...utkast, prioritet })}
            />
          </Felt>
          <Felt
            id="hendelse-kompleksitet"
            navn="Kompleksitet for opphavsaktøren"
            attributt="aktørPerspektiv.kompleksitet"
            hjelp="/kompleksitet utledes fra aktørperspektivene."
          >
            <Kodevalg
              id="hendelse-kompleksitet"
              liste={KOMPLEKSITET}
              verdi={utkast.kompleksitet}
              onVelg={(kompleksitet) => sett({ ...utkast, kompleksitet })}
            />
          </Felt>
        </div>

        <label className="flex items-start gap-2 rounded-sm border border-border bg-card px-3 py-2 text-[13px] text-foreground">
          <input
            type="checkbox"
            checked={utkast.øvelse}
            onChange={(e) => sett({ ...utkast, øvelse: e.target.checked })}
            className="mt-0.5 size-4 accent-(--primary)"
          />
          <span>
            Marker som ØVELSE (utløser gul/svart varslingsbanner){" "}
            <code className="font-mono text-[10.5px] text-muted-foreground">øvelse</code>
          </span>
        </label>

        <Felt
          id="hendelse-beskrivelse"
          navn="Beskrivelse"
          attributt="beskrivelse"
          påkrevd={utkast.klasse === "AnnenHendelse"}
          feil={manglerBeskrivelse && RESTRIKSJON_ANNEN_HENDELSE}
          {...(utkast.klasse === "AnnenHendelse"
            ? {}
            : { hjelp: "Valgfri for denne hendelsesklassen." })}
        >
          <textarea
            id="hendelse-beskrivelse"
            rows={2}
            value={utkast.beskrivelse}
            aria-invalid={manglerBeskrivelse || undefined}
            onChange={(e) => sett({ ...utkast, beskrivelse: e.target.value })}
            className={`${INNDATA} ${manglerBeskrivelse ? "border-prio-hoy" : ""}`}
          />
        </Felt>
      </Seksjon>

      <Seksjon tittel="Posisjon">
        <Posisjonsfelt
          navn="Punkt"
          attributt="punkt"
          påkrevd
          geometri={utkast.punkt}
          onVelg={() => reg.startPlassering("punkt")}
        />
      </Seksjon>

      <Lagrefelt
        mangler={hendelsesmangler(utkast)}
        knapp="Lagre hendelse"
        onLagre={reg.lagreHendelse}
      />
    </div>
  );
}
