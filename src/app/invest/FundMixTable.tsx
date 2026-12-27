import { Badge, Flex, Table, Text } from "@radix-ui/themes";
import fundsJson from "./data/funds.json";

type Weights = { us: number; au: number; jp: number };
const funds = fundsJson.funds as Record<string, { asAt: string; source: string; weights: Weights }>;
const GHHF = funds["GHHF:ASX"];
const GGBL = funds["GGBL:ASX"];

const REGIONS = [
  { key: "us", label: "US", className: "invest-region-us" },
  { key: "au", label: "Australia", className: "invest-region-au" },
  { key: "jp", label: "Japan", className: "invest-region-jp" },
  { key: "row", label: "Rest of world", className: "invest-region-row" },
] as const;

/** Australian share targets to show, in percent of the brokerage portfolio. The 50/50 and all-GHHF rows are added. */
const TARGETS = [0, 5, 10, 15, 20, 25, 30];
/** The split I hold, as a share in GHHF. */
const MY_GHHF_SHARE = 0.5;

/** Look-through region mix for a portfolio with `ghhf` (0–1) in GHHF and the rest in GGBL. */
function mix(ghhf: number) {
  const w = (k: keyof Weights) => ghhf * GHHF.weights[k] + (1 - ghhf) * GGBL.weights[k];
  const us = w("us");
  const au = w("au");
  const jp = w("jp");
  return { us, au, jp, row: 100 - us - au - jp };
}

const one = (n: number) => `${n.toFixed(1)}%`;

/** The GHHF/GGBL split needed for each level of Australian shares, with the resulting region mix. */
export function FundMixTable() {
  // GGBL holds no Australian shares, so the Australian weight scales linearly with the GHHF share.
  const auPerGhhf = GHHF.weights.au - GGBL.weights.au;
  const rows = [
    ...TARGETS.filter((t) => t < GHHF.weights.au).map((t) => ({ ghhf: (t - GGBL.weights.au) / auPerGhhf, mine: false })),
    { ghhf: MY_GHHF_SHARE, mine: true },
    { ghhf: 1, mine: false },
  ].sort((a, b) => a.ghhf - b.ghhf);

  return (
    <div className="invest-wide">
      <Table.Root variant="surface" size="1">
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeaderCell>GHHF</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell justify="end">GGBL</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell justify="end" style={{ whiteSpace: "nowrap" }}>
              Australian shares
            </Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell width="45%">Region mix</Table.ColumnHeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {rows.map(({ ghhf, mine }) => {
            const m = mix(ghhf);
            return (
              <Table.Row key={ghhf} className={mine ? "invest-group-row" : undefined} align="center">
                <Table.RowHeaderCell style={{ whiteSpace: "nowrap" }}>
                  <Flex align="center" gap="2">
                    <Text weight="medium">{Math.round(ghhf * 100)}%</Text>
                    {mine && (
                      <Badge size="1" color="gray">
                        My split
                      </Badge>
                    )}
                  </Flex>
                </Table.RowHeaderCell>
                <Table.Cell justify="end">
                  <Text weight="medium">{Math.round((1 - ghhf) * 100)}%</Text>
                </Table.Cell>
                <Table.Cell justify="end">{one(m.au)}</Table.Cell>
                <Table.Cell>
                  <div
                    className="invest-bar"
                    role="img"
                    aria-label={REGIONS.map((r) => `${r.label} ${one(m[r.key])}`).join(", ")}
                  >
                    {REGIONS.filter((r) => m[r.key] > 0.05).map((r) => (
                      <div
                        key={r.key}
                        className={`invest-segment ${r.className}`}
                        style={{ flexGrow: m[r.key] }}
                        title={`${r.label}: ${one(m[r.key])}`}
                      />
                    ))}
                  </div>
                </Table.Cell>
              </Table.Row>
            );
          })}
        </Table.Body>
      </Table.Root>
      <Flex gapX="4" gapY="1" wrap="wrap" mt="2">
        {REGIONS.map((r) => (
          <Flex key={r.key} align="center" gap="1">
            <span className={`invest-swatch ${r.className}`} />
            <Text size="1" color="gray">
              {r.label}
            </Text>
          </Flex>
        ))}
      </Flex>
    </div>
  );
}
