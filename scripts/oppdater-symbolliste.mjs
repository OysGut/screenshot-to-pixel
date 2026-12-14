// Skriver src/data/symbolfiler.ts på nytt fra innholdet i public/symbols.
// Kjør «bun scripts/oppdater-symbolliste.mjs» etter at SVG-filer er lagt til eller fjernet.
import { readdirSync, writeFileSync } from "node:fs";

const filer = readdirSync("public/symbols")
  .filter((fil) => fil.toLowerCase().endsWith(".svg"))
  .map((fil) => fil.normalize("NFC"))
  .sort((a, b) => a.localeCompare(b, "nb"));

const innhold = `/**
 * Alle SVG-filer i public/symbols. Generert av scripts/oppdater-symbolliste.mjs – ikke rediger for hånd.
 * src/test/symbolMapper.test.ts feiler hvis listen ikke stemmer med mappen.
 */
export const SYMBOLFILER: readonly string[] = [
${filer.map((fil) => `  ${JSON.stringify(fil)},`).join("\n")}
];
`;

writeFileSync("src/data/symbolfiler.ts", innhold);
console.log(`${filer.length} SVG-filer skrevet til src/data/symbolfiler.ts`);
