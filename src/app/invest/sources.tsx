import { Link, Text } from "@radix-ui/themes";

export interface Source {
  title: string;
  publisher?: string;
  url: string;
}

/**
 * Everything the page cites. Sources are numbered in the order they appear here,
 * so keep this in the order they're first cited on the page.
 * Cite one with <Cite id="negativeReturns" />.
 */
export const SOURCES = {
  negativeReturns: {
    title: "The reality of negative returns: knowledge is power",
    publisher: "Guidance Financial Services",
    url: "https://www.guidancefs.com.au/blog/the-reality-of-negative-returns-knowledge-is-power",
  },
  piaGhhf: {
    title: 'GHHF – The moderately leveraged ETF',
    publisher: 'Passive Investing Australia',
    url: 'https://passiveinvestingaustralia.com/ghhf/'
  },
  morningstarEtf: {
    title: 'The promise and perils of geared ETFs',
    publisher: 'Morningstar',
    url: 'https://www.morningstar.com.au/etfs/the-promise-and-perils-of-geared-etfs'
  }
} satisfies Record<string, Source>;

export type SourceId = keyof typeof SOURCES;

const ORDER = Object.keys(SOURCES) as SourceId[];

function number(id: SourceId) {
  return ORDER.indexOf(id) + 1;
}

/** A numbered superscript that links to the source in the list at the bottom of the page. */
export function Cite({ id }: { id: SourceId }) {
  const source: Source = SOURCES[id];
  return (
    <sup className="invest-cite">
      <Link href={`#source-${id}`} id={`cite-${id}`} title={source.title} aria-label={`Source ${number(id)}: ${source.title}`}>
        [{number(id)}]
      </Link>
    </sup>
  );
}

/** The numbered list of every source, each with a link back up to where it's cited. */
export function SourceList() {
  return (
    <ol className="invest-sources">
      {ORDER.map((id) => {
        const source: Source = SOURCES[id];
        return (
          <li key={id} id={`source-${id}`}>
            <Text size="2">
              <Link href={source.url} target="_blank" rel="noreferrer">
                {source.title}
              </Link>
              {source.publisher && <Text color="gray">, {source.publisher}</Text>}{" "}
              <Link href={`#cite-${id}`} color="gray" size="1" aria-label="Back to where this is cited">
                ↩
              </Link>
            </Text>
          </li>
        );
      })}
    </ol>
  );
}
