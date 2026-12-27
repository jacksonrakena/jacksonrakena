import { Table, Text } from "@radix-ui/themes";

/*
 * Australian resident rates for 2026–27. Update these each financial year.
 *   Income tax: ato.gov.au individual income tax rates (Stage 3, with the 15% bottom rate from 1 July 2026)
 *   Super: ato.gov.au key superannuation rates and thresholds
 */
const BRACKETS: { from: number; rate: number }[] = [
  { from: 0, rate: 0 },
  { from: 18_200, rate: 0.15 },
  { from: 45_000, rate: 0.3 },
  { from: 135_000, rate: 0.37 },
  { from: 190_000, rate: 0.45 },
];
const MEDICARE_LEVY = 0.02;
const SUPER_GUARANTEE = 0.12;
const CONCESSIONAL_CAP = 32_500;
const CONTRIBUTIONS_TAX = 0.15;
const DIV293_THRESHOLD = 250_000;
const DIV293_RATE = 0.15;

const INCOMES = [80_000, 150_000, 250_000];

/** Low income tax offset: $700, tapering to nil at $66,667. */
function lito(taxable: number): number {
  if (taxable <= 37_500) return 700;
  if (taxable <= 45_000) return 700 - 0.05 * (taxable - 37_500);
  return Math.max(0, 325 - 0.015 * (taxable - 45_000));
}

/** Income tax plus Medicare levy, after the low income tax offset. */
function personalTax(taxable: number): number {
  let tax = 0;
  BRACKETS.forEach((b, i) => {
    const to = BRACKETS[i + 1]?.from ?? Infinity;
    if (taxable > b.from) tax += (Math.min(taxable, to) - b.from) * b.rate;
  });
  return Math.max(0, tax - lito(taxable)) + taxable * MEDICARE_LEVY;
}

/** Extra 15% on concessional contributions for those whose income plus contributions exceeds $250k. */
function div293(taxable: number, contributions: number): number {
  return DIV293_RATE * Math.min(contributions, Math.max(0, taxable + contributions - DIV293_THRESHOLD));
}

function scenario(income: number) {
  const employer = Math.min(income * SUPER_GUARANTEE, CONCESSIONAL_CAP);
  const sacrifice = CONCESSIONAL_CAP - employer;

  const taxSaved = personalTax(income) - personalTax(income - sacrifice);
  const extraDiv293 = div293(income - sacrifice, employer + sacrifice) - div293(income, employer);

  const takeHome = -(sacrifice - taxSaved);
  const superGain = sacrifice * (1 - CONTRIBUTIONS_TAX) - extraDiv293;
  return { income, employer, sacrifice, takeHome, superGain, gain: takeHome + superGain };
}

const aud = new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD", maximumFractionDigits: 0 });

function signedAud(n: number) {
  const s = aud.format(Math.abs(Math.round(n)));
  return n > 0 ? `+${s}` : n < 0 ? `−${s}` : s;
}

const nowrap = { whiteSpace: "nowrap" } as const;

/** What salary sacrificing up to the concessional cap does to take-home pay and super, at a few incomes. */
export function ConcessionalTable() {
  return (
    <div className="invest-wide">
      <Table.Root variant="surface" size="1">
        <Table.Header>
          <Table.Row>
            <Table.ColumnHeaderCell>Salary</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell justify="end">Employer super</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell justify="end">Salary sacrifice to the cap</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell justify="end">Take-home pay</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell justify="end">Super, after tax</Table.ColumnHeaderCell>
            <Table.ColumnHeaderCell justify="end">You&rsquo;re ahead by</Table.ColumnHeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {INCOMES.map(scenario).map((s) => (
            <Table.Row key={s.income}>
              <Table.RowHeaderCell style={nowrap}>
                <Text weight="medium">{aud.format(s.income)}</Text>
              </Table.RowHeaderCell>
              <Table.Cell justify="end" style={nowrap}>
                {aud.format(s.employer)}
              </Table.Cell>
              <Table.Cell justify="end" style={nowrap}>
                {aud.format(s.sacrifice)}
              </Table.Cell>
              <Table.Cell justify="end" style={nowrap}>
                {signedAud(s.takeHome)}
              </Table.Cell>
              <Table.Cell justify="end" style={nowrap}>
                {signedAud(s.superGain)}
              </Table.Cell>
              <Table.Cell justify="end" style={nowrap}>
                <Text weight="medium">{signedAud(s.gain)}</Text>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table.Root>
      <Text as="p" size="1" color="gray" mt="2">
        Per year, for 2026–27: income tax with the 2% Medicare levy and low income tax offset, 12% employer super,
        the $32,500 concessional cap, 15% contributions tax, and Division 293 above $250,000. Assumes no other
        income or deductions and no carried-forward cap.
      </Text>
    </div>
  );
}
