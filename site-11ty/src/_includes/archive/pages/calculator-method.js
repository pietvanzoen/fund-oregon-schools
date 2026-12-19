// pattern: functional core
// The formula calculator's method page (/tools/formula-calculator/method/): its text, from the figures tools.js passes
// in, as Markdown for Page.render. Tested in test/calculator-method.test.js. Why: adr/20261218-0650-calculator-column-descriptions-in-the-build.md
import { formatCents, LABELS, renderWeightEffectsTable } from "../../../assets/calculator-view.js";
import { STACK } from "../../../assets/html.js";
import { computeSum, LAW_CAP } from "../../../assets/ssf-formula.js";
import { formatApDate } from "../format.js";

// Problems with the column descriptions, as messages. notes: file -> { column: description }; headers: file -> its
// columns. A header with no description fails the build, and so does a description with no header (a renamed column).
export function findColumnProblems(notes, headers) {
  const problems = [];
  for (const [file, cols] of Object.entries(headers)) {
    for (const c of cols) if (!notes[file]?.[c]) problems.push(`${file}: column ${c} has no description`);
    for (const c of Object.keys(notes[file] ?? {}))
      if (!cols.includes(c)) problems.push(`${file}: described column ${c} isn't in the file`);
  }
  for (const file of Object.keys(notes))
    if (!(file in headers)) problems.push(`${file}: described, but no such file is listed`);
  return problems;
}

// The rows of What's new that name the formula calculator, newest first (a later row first on the same date, as the
// What's new page orders them). A match on the text, not the page or PR columns, which most of these rows leave empty.
export function filterCalculatorChanges(updates) {
  return updates
    .map((r, i) => [r, i])
    .filter(([r]) => /formula calculator/i.test(r.text))
    .sort((a, b) => b[0].date.localeCompare(a[0].date) || b[1] - a[1])
    .map(([r]) => r);
}

// One district's grant worked by hand: extended ADMw × dollars per weighted student × funding ratio, plus
// transportation, less local revenue
export function formatExampleSentence(d, ratio) {
  const ext = d.ext.toLocaleString("en-US", { maximumFractionDigits: 4 });
  return `${d.name} at current law works out as extended ADMw ${ext} × target ${formatCents(d.target)} × funding ratio ${ratio} = General Purpose Grant ${formatCents(d.gpg)}, plus transportation ${formatCents(d.trans)}, less local revenue ${formatCents(d.local)}, = grant ${formatCents(d.ssf)}.`;
}

// Bullets of the update rows, each with its date and, where it has one, its pull request
export function renderChangesList(rows, repo) {
  return rows
    .map((r) => `- **${formatApDate(r.date)}:** ${r.text}${r.pr ? ` · [#${r.pr}](${repo}/pull/${r.pr})` : ""}`)
    .join("\n");
}

// A Markdown table of rows of cells
function renderMarkdownTable(head, rows) {
  return `| ${head.join(" | ")} |\n|${head.map(() => "---").join("|")}|\n${rows.map((r) => `| ${r.join(" | ")} |`).join("\n")}`;
}

// One column list: a heading, what the file is and its columns. Tables stack on a phone.
const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
// a small count as a word, a larger one as digits
export function countWord(n) {
  return WORDS[n] ?? String(n);
}

// The capped special education counts that are 11% of ADMr to hundredths, as the readings table says. A capped count is
// one below the child count; a year's ADMr is d.admr. Returns how many there are, how many match and the rest.
/** @param {{name: string, admr: Record<"cur"|"prior", number>, iep: Record<"cur"|"prior", {child: number, capped: number}>}[]} districts */
export function checkScaledCounts(districts) {
  const LABEL = { cur: "2026-27", prior: "2025-26" };
  let total = 0;
  const odd = [];
  for (const d of districts)
    for (const y of /** @type {const} */ (["cur", "prior"])) {
      const { child, capped } = d.iep[y];
      if (capped >= child) continue;
      total++;
      if (Math.abs(capped - Math.round(d.admr[y] * LAW_CAP * 100) / 100) > 1e-9)
        odd.push({ name: d.name, year: LABEL[y] });
    }
  return { total, matches: total - odd.length, odd };
}

// The weighted students funded outside any district, two ways: worked back from the department's funding ratio
// (outside, in dollars at $4,500 each, as computeResults() gives it), and the statewide ADMw less the districts' extended
// ADMw. gap: how far the second moves the funding ratio at current law.
/** @param {{pot: number, ratio: number, districts: {target: number, ext: number, trans: number}[]}} model @param {number} outside @param {number} statewide */
export function checkOutside(model, outside, statewide) {
  const forGrants = model.pot - computeSum(model.districts, (d) => d.trans);
  const inDistricts = computeSum(model.districts, (d) => d.target * d.ext);
  const summed = statewide - computeSum(model.districts, (d) => d.ext);
  return {
    fromRatio: outside / 4500,
    summed,
    gap: Math.abs(model.ratio - forGrants / (inDistricts + summed * 4500)),
  };
}

export function renderColumnsMarkdown(files, notes) {
  return files
    .map(
      ({ file, title, about }) =>
        `### ${title}\n\n${about}\n\n<div class="method-table">\n\n${STACK}\n${renderMarkdownTable(
          ["Column", "Meaning"],
          Object.entries(notes[file]).map(([c, text]) => [`\`${c}\``, text]),
        )}\n\n</div>`,
    )
    .join("\n\n");
}

/**
 * The steps and the readings: the page's two longest sections.
 * @param {{E1: string, EP2: string, EP13: string, EALL: string, B: string, B25: string, ORS: string, W: string, GB: string, HB: string,
 *   pot: string, outside: string, example: string, zero: string, toward: number, onTop: number, cost: string}} f
 */
export function renderStepsMarkdown(f) {
  const steps = [
    [
      "1. Special education counted, each year",
      "`sped_counted_cur`, `_prior`",
      "`MAX(sped_dept, IF(capped < child, MIN(child, ROUND(capped × cap ÷ 0.11, 2)), child))`. With no cap, `MAX(sped_dept, child)`.",
    ],
    [
      "2. Weighted students added, each year",
      "`added_cur`, `_prior`",
      "Sum over the groups of students × (new weight − law weight). Special education uses step 1's count for the new weight.",
    ],
    ["3. ADMw, each year", "`admw_cur_new`, `_prior_new`", "`admw_dept + step 2`"],
    [
      "4. Extended ADMw",
      "`ext_new`",
      "`ext_dept + MAX(admw_cur_new, admw_prior_new) − MAX(admw_cur_dept, admw_prior_dept)`",
    ],
    [
      "5a. Programs outside districts, at $4,500",
      "`outside_at_target`",
      `\`(formula_total − transportation_total) ÷ ratio_dept − SUM(target × ext_dept)\`, which is ${f.outside}`,
    ],
    [
      "5b. Funding ratio",
      "`ratio`",
      "`(formula_total − transportation_total) ÷ SUM(weighted_at_target)`, summed over every row, the outside row included, where `weighted_at_target = target × ext_new`",
    ],
    ["6. General Purpose Grant", "`gpg`", "`ext_new × target × ratio`"],
    [
      "7. Grant before the $0 floor",
      "`grant_before_floor`",
      "`gpg + transportation − local_before_cap`, where `local_before_cap = local_revenue − revenue_adjustment`",
    ],
    ["8. Grant", "`grant`", "`MAX(0, grant_before_floor)`"],
    ["Change", "`change`", "`grant − grant_dept`"],
  ];
  return `A grant takes eight numbered steps, from the department's student counts to the grant. Each row of the table names the step's column in the CSV and gives its formula as a spreadsheet writes it.

<div class="method-table">

${STACK}
${renderMarkdownTable(["Step", "Column", "Formula"], steps)}

</div>

Four terms in the formulas need a word.

- **\`sped_dept\`** is the department's count at the cap plus the students it approved above the cap, two lines it prints for each year ${f.B} ${f.B25}.
- **\`capped\`** is the department's count for the year at the cap ${f.B} ${f.B25}.
- **\`child\`** is the count of students in special education before the cap ${f.B} ${f.B25}.
- **\`cap\`** is the cap you pick, as a share of a district's resident students (ADMr). The law gives the special education weight only up to 11% of a district's students (ADM), unless the department approves more ${f.ORS}. The department applies the 11% to ADMr ${f.B}.

The groups in step 2 are the ones the calculator lets you change. The formula counts each student once, then gives extra weight to some: 1.0 for special education, 0.5 for English learners, and 0.25 for students in poverty and for students in foster care or in facilities for neglected and delinquent children. The law gives those last three 0.25 in one term, but counts poverty from Census Bureau data and the other two from Department of Human Services reports for Oct. 31 of the year before ${f.ORS}. The department prints poverty on its own line and the other two together, so the calculator weights them apart ${f.B}. The department also adds 1.0 for students in pregnant and parenting programs ${f.W} ${f.B}.

The department prints the same count of students in foster care and neglected and delinquent facilities for every district in 2025-26 as in 2026-27 ${f.B} ${f.B25}, although the law reads each year from a different report ${f.ORS}. The calculation uses the counts as printed.

The small school corrections are a sixth group. The law adds a set number of weighted students for each remote small elementary school and small high school ${f.ORS}, and the department prints each district's amount for both years ${f.B}. The calculation counts the two together at a weight equal to the scale, so 1 is current law.

A year's ADMw is the district's resident students (ADMr) plus each group's students times its weight, plus the small school corrections, with post-graduate scholars at −0.25. Adding them up gives the department's printed ADMw to within 0.02 in every district, because the department rounds each line ${f.B} ${f.B25}.

For each district, the calculation adds each group's change to both years' ADMw as the department printed it. Extended ADMw takes the larger of the two years' ADMw, as the formula does ${f.ORS} ${f.B}. Charter schools the department lists with a district count with it ${f.B}.

The money the department shares among districts, ${f.pot}, stays the same ${f.E1}. So when weights rise, the funding ratio falls until grants again use up that money ${f.ORS}. The weighted students the department funds outside any district stay at the department's count and get the new ratio too, which is why the district table shows them as one row, Programs outside districts.

A district's General Purpose Grant is its weighted students times its target per ADMw ($4,500 plus $25 for each year its teachers' average experience is above the state's, less for each year below), times the funding ratio. Its grant is that plus its transportation grant, minus its local revenue, and never less than $0 ${f.ORS} ${f.EP13}.

${f.example} ${f.EP13}`;
}

/**
 * @param {{E1: string, EP2: string, EALL: string, B: string, B25: string, ORS: string, GB: string, HB: string, zero: string,
 *   toward: number, onTop: number, cost: string, outsideStudents: string, outsideSummed: string, ratioGap: string,
 *   scaled: {matches: number, total: number}, oddWord: string, oddNames: string, roundingCost: string}} f
 */
export function renderReadingsMarkdown(f) {
  const rows = [
    [
      "Programs outside districts are held at the department's count; only the ratio moves their money",
      `The district pages don't list them. Working back from the printed ratio ${f.EP2} leaves about ${f.outsideStudents} weighted students funded outside any district, at $4,500 each. Subtracting the districts' extended ADMw from the 665,340 statewide ADMw ${f.E1} gives ${f.outsideSummed}`,
      `The ratio moves by about ${f.ratioGap} at current law, in its seventh decimal place`,
    ],
    [
      "The department caps a $0-grant district's local revenue at its formula amount, by our reading; the calculation counts it before the cap",
      `By our count, only the ${f.zero} $0-grant districts have a negative Revenue Adjustment, which by our reading is their local revenue above the formula amount`,
      "Those districts start getting a grant at a different point",
    ],
    [
      "The scaled special education count is rounded to hundredths",
      `By our tally, the capped count is 11% of ADMr rounded to hundredths in ${f.scaled.matches} of ${f.scaled.total} capped counts across both years`,
      `Up to about ${f.roundingCost} a district at current weights and caps of 12% to 20%; more at a higher special education weight`,
    ],
    [
      "Approved students count toward a higher cap, not on top of it",
      `The department prints one approved amount for each district, the same in both years ${f.B}`,
      "A higher cap counts more students; the paragraph after this table gives both counts",
    ],
    [
      "Extended ADMw changes only by the change in the larger year",
      `The department prints extended ADMw to four decimals and each year's ADMw to two ${f.EALL} ${f.B}`,
      "Nothing at current law; at other weights, districts whose extended figure includes charter school students",
    ],
    // a later estimate may have no capped count off 11%: then there's nothing to say
    ...(f.oddNames
      ? [
          [
            `${f.oddWord[0].toUpperCase()}${f.oddWord.slice(1)} capped counts that aren't 11% of ADMr are scaled the same way`,
            `By our tally, they are the counts for ${f.oddNames}`,
            "Those districts' counts at another cap",
          ],
        ]
      : []),
  ];
  return `The department's pages leave these choices open. Each row of the table gives the reading the calculation makes, the reason for it and what moves if it is wrong.

${STACK}
${renderMarkdownTable(["Choice", "Why", "What changes if it's wrong"], rows)}

The Governor's recommended 2027-29 budget would provide $27.0 million to raise the special education cap to 12% ${f.GB}. At that cap, counting approved students toward the cap adds about ${Math.round(f.toward).toLocaleString("en-US")} students in 2026-27, which is about ${f.cost} over two years at the 2026-27 amount per weighted student, by our estimate. Counting them on top of the cap would add about ${Math.round(f.onTop).toLocaleString("en-US")} students. House Bill 2953 (2025) as introduced would have removed the cap ${f.HB}.

The department prints each district's special education child count before the cap and the count it weights, in both years ${f.B} ${f.B25}. Where the cap holds a district back, its capped count is 11% of its ADMr, charter schools included, so the calculation scales that count to the cap you pick, rounded to hundredths of a student as the department rounds, never past the child count. At a higher cap, a district's count is the larger of its approved amount and its scaled count.`;
}

// shortcut: the second-calculation figures ($76, 21 settings, 10 districts) are frozen from the unpublished Dec 17,
// 2026 check; rewrite them if the check is rerun
/** @param {{districts: number, gap: string}} f */
export function renderCheckedMarkdown(f) {
  return `The calculation was checked three ways.

- **Against the department.** At current law, every district's General Purpose Grant and grant come back within $1 of the printed figures, and student counts give back the printed ADMw in both years within 0.02. The site's build fails if they don't. The actual largest gap is ${f.gap}. The small gaps come from the department's rounding of each weighted line.
- **Against a second calculation.** It was written without reading the formula's code, from an earlier version of the page, the law, the department's pages and the data files. The two agree within 1 cent for all ${f.districts} districts at 21 settings. At four settings with a cap of 12% to 20%, they differed by up to $76, all of it because the second calculation didn't round step 1. It isn't published.
- **On every change.** Tests recheck 10 districts at four settings against the second calculation, and at a 12% cap against this calculation's earlier results, on a frozen copy of the data.`;
}

/**
 * "Which weights move the most money": the text, then computeWeightEffects()'s table at current law.
 * @param {{E1: string, B: string, ORS: string, overCap: number, districts: number,
 *   effects: {key: string, added: number, moved: number, share: number | null, up: number, down: number}[]}} f
 */
export function renderEffectsMarkdown(f) {
  const pct = (x) => `${Math.round((x?.share ?? 0) * 100)}%`;
  const top = f.effects[0];
  return `## Which weights move the most money

Raising a weight adds weighted students, and with the money held fixed the funding ratio falls for every district ${f.ORS}. Districts with more than their share of the added weighted students get more, and the rest get less. The table raises each weight by 0.1 from current law, one at a time, at the 11% special education cap, from the department's 2026-27 estimate ${f.E1} ${f.B}. On the calculator, "Which weight moves the most money from here?" does the same from the weights and cap you set.

- **Weighted students added** is the change in the districts' extended ADMw.
- **Money moved** is what every district that gets more gains, as Money shifted on the calculator.
- **Share moved** is money moved as a share of what the added weighted students are worth: their count times each district's target per ADMw times the funding ratio before the change. The rest of that amount goes back to the same districts through the lower ratio. A larger or smaller step gives about the same share, and so does a weight for a few students or for many, so it compares the weights. It is high when a group's students are concentrated in a few districts, and low when they are spread across districts in about the same proportion as all weighted students.
- **Get more** and **get less** count districts whose grant changes by an amount that rounds to $1 or more.

${LABELS[top.key]} has the largest share moved, ${pct(top)}. Special education's share is ${pct(f.effects.find((x) => x.key === "sped"))}. Of the ${f.districts} districts, ${f.overCap} have more students in special education than the formula counts at the 11% cap ${f.B}, so most districts' counted share is close to 11%, and a higher weight raises them together.

${renderWeightEffectsTable(f.effects, "method-effects")}`;
}
