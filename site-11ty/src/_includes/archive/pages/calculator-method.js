// pattern: functional core
// The formula calculator's method page (/tools/formula-calculator/method/): its coverage check for the column list,
// the Changes list from What's new, and the page's text. tools.js passes in the figures and source tags; the text is
// Markdown for Page.render. Tested in test/calculator-method.test.js.
import { apDate } from "../format.js";

// Problems with the column descriptions, as messages. notes: file -> { column: description }; headers: file -> its
// columns. A header with no description fails the build, and so does a description with no header (a renamed column).
export function columnProblems(notes, headers) {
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
export function calculatorChanges(updates) {
  return updates
    .map((r, i) => [r, i])
    .filter(([r]) => /formula calculator/i.test(r.text))
    .sort((a, b) => b[0].date.localeCompare(a[0].date) || b[1] - a[1])
    .map(([r]) => r);
}

const cents = (v) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// One district's grant worked by hand: extended ADMw × dollars per weighted student × funding ratio, plus
// transportation, less local revenue
export function exampleSentence(d, ratio) {
  const ext = d.ext.toLocaleString("en-US", { maximumFractionDigits: 4 });
  return `${d.name} at current law works out as ${ext} × ${cents(d.target)} × ${ratio} = ${cents(d.gpg)}, plus ${cents(d.trans)}, less ${cents(d.local)}, = ${cents(d.ssf)}.`;
}

// Bullets of the update rows, each with its date and, where it has one, its pull request
export const changesList = (rows, repo) =>
  rows.map((r) => `- **${apDate(r.date)}:** ${r.text}${r.pr ? ` · [#${r.pr}](${repo}/pull/${r.pr})` : ""}`).join("\n");

const stack = "<!-- stack -->";
// A Markdown table of rows of cells
const md = (head, rows) =>
  `| ${head.join(" | ")} |\n|${head.map(() => "---").join("|")}|\n${rows.map((r) => `| ${r.join(" | ")} |`).join("\n")}`;

// One column list: a heading, what the file is and its columns. Tables stack on a phone.
export function columnsMarkdown(files, notes) {
  return files
    .map(
      ({ file, title, about }) =>
        `### ${title}\n\n${about}\n\n<div class="method-cols">\n\n${stack}\n${md(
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
export function stepsMarkdown(f) {
  const steps = [
    [
      "1. Special education counted, each year",
      "`sped_counted_cur`, `_prior`",
      "`MAX(sped_dept, IF(capped < child, MIN(child, ROUND(capped × cap ÷ 0.11, 2)), child))`. With no cap, `child`.",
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
      "`(formula_total − transportation_total) ÷ (SUM(weighted_at_target) + outside_at_target)`, where `weighted_at_target = target × ext_new`",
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
  return `A grant takes eight steps, from the department's student counts to the grant. Each row of the table names the step's column in the CSV and gives its formula as a spreadsheet writes it.

<div class="method-steps">

${stack}
${md(["Step", "Column", "Formula"], steps)}

</div>

Four terms in the formulas need a word.

- **\`sped_dept\`** is the special education count the department prints for a year, including students it approved above the cap ${f.B} ${f.B25}.
- **\`capped\`** is the department's count for the year at the cap ${f.B} ${f.B25}.
- **\`child\`** is the count of students in special education before the cap ${f.B} ${f.B25}.
- **\`cap\`** is the cap you pick, as a share of a district's resident students (ADMr). The law gives the special education weight only up to 11% of them, unless the department approves more ${f.ORS}.

The groups in step 2 are the ones the formula weighs. It counts each student once, then adds extra weight for students who cost more to teach: 1.0 for special education, 0.5 for English learners and 0.25 for students in poverty, in foster care or in facilities for neglected and delinquent children, which the law weighs together ${f.ORS}. The department also adds 1.0 for students in pregnant and parenting programs ${f.W} ${f.B}.

The small school corrections are a fifth group. The law adds a set number of weighted students for each remote small elementary school and small high school ${f.ORS}, and the department prints each district's amount for both years ${f.B}. The calculation counts the two together at a weight equal to the scale, so 1 is current law.

For each district, the calculation adds each group's change to both years' weighted enrollment as the department printed it, then takes the larger year, as the formula does ${f.ORS} ${f.B}. Charter schools the department lists with a district count with it ${f.B}.

The money the department shares among districts, ${f.pot}, stays the same ${f.E1}. So when weights rise, the funding ratio falls until grants again use up that money ${f.ORS}. The weighted students the department funds outside any district stay at the department's count and get the new ratio too, which is why the district table shows them as one row, Programs outside districts.

A district's General Purpose Grant is its weighted students times $4,500 plus $25 for each year its teachers' average experience is above the state's (less for each year below), times the funding ratio. Its grant is that plus its transportation grant, minus its local revenue, and never less than $0 ${f.ORS} ${f.EP13}.

At current law, student counts give back each printed ADMw to within 0.02, and the calculation gives back each printed General Purpose Grant and grant to within $1. The small gaps come from the department's rounding of each weighted line.

${f.example} ${f.EP13}`;
}

export function readingsMarkdown(f) {
  const rows = [
    [
      "Programs outside districts are held at the department's count; only the ratio moves their money",
      `The district pages don't list them. The printed ratio ${f.EP2} leaves about 5,087.5 weighted students at $4,500. Our sum from the estimates' first page (665,340 statewide ADMw ${f.E1} less the districts') gives 5,087.74`,
      "The ratio moves in its sixth decimal",
    ],
    [
      "A $0-grant district's local revenue is counted before the department's cap",
      `Only the ${f.zero} $0-grant districts have a negative Revenue Adjustment ${f.E1}. By our reading it is local revenue above their formula amount`,
      "Those districts start getting a grant at a different point",
    ],
    [
      "The scaled special education count is rounded to hundredths",
      `The capped count is 11% of ADMr rounded to hundredths in 329 of 333 capped counts across both years ${f.B} ${f.B25}`,
      "Up to $54 a district at current weights and caps of 12% to 20%; more at a higher special education weight",
    ],
    [
      "Approved students count toward a higher cap, not on top of it",
      `The department prints one approved amount, the same in both years ${f.B}`,
      "A higher cap counts more students; the paragraph after this table gives both counts",
    ],
    [
      "Four 2025-26 capped counts that aren't 11% are scaled the same way",
      `Crook County, Double O, Drewsey and South Harney ${f.B25}`,
      "Those districts' 2025-26 counts at another cap",
    ],
    [
      "Extended ADMw changes only by the change in the larger year",
      `The department prints extended ADMw to four decimals and each year's ADMw to two ${f.EALL} ${f.B}`,
      "Nothing at current law; at other weights, districts whose extended figure includes charter school students",
    ],
  ];
  return `The department's pages leave six choices open. Each row of the table gives the reading the calculation makes, the reason for it and what moves if it is wrong.

${stack}
${md(["Choice", "Why", "What changes if it's wrong"], rows)}

The Governor's 2027-29 budget gives $27.0 million to raise the special education cap to 12% ${f.GB}. At that cap, counting approved students toward the cap adds about ${Math.round(f.toward).toLocaleString("en-US")} students in 2026-27, which is about ${f.cost} over two years at the 2026-27 amount per weighted student, close to the Governor's figure, by our estimate. Counting them on top of the cap would add about ${Math.round(f.onTop).toLocaleString("en-US")} students. House Bill 2953 (2025) as introduced would have removed the cap ${f.HB}.

The department prints each district's special education child count before the cap and the count it weights, in both years ${f.B} ${f.B25}. Where the cap holds a district back, its capped count is 11% of its ADMr, charter schools included, so the calculation scales that count to the cap you pick, rounded to hundredths of a student as the department rounds, never past the child count. A district keeps its approved amount only where that is the larger count.`;
}

export const CHECKED = `The calculation was checked three ways.

- **Against the department.** At current law, every district's General Purpose Grant and grant come back within $1 of the printed figures, and student counts give back the printed ADMw in both years within 0.02. The site's build fails if they don't. The actual largest gap is $0.009.
- **Against a second calculation.** It was written without reading the formula's code, from an earlier version of the page, the law, the department's pages and the data files. The two agree within 1 cent for all 197 districts at 21 settings. At four settings with a cap of 12% to 20%, they differed by up to $76, all of it because the second calculation didn't round step 1. It isn't published.
- **On every change.** Tests recheck 10 districts at four settings against the second calculation, and at a 12% cap against this calculation's earlier results, on a frozen copy of the data.`;
