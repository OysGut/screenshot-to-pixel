import { useState } from "react";
import { Check, CheckCircle2, ChevronsUpDown, Lock } from "lucide-react";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  AKTØR,
  STATUS,
  TYPE_FARESONE,
  TYPE_RUTE,
  TYPE_TILTAKSLOKASJON,
  finnKodeverdi,
} from "@/data/codelists";
import { hendelsestype } from "@/lib/situasjonsbilde";
import type { Scenario, TypeTiltakslokasjon } from "@/types/geografiskeHendelser";
import { geometritypeFor, tiltaksmangler, utkastMedType } from "@/utils/registrering";
import { tiltaksrestriksjoner } from "@/utils/schemaValidation";
import { SchemaSymbol, tiltaksnøkkel } from "@/utils/symbolMapper";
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

const GEOMETRINAVN = {
  punkt: "punkt",
  linje: "linje (klikk to eller flere punkter)",
  flate: "flate (ett klikk gir ca. 150 m radius)",
};

function Typevelger({
  verdi,
  onVelg,
}: {
  verdi: TypeTiltakslokasjon | "";
  onVelg: (type: TypeTiltakslokasjon) => void;
}) {
  const [åpen, setÅpen] = useState(false);
  const valgt = verdi ? finnKodeverdi(TYPE_TILTAKSLOKASJON, verdi) : undefined;
  return (
    <Popover open={åpen} onOpenChange={setÅpen}>
      <PopoverTrigger asChild>
        <button
          id="tiltak-type"
          type="button"
          role="combobox"
          aria-expanded={åpen}
          className={`${INNDATA} flex items-center gap-2 text-left`}
        >
          {verdi && <SchemaSymbol {...tiltaksnøkkel({ type: verdi })} size={22} />}
          <span className={`min-w-0 flex-1 truncate ${valgt ? "" : "text-muted-foreground"}`}>
            {valgt ? `${valgt.etikett} (${valgt.kode})` : "Velg blant 36 tiltakstyper …"}
          </span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[440px] p-0">
        <Command>
          <CommandInput placeholder="Søk i TypeTiltakslokasjon …" />
          <CommandList>
            <CommandEmpty>Ingen tiltakstyper passer søket.</CommandEmpty>
            <CommandGroup>
              {TYPE_TILTAKSLOKASJON.verdier.map((v) => (
                <CommandItem
                  key={v.kode}
                  value={`${v.etikett} ${v.kode}`}
                  onSelect={() => {
                    onVelg(v.kode);
                    setÅpen(false);
                  }}
                  className="gap-2"
                >
                  <SchemaSymbol {...tiltaksnøkkel({ type: v.kode })} size={24} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold">{v.etikett}</span>
                    <span className="block truncate font-mono text-[10.5px] text-muted-foreground">
                      {v.kode}
                    </span>
                  </span>
                  {v.kode === verdi && <Check className="size-4 text-primary" aria-hidden />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function Restriksjonsrad({
  attributt,
  regel,
  aktiv,
  oppfylt,
}: {
  attributt: string;
  regel: string;
  aktiv: boolean;
  oppfylt: boolean;
}) {
  return (
    <li className="flex items-start gap-2 py-1.5">
      {aktiv ? (
        <CheckCircle2 className="mt-px size-4 shrink-0 text-etat-helse" aria-hidden />
      ) : (
        <Lock className="mt-px size-4 shrink-0 text-muted-foreground" aria-hidden />
      )}
      <div className="min-w-0 flex-1">
        <p className="text-[12px] text-foreground">
          <code className="font-mono font-semibold">{attributt}</code>{" "}
          <span className="text-muted-foreground">– {regel}</span>
        </p>
        <p
          className={`text-[11px] font-semibold ${aktiv ? "text-etat-helse" : "text-muted-foreground"}`}
        >
          {aktiv
            ? `Aktiv for valgt type${oppfylt ? "" : " – verdi mangler"}`
            : "Ikke tillatt for valgt type – skjult iht. restriksjon"}
        </p>
      </div>
    </li>
  );
}

export function Tiltaksskjema({ reg, scenario }: { reg: Registrering; scenario: Scenario }) {
  const utkast = reg.tiltak;
  const sett = reg.setTiltak;
  const tillatt = tiltaksrestriksjoner(utkast.type);
  const geometritype = geometritypeFor(utkast.type);

  return (
    <div className="space-y-5">
      <Seksjon tittel="Tiltakslokasjon">
        <Felt
          id="tiltak-hendelse"
          navn="Tilknyttet hendelse"
          attributt="hendelseId"
          påkrevd
          hjelp="Komposisjon: Et tiltak kan ikke eksistere uten en hendelse"
        >
          <select
            id="tiltak-hendelse"
            value={utkast.hendelseId}
            onChange={(e) => sett({ ...utkast, hendelseId: e.target.value })}
            className={INNDATA}
          >
            {scenario.hendelser.map((h) => (
              <option key={h.identifikasjon.lokalId} value={h.identifikasjon.lokalId}>
                {h.betegnelse ?? hendelsestype(h).undertype}
              </option>
            ))}
          </select>
        </Felt>

        <Felt id="tiltak-type" navn="Type tiltak" attributt="type" påkrevd>
          <Typevelger verdi={utkast.type} onVelg={(type) => sett(utkastMedType(utkast, type))} />
          {utkast.type && (
            <div className="mt-2 flex items-start gap-3 rounded-sm border border-border bg-card px-3 py-2">
              <SchemaSymbol {...tiltaksnøkkel({ type: utkast.type })} size={40} />
              <div className="min-w-0 text-[12px]">
                <p className="font-semibold text-foreground">
                  {finnKodeverdi(TYPE_TILTAKSLOKASJON, utkast.type)?.etikett}{" "}
                  <code className="font-mono font-normal text-muted-foreground">{utkast.type}</code>
                </p>
                <p className="text-muted-foreground">
                  {definisjon(TYPE_TILTAKSLOKASJON, utkast.type)}
                </p>
                <p className="mt-0.5 text-muted-foreground">
                  Registreres som {GEOMETRINAVN[geometritype]}.
                </p>
              </div>
            </div>
          )}
        </Felt>

        <div className="grid grid-cols-3 gap-3">
          <Felt id="tiltak-aktør" navn="Aktør" attributt="aktør" påkrevd>
            <Kodevalg
              id="tiltak-aktør"
              liste={AKTØR}
              verdi={utkast.aktør}
              onVelg={(aktør) => sett({ ...utkast, aktør })}
            />
          </Felt>
          <Felt id="tiltak-status" navn="Status" attributt="status" påkrevd>
            <Kodevalg
              id="tiltak-status"
              liste={STATUS}
              verdi={utkast.status}
              onVelg={(status) => sett({ ...utkast, status })}
            />
          </Felt>
          <Felt
            id="tiltak-prioritet"
            navn="Prioritet"
            attributt="prioritetTiltak"
            påkrevd
            hjelp="Heltall, 1 er høyest."
          >
            <input
              id="tiltak-prioritet"
              type="number"
              min={1}
              max={10}
              step={1}
              value={Number.isNaN(utkast.prioritetTiltak) ? "" : utkast.prioritetTiltak}
              onChange={(e) => sett({ ...utkast, prioritetTiltak: e.target.valueAsNumber })}
              className={INNDATA}
            />
          </Felt>
        </div>
      </Seksjon>

      {(tillatt.typeFaresone || tillatt.typeRute || tillatt.bevarÅsted) && (
        <Seksjon tittel="Betingede egenskaper for valgt type">
          <div className="grid grid-cols-2 gap-3">
            {tillatt.typeFaresone && (
              <Felt
                id="tiltak-faresone"
                navn="Type faresone"
                attributt="typeFaresone"
                påkrevd
                hjelp={utkast.typeFaresone && definisjon(TYPE_FARESONE, utkast.typeFaresone)}
              >
                <Kodevalg
                  id="tiltak-faresone"
                  liste={TYPE_FARESONE}
                  verdi={utkast.typeFaresone ?? ""}
                  tom="Velg sone …"
                  feil={!utkast.typeFaresone}
                  onVelg={(typeFaresone) => sett({ ...utkast, typeFaresone })}
                />
              </Felt>
            )}
            {tillatt.typeRute && (
              <Felt
                id="tiltak-rute"
                navn="Type rute"
                attributt="typeRute"
                påkrevd
                hjelp={utkast.typeRute && definisjon(TYPE_RUTE, utkast.typeRute)}
              >
                <Kodevalg
                  id="tiltak-rute"
                  liste={TYPE_RUTE}
                  verdi={utkast.typeRute ?? ""}
                  tom="Velg kjøreretning …"
                  feil={!utkast.typeRute}
                  onVelg={(typeRute) => sett({ ...utkast, typeRute })}
                />
              </Felt>
            )}
            {tillatt.bevarÅsted && (
              <label className="flex items-start gap-2 self-end rounded-sm border border-border bg-card px-3 py-2 text-[13px] text-foreground">
                <input
                  type="checkbox"
                  checked={utkast.bevarÅsted ?? false}
                  onChange={(e) => sett({ ...utkast, bevarÅsted: e.target.checked })}
                  className="mt-0.5 size-4 accent-(--primary)"
                />
                <span>
                  Bevar åsted{" "}
                  <code className="font-mono text-[10.5px] text-muted-foreground">bevarÅsted</code>
                  <span className="block text-[11px] text-muted-foreground">
                    Spor i området skal bevares.
                  </span>
                </span>
              </label>
            )}
          </div>
        </Seksjon>
      )}

      <Seksjon tittel="Posisjon og kommentar">
        <Posisjonsfelt
          navn="Posisjon"
          attributt="posisjon"
          påkrevd
          geometri={utkast.posisjon}
          deaktivert={!utkast.type}
          {...(utkast.type
            ? {}
            : {
                merknad:
                  "Velg type tiltak først. Typen avgjør om posisjonen er punkt, linje eller flate.",
              })}
          onVelg={() => reg.startPlassering("tiltak")}
        />
        <Felt id="tiltak-kommentar" navn="Kommentar" attributt="kommentar">
          <textarea
            id="tiltak-kommentar"
            rows={2}
            value={utkast.kommentar}
            onChange={(e) => sett({ ...utkast, kommentar: e.target.value })}
            className={INNDATA}
          />
        </Felt>
      </Seksjon>

      <section
        aria-label="Live skjemavalidering"
        className="rounded-sm border border-border bg-card px-3 py-2"
      >
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          Live skjemavalidering · restriksjoner på Tiltakslokasjon
        </h3>
        <ul className="mt-1 divide-y divide-border">
          <Restriksjonsrad
            attributt="typeFaresone"
            regel="kun når type er faresone"
            aktiv={tillatt.typeFaresone}
            oppfylt={utkast.typeFaresone !== undefined}
          />
          <Restriksjonsrad
            attributt="typeRute"
            regel="kun når type er kjørerute eller sikkerRute"
            aktiv={tillatt.typeRute}
            oppfylt={utkast.typeRute !== undefined}
          />
          <Restriksjonsrad
            attributt="bevarÅsted"
            regel="kun når type er avsperring, arbeidsområde, sikring, faresone eller søketeigsone"
            aktiv={tillatt.bevarÅsted}
            oppfylt
          />
        </ul>
      </section>

      <Lagrefelt
        mangler={tiltaksmangler(utkast)}
        knapp="Lagre tiltakslokasjon"
        onLagre={reg.lagreTiltak}
      />
    </div>
  );
}
