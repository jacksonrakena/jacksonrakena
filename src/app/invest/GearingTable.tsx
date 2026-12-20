import { Table, Text } from "@radix-ui/themes";

interface Row {
  label: string;
  /** Loan-to-value ratio, 0–1. Exposure is 1 / (1 - LVR). */
  lvr: number;
}

const ROWS: Row[] = [
  { label: "No gearing", lvr: 0 },
  { label: "GHHF / GGBL, low end", lvr: 0.3 },
  { label: "GHHF / GGBL, high end", lvr: 0.4 },
  { label: "My super", lvr: 0.55 },
  { label: "House, 20% deposit", lvr: 0.8 },
  { label: "House, 5% deposit", lvr: 0.95 },
];

/** Moves in the underlying asset, in percent. */
const MOVES = [-20, -10, -5, 5, 10, 20];

function signed(n: number, digits = 1) {
  const s = Math.abs(n).toFixed(digits);
  return n > 0 ? `+${s}%` : n < 0 ? `−${s}%` : `${s}%`;
}

/** What a move in the underlying asset does to your own money, at each gearing level. */
export function GearingTable() {
  return (
    <div className="invest-wide">
      <Table.Root variant="surface" size="1">
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeaderCell rowSpan={2}>Gearing</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell colSpan={MOVES.length} justify="center">
              Move in the underlying asset
            </Table.ColumnHeaderCell>
          </Table.Row>
          <Table.Row>
            {MOVES.map((m) => (
              <Table.ColumnHeaderCell key={m} justify="end" style={{ whiteSpace: "nowrap" }}>
                {signed(m, 0)}
              </Table.ColumnHeaderCell>
            ))}
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {ROWS.map((row) => {
            const exposure = 1 / (1 - row.lvr);
            return (
              <Table.Row key={row.label}>
                <Table.RowHeaderCell>
                  <Text as="div" weight="medium">
                    {row.label}
                  </Text>
                  <Text as="div" size="1" color="gray" style={{ whiteSpace: "nowrap" }}>
                    {exposure.toFixed(2)}× · {Math.round(row.lvr * 100)}% LVR
                  </Text>
                </Table.RowHeaderCell>
                {MOVES.map((m) => {
                  // Rounded so float error can't turn an exact -100% into -99.9999…
                  const change = Math.round(exposure * m * 1e6) / 1e6;
                  const wipedOut = change <= -100;
                  return (
                    <Table.Cell key={m} justify="end" style={{ whiteSpace: "nowrap" }}>
                      {wipedOut ? (
                        <Text color="red" weight="medium">
                          Wiped out
                        </Text>
                      ) : (
                        signed(change)
                      )}
                    </Table.Cell>
                  );
                })}
              </Table.Row>
            );
          })}
        </Table.Body>
      </Table.Root>
      <Text as="p" size="1" color="gray" mt="2">
        Change in your own money (equity) for a single move in the underlying asset. Ignores interest, fees and
        rebalancing.
      </Text>
    </div>
  );
}
