import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Scenario } from "@/types/geografiskeHendelser";
import { Hendelsesskjema } from "./Hendelsesskjema";
import { Observasjonsskjema } from "./Observasjonsskjema";
import { Tiltaksskjema } from "./Tiltaksskjema";
import type { Registrering, Registreringsfane } from "./useRegistrering";

const FANER: readonly { id: Registreringsfane; navn: string }[] = [
  { id: "tiltak", navn: "Ny Tiltakslokasjon" },
  { id: "observasjon", navn: "Ny Observasjon" },
  { id: "hendelse", navn: "Ny Hendelse" },
];

export function Registreringsdialog({ reg, scenario }: { reg: Registrering; scenario: Scenario }) {
  return (
    <Dialog open={reg.åpen} onOpenChange={(åpen) => (åpen ? reg.åpne() : reg.lukk())}>
      <DialogContent className="flex max-h-[90vh] max-w-3xl flex-col gap-0 p-0">
        <DialogHeader className="border-b border-border px-5 py-4">
          <DialogTitle>Registrer</DialogTitle>
          <DialogDescription>
            Opprett nye objekter rett i kartet. Restriksjonene i applikasjonsskjemaet håndheves mens
            du fyller ut.
          </DialogDescription>
        </DialogHeader>
        <Tabs
          value={reg.fane}
          onValueChange={(fane) => reg.setFane(fane as Registreringsfane)}
          className="flex min-h-0 flex-1 flex-col"
        >
          <TabsList className="mx-5 mt-3 grid shrink-0 grid-cols-3">
            {FANER.map((fane) => (
              <TabsTrigger key={fane.id} value={fane.id}>
                {fane.navn}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            <TabsContent value="tiltak" className="mt-0">
              <Tiltaksskjema reg={reg} scenario={scenario} />
            </TabsContent>
            <TabsContent value="observasjon" className="mt-0">
              <Observasjonsskjema reg={reg} scenario={scenario} />
            </TabsContent>
            <TabsContent value="hendelse" className="mt-0">
              <Hendelsesskjema reg={reg} />
            </TabsContent>
          </div>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
