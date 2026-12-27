import type { Metadata } from "next";
import type { ReactNode } from "react";
import {
  Badge,
  Box,
  Container,
  Flex,
  Heading,
  Link,
  Table,
  Text,
} from "@radix-ui/themes";

import { InfoPopover } from "@/components/InfoPopover";
import { PassageLink } from "@/components/PassageLink";
import { snapshots } from "./data/outputs";
import { Cite, SourceList } from "./sources";
import { ConcessionalTable } from "./ConcessionalTable";
import { FundMixTable } from "./FundMixTable";
import { GearingTable } from "./GearingTable";
import type {
  Category,
  CategorySummary,
  Holding,
  RegionSlice,
  Snapshot,
} from "./data/types";
import "./invest.css";

export const metadata: Metadata = {
  title: "Investments",
  description: "My investment portfolio and thesis",
};

const ORDER: Category[] = ["brokerage", "super", "rsu", "cash"];

function formatDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function pct(n: number | null) {
  return n === null ? "—" : `${n.toFixed(2)}%`;
}

function Swatch({ className }: { className: string }) {
  return <span className={`invest-swatch ${className}`} aria-hidden />;
}

// ---------------------------------------------------------------------------
// The numbers

interface Segment {
  key: string;
  className: string;
  label: string;
  pct: number;
  detail?: string;
}

/** One whole split into parts, with a legend that carries every figure. */
function SegmentedBar({
  label,
  segments,
}: {
  label: string;
  segments: Segment[];
}) {
  return (
    <Flex direction="column" gap="2">
      <div
        className="invest-bar"
        role="img"
        aria-label={`${label}: ${segments.map((s) => `${s.label} ${pct(s.pct)}`).join(", ")}`}
      >
        {segments.map((s) => (
          <div
            key={s.key}
            className={`invest-segment ${s.className}`}
            style={{ flexGrow: s.pct }}
            title={`${s.label}: ${pct(s.pct)}`}
          />
        ))}
      </div>
      <Flex gapX="5" gapY="2" wrap="wrap">
        {segments.map((s) => (
          <Flex key={s.key} align="center" gap="2">
            <Swatch className={s.className} />
            <Text size="2">
              {s.label} <Text weight="bold">{pct(s.pct)}</Text>
              {s.detail && (
                <Text size="1" color="gray">
                  {" "}
                  · {s.detail}
                </Text>
              )}
            </Text>
          </Flex>
        ))}
      </Flex>
    </Flex>
  );
}

function categorySegments(categories: CategorySummary[]): Segment[] {
  return categories.map((c) => ({
    key: c.category,
    className: `invest-${c.category}`,
    label: c.label,
    pct: c.pctOfTotal,
    detail: c.access,
  }));
}

function regionSegments(slices: RegionSlice[]): Segment[] {
  return slices.map((s) => ({
    key: s.region,
    className: `invest-region-${s.region}`,
    label: s.label,
    pct: s.pct,
  }));
}

function HoldingsTable({ snapshot }: { snapshot: Snapshot }) {
  return (
    <Table.Root variant="surface" size="1">
      <Table.Header>
        <Table.Row>
          <Table.ColumnHeaderCell>Holding</Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell
            justify="end"
            style={{ whiteSpace: "nowrap" }}
          >
            Of total
          </Table.ColumnHeaderCell>
          <Table.ColumnHeaderCell
            justify="end"
            style={{ whiteSpace: "nowrap" }}
          >
            Of owned
          </Table.ColumnHeaderCell>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {ORDER.flatMap((category) => {
          const summary = snapshot.categories.find(
            (c) => c.category === category,
          );
          const rows = snapshot.holdings.filter((h) => h.category === category);
          if (!summary || rows.length === 0) return [];
          return [
            <Table.Row key={category} className="invest-group-row">
              <Table.RowHeaderCell>
                <Flex align="center" gap="2" wrap="wrap">
                  <Swatch className={`invest-${category}`} />
                  <Text weight="bold">{summary.label}</Text>
                  <Badge
                    color={summary.access === "Liquid" ? "green" : "gray"}
                    variant="soft"
                    radius="full"
                  >
                    {summary.access}
                  </Badge>
                </Flex>
              </Table.RowHeaderCell>
              <Table.Cell justify="end">
                <Text weight="bold">{pct(summary.pctOfTotal)}</Text>
              </Table.Cell>
              <Table.Cell justify="end">
                <Text weight="bold">{pct(summary.pctOfOwned)}</Text>
              </Table.Cell>
            </Table.Row>,
            ...rows.map((h) => <HoldingRow key={h.id} holding={h} />),
          ];
        })}
      </Table.Body>
    </Table.Root>
  );
}

/** Notes shown in an ⓘ popover next to a platform's name in the holdings table. */
const PLATFORM_NOTES: Record<string, string> = {
  "Aware Super":
    "Regulations regarding the transfer of New Zealand KiwiSaver funds to Australia mean a small, fixed amount of my super is with Aware",
};

function HoldingRow({ holding: h }: { holding: Holding }) {
  const note = PLATFORM_NOTES[h.platform];
  return (
    <Table.Row>
      <Table.Cell>
        <Box pl="5">
          <Text as="div">{h.name}</Text>
          <Flex align="center" gap="1">
            <Text size="1" color="gray">
              {[h.ticker?.replace(":", " · "), h.platform]
                .filter(Boolean)
                .join(" — ")}
            </Text>
            {note && (
              <InfoPopover label={`About ${h.platform}`}>{note}</InfoPopover>
            )}
          </Flex>
        </Box>
      </Table.Cell>
      <Table.Cell justify="end">{pct(h.pctOfTotal)}</Table.Cell>
      <Table.Cell justify="end">
        <Text color={h.pctOfOwned === null ? "gray" : undefined}>
          {pct(h.pctOfOwned)}
        </Text>
      </Table.Cell>
    </Table.Row>
  );
}

function TheNumbers({ snapshot }: { snapshot: Snapshot }) {
  const regions = snapshot.brokerageRegions;
  return (
    <Flex direction="column" gap="5">
      <Flex direction="column" gap="2">
        <Text size="2" weight="medium">
          All assets
        </Text>
        <SegmentedBar
          label="All assets"
          segments={categorySegments(snapshot.categories)}
        />
      </Flex>

      {regions && (
        <Flex direction="column" gap="2">
          <Text size="2" weight="medium">
            Brokerage by region
          </Text>
          <SegmentedBar
            label="Brokerage by region"
            segments={regionSegments(regions.slices)}
          />
        </Flex>
      )}

      <details className="invest-details">
        <summary>
          <Text size="2" weight="medium">
            All holdings
          </Text>
        </summary>
        <Box pt="3">
          <HoldingsTable snapshot={snapshot} />
        </Box>
      </details>
    </Flex>
  );
}

function EarlierUpdates({ older }: { older: Snapshot[] }) {
  return (
    <>
      {older.map((s) => (
        <Flex key={s.date} direction="column" gap="2">
          <Text size="2" weight="medium">
            {formatDate(s.date)}
          </Text>
          <SegmentedBar
            label={`All assets, ${formatDate(s.date)}`}
            segments={categorySegments(s.categories)}
          />
        </Flex>
      ))}
    </>
  );
}

// ---------------------------------------------------------------------------
// Outline: drives both the table of contents and the sections, so they can't drift apart.
// Write commentary in each entry's `body`. Wrap each paragraph in <p>...</p> for a paragraph break;
// <br /> still works for a line break inside a paragraph.

interface Entry {
  id: string;
  title: string;
  body?: ReactNode;
  /** Charts, tables and lists: shown in the UI font instead of the prose style. */
  data?: boolean;
  children?: Entry[];
}

function outline(latest: Snapshot | undefined, older: Snapshot[]): Entry[] {
  return [
    {
      id: "numbers",
      title: "The numbers",
      data: true,
      body: latest ? (
        <TheNumbers snapshot={latest} />
      ) : (
        <Text color="gray">No updates yet.</Text>
      ),
    },
    {
      id: "thesis",
      title: "Thesis",
      children: [
        {
          id: "principles",
          title: "Principles",
          body: (
            <>
              <p>
                I think it's good to know why you're investing, and understand
                what your goals and values are, that can help you build
                confidence in your portfolio. Here's mine.
              </p>
            </>
          ),
          children: [
            {
              id: "long-time-horizon",
              title: "(Very) Long time horizon",
              body: (
                <>
                  <p>
                    I'm{" "}
                    {Math.floor(
                      (new Date() - new Date("2003-10-21").getTime()) /
                        3.15576e10,
                    )}
                    . That's relatively young in terms of life expectancy
                    (although, given how stupid I can be, maybe it will be
                    shorter than I expect). As such I want to invest for the
                    long term.
                  </p>
                  <p>
                    Perhaps this is too personal for here, but I am also
                    concerned about the growing state of inequality in the
                    world. While I want to see change, I know that the chances
                    of one person (me) making that is low. So, knowing that, and
                    hoping for change, I still want to prepare myself and my
                    family for the consequences of that and make sure that they
                    can live comfortably long after I am gone.
                  </p>
                </>
              ),
            },
            {
              id: "risk-on",
              title: "Risk-on, eyes wide open",
              body: (
                <>
                  <p>
                    I like risk. I am happy accepting negative returns in the
                    short term and from time to time, if it means a higher
                    chance of elevated long term returns. Most people aren't
                    <Cite id="negativeReturns" />.
                  </p>
                  <p>
                    There is plenty of time for me to play it safe in my old
                    age. But not now.
                  </p>
                  <p>
                    Also it's important to mention that I am blessed by God with
                    a job that (a) I love, and (b) can support me even if my
                    investments lost all of their value.
                  </p>
                </>
              ),
            },
            {
              id: "family-mindset",
              title: "Family mindset",
              body: (
                <>
                  <p>
                    At some point in my life I'd like to settle down in
                    Australia or another friendly and safe country. For that
                    it's generally preferred to own a property. To get one of
                    those, you usually need a deposit. As such my primary
                    investing goal at the moment is saving for a deposit to be
                    used at some point in the next 5&mdash;10 years.
                  </p>
                </>
              ),
            },
            {
              id: "simple-explainable",
              title: "Simple, explainable, open to change",
              body: (
                <>
                  <p>
                    I think people like Warren Buffet have generally proved that
                    you don't need some complex setup with a billion advisors
                    and complicated financial instruments to make money.
                  </p>
                  <p>
                    I need to be able to reason with my financial plan in steps
                    that make sense to me. As I age, grow, and my life
                    circumstances change, I need to able to reason with my plan
                    and make changes to match.
                  </p>
                </>
              ),
            },
          ],
        },
      ],
    },
    {
      id: "index-funds",
      title: "Index funds",
      body: (
        <>
          <p>
            The centrepiece of my investment strategy is index funds/ETFs. Most
            young people use these, and you'll see them recommended all over the
            Internet and in professional financial advice.
          </p>
        </>
      ),
      children: [
        {
          id: "index-funds-risk",
          title: "Structural and lateral risk",
          body: <></>,
        },
      ],
    },
    {
      id: "gearing",
      title: "Gearing (leverage)",
      body: (
        <>
          <p>Gearing is where my strategy differs from most.</p>
          <p>
            All of my main investments (including Superannuation) are moderately
            geared. The frontrunners of the show,{" "}
            <Link
              href="https://www.betashares.com.au/fund/diversified-all-growth-geared-etf/"
              target="_blank"
              rel="noreferrer"
            >
              GHHF
            </Link>{" "}
            and{" "}
            <Link
              href="https://www.betashares.com.au/fund/global-shares-geared-etf/"
              target="_blank"
              rel="noreferrer"
            >
              GGBL
            </Link>{" "}
            are both internally geared, approximately 1.43x&ndash;1.67x exposure
            (30-40% loan-to-value ratio). My super products have an even higher
            ratio, roughly 2.22x (50-60% LVR).
          </p>
          <p>
            Gearing plays in nicely to my investment values of{" "}
            <Link href="#long-time-horizon">Long time horizon</Link> and{" "}
            <Link href="#risk-on">Risk-on, eyes wide open</Link> and supports
            higher gains in the long term.
          </p>
          <p>
            There's a lot of really good literature, especially
            Australia-focused, on gearing. Some of my favourites are from
            Passive Investing Australia on GHHF specifically
            <Cite id="piaGhhf" /> and Morningstar on geared ETFs more generally
            <Cite id="morningstarEtf" />. You should do your own research on
            this and consider whether it's right for you.
          </p>
          <p>
            But I think a lot of young, ambitious, risk-on investors are missing
            out because gearing is somewhat of a taboo in Australia. This is
            interesting, because, for instance, it's very normalised to buy a
            house, sometimes with insane leverage. Most young Australians will
            buy a house with a 20% deposit or less. A 20% deposit means you have
            a LVR of 80% - or, in other terms - you are 5x geared on your
            deposit. Some that buy with the{" "}
            <Link href="https://firsthomebuyers.gov.au/australian-government-5-percent-deposit-scheme">
              Australian Government 5% Deposit Scheme
            </Link>{" "}
            would, as the title suggests, place a 5% deposit - that is{" "}
            <strong>20x geared!</strong>
          </p>
          <p>
            To me, this is a little puzzling. We normalise 95% leverage on a
            house, which is in one single property market, but even moderate
            leverage (30%) is relatively taboo, even when that leverage is
            invested in a highly diversified product like an all-world ETF.
          </p>
          <p>
            Of course, I think more young people getting into a home is a good
            thing. But, for illustration, here is a table that shows, with
            different gearing ratios, what different underlying asset changes
            mean for your total wealth:
          </p>
          <GearingTable />
          <p>
            With a 5% deposit (95% LVR),{" "}
            <b>just a -5% change in the value of your home</b> is enough to push
            you into negative equity.
          </p>
          <p>
            Of course, with houses, the governments of Australia and New Zealand
            would (a) not let a total crash happen, and (b) not let the banks
            margin call you and seize the house. Generally, price declines (even
            on heavily geared mortgage holders) are not a concern, unless you
            are forced to sell; perhaps by divorce or extenuating circumstances.
            In the instance that you <i>are</i> forced to sell, though, the
            circumstances can be truly disastrous, especially for
            very-high-leverage borrowers.
          </p>
          <p>
            Many can end up in negative equity &mdash; in New Zealand English,
            in debt to the bank with no house to show for it &mdash; which could
            ruin your life.
          </p>
        </>
      ),
      children: [
        {
          id: "gearing-recycling",
          title: "A quick note on geared ETFs and internal income offsets",
          body: (
            <>
              <p>
                There is a unique benefit with gearing specifically Australian
                shares (so{" "}
                <Link href="https://www.betashares.com.au/fund/australia-200-geared-etf/">
                  G200
                </Link>{" "}
                or the ~40% component of{" "}
                <Link
                  href="https://www.betashares.com.au/fund/diversified-all-growth-geared-etf/"
                  target="_blank"
                  rel="noreferrer"
                >
                  GHHF
                </Link>
                ). Because you own both the regular share and the additional
                shares purchased with leverage, you are also entitled to the
                dividends of the geared shares.
              </p>
              <p>
                Australian shares are known globally as dividend (distribution)
                kings, due to a number of factors (i.e. the franking credit,
                heavy concentration of cashflow-heavy banks and miners, and some
                others). The ASX 200 averages 3.4-3.6% in the last few years
                compared to around 1.4% on the S&amp;P 500.
              </p>
              <p>
                Funds like GHHF and G200 pay out relatively low distribution
                yields compared to their underlying (1.2-2% p.a.), but this is
                because the fund internally recycles the distributions to pay
                interest (on the leverage) and fees. This sounds like a con but
                is actually a massive plus; because you get to avoid paying high
                income tax on the distributions.
              </p>
            </>
          ),
        },
      ],
    },
    {
      id: "regional-allocation",
      title: "Regional allocation",
      children: [
        {
          id: "australia-hedge",
          title: "Australia as a hedge against the US",
          body: (
            <>
              <p>
                Australian shares aren't a hedge against the US stock market,
                but they are useful as part of a globally diversified strategy.
              </p>
              <p>
                The ASX 200 is composed of different leading markets (finance
                &amp; materials) with little tech while the S&amp;P 500 is
                dominated by tech.
              </p>
              <p>
                The Australian economy is heavily interlinked with China and
                Southeast Asia and so can sometimes move out of cycle with the
                US economy. For example, Australia (and trading partners in
                Asia) fared relatively well during the GFC while the rest of the
                West cratered.
              </p>
              <p>
                There are a few more advantages that have been discussed in
                other sections in this page, but the franking credit is a
                significant one. This can reduce your taxable income.
              </p>
            </>
          ),
        },
        {
          id: "ghhf-ggbl-split",
          title: "Why 50/50 GHHF/GGBL?",
          body: (
            <>
              <p>
                I like to mix GHHF and GGBL to achieve my target Australian
                share exposure. Owing to its slower price growth over the last
                10 years, I prefer to reduce my Australian exposure well below
                the 38% that GHHF runs with. By splitting purchases 50/50, I can
                reduce my exposure down to ~20%:
              </p>
              <FundMixTable />
              <p>
                Note that my Australian share allocation is entirely arbitrary
                and is just a random number I picked based on my assessment of
                the market. It is influenced by a few factors (mostly share
                price growth as mentioned earlier), but also the fact that my
                job is in Australia; so I consider my employment part of my
                total &quot;exposure&quot;.
              </p>
              <p>
                Betashares most likely picked the 38% figure based on historical
                performance and the benefit of franking &amp; distribution
                recycling.
              </p>
            </>
          ),
        },
      ],
    },
    {
      id: "other-habits",
      title: "Other financial habits I recommend",
      children: [
        {
          id: "concessionals",
          title:
            "(Australia) Max out concessional contributions, and do it now",
          body: (
            <>
              <p>
                I highly recommend aggressively contributing to your super. You
                can get a 15% (30% with Division 293) tax rate on these
                contributions instead of coughing up the 45% rate for the top
                income band.
              </p>
              <p>
                You can later withdraw these contributions for your first home,
                so super is really just a tax-advantaged savings account for
                most young Australians.
              </p>
              <p>
                This table shows how much you could be getting ahead by every
                year:
              </p>
              <ConcessionalTable />
            </>
          ),
        },
      ],
    },
    ...(older.length > 0
      ? [
          {
            id: "earlier-updates",
            title: "Earlier updates",
            body: <EarlierUpdates older={older} />,
            data: true,
          },
        ]
      : []),
    { id: "sources", title: "Sources", body: <SourceList />, data: true },
  ];
}

const HEADING_SIZE = { 2: "6", 3: "5", 4: "4" } as const;

function Section({ entry, level }: { entry: Entry; level: 2 | 3 | 4 }) {
  return (
    <Flex asChild direction="column" gap="2">
      <section
        id={entry.id}
        aria-labelledby={`${entry.id}-heading`}
        className="invest-section"
      >
        <Heading
          as={`h${level}`}
          id={`${entry.id}-heading`}
          size={HEADING_SIZE[level]}
        >
          {entry.title}
        </Heading>
        {entry.body && (
          <div
            className={
              entry.data
                ? "invest-section-body"
                : "invest-section-body invest-prose"
            }
          >
            {entry.body}
          </div>
        )}
        {entry.children?.map((child) => (
          <Section
            key={child.id}
            entry={child}
            level={Math.min(level + 1, 4) as 3 | 4}
          />
        ))}
      </section>
    </Flex>
  );
}

function TocList({ entries }: { entries: Entry[] }) {
  return (
    <ol className="invest-toc">
      {entries.map((e) => (
        <li key={e.id}>
          <Link href={`#${e.id}`} size="2" color="gray" highContrast>
            {e.title}
          </Link>
          {e.children && <TocList entries={e.children} />}
        </li>
      ))}
    </ol>
  );
}

function TableOfContents({ entries }: { entries: Entry[] }) {
  return (
    <nav aria-labelledby="toc-heading">
      <Text
        as="p"
        id="toc-heading"
        size="1"
        weight="medium"
        color="gray"
        mb="2"
        className="invest-toc-heading"
      >
        Contents
      </Text>
      <TocList entries={entries} />
    </nav>
  );
}

export default function Invest() {
  const [latest, ...older] = snapshots;
  const entries = outline(latest, older);
  return (
    <Container size="2" px="4">
      <Flex py="9" direction="column" gap="8">
        <Flex direction="column" gap="2">
          <Heading size="8">Investments</Heading>
          {latest && (
            <Text size="2" color="gray">
              Updated {formatDate(latest.date)}
            </Text>
          )}
        </Flex>

        {/* Introduction */}
        <Flex direction="column" gap="3" className="invest-prose invest-intro">
          <Text as="p" size="3">
            This page shows all of my assets (in % terms, not real numbers,
            because{" "}
            <PassageLink
              reference="Revelation 3:17"
              version="MSG"
              translation="The Message"
              passage="“I know you inside and out, and find little to my liking. You’re not cold, you’re not hot—far better to be either cold or hot! You’re stale. You’re stagnant. You make me want to vomit. You brag, ‘I’m rich, I’ve got it made, I need nothing from anyone,’ oblivious that in fact you’re a pitiful, blind beggar, threadbare and homeless."
            >
              God tells us not to do that
            </PassageLink>
            ).
          </Text>
          <Text as="p" size="3">
            I like to talk about finance and investing, and I think people that
            do should generally be transparent about where they put their money.
          </Text>
          <Text as="p" size="3">
            So here's mine, as well as a little bit of commentary about why I
            invest in these things. Disagree? Think I'm wrong? Hate mail? Tell
            me at{" "}
            <Link href="mailto:jackson@rakena.com.au">
              jackson@rakena.com.au
            </Link>
            .
          </Text>
        </Flex>

        {/* Footnotes. Link to one from the text with
            <sup><Link href="#fn-1">1</Link></sup> */}
        <ol className="invest-footnotes">
          <li id="fn-1">
            <Text size="1" color="gray">
              I&apos;m not a financial analyst, I have zero qualifications in
              finance or investing
            </Text>
          </li>
          <li id="fn-2">
            <Text size="1" color="gray">
              The visualisations and processing in "The Numbers" were developed
              with AI assistance, but all thesis sections (and my philosophy in
              general) do not use any AI-written prose
            </Text>
          </li>
          <li id="fn-3">
            <Text size="1" color="gray">
              This page will update over time as my investments and ideas
              change.
            </Text>
          </li>
        </ol>

        <TableOfContents entries={entries} />

        {entries.map((entry) => (
          <Section key={entry.id} entry={entry} level={2} />
        ))}
      </Flex>
    </Container>
  );
}
