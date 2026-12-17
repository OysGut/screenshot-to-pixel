import { Fragment } from "react";

import { DUMMYMERKE, dummydeler, erDummy, utenDummy } from "@/lib/dummy";

interface DummyTextProps {
  text: string;
  /** For steder der teksten klippes: teksten forkortes, mens merket alltid står igjen. */
  truncate?: boolean;
}

/** Viser en tekst som vanlig, med hvert `(dummy)`-merke nedtonet i fastbreddeskrift. */
export function DummyText({ text, truncate = false }: DummyTextProps) {
  if (!text.includes(DUMMYMERKE)) return <>{text}</>;
  if (truncate && erDummy(text))
    return (
      <span className="inline-flex max-w-full min-w-0 items-baseline gap-1 align-bottom">
        <span className="min-w-0 truncate">
          <DummyText text={utenDummy(text)} />
        </span>
        <span className="gh-dummy shrink-0">{DUMMYMERKE}</span>
      </span>
    );
  return (
    <>
      {dummydeler(text).map((del, i) =>
        del.dummy ? (
          <span key={i} className="gh-dummy">
            {del.tekst}
          </span>
        ) : (
          <Fragment key={i}>{del.tekst}</Fragment>
        ),
      )}
    </>
  );
}
