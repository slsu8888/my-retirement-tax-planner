# US Retirement Tax Planning Calculator

A privacy-first, responsive US retirement tax planning web application built with **React, TypeScript, Vite, and Recharts**, grounded in official **IRS, CMS, and SSA** tax and Medicare parameters stored separately by year.

> **Disclaimer:** This calculator is provided strictly for educational and financial planning estimation purposes. It does **not** provide professional tax, legal, accounting, or investment advice. Consult a qualified CPA, Enrolled Agent, or fiduciary financial advisor before making tax or distribution decisions.

## Key Modules

1. **Personal Profile & Account Balances** — Official tax year selector (2024–2027), filing status (Single, Married Filing Jointly, Married Filing Separately with lived-with-spouse toggle, Head of Household), taxpayer & spouse ages, state of residence (informational), Traditional IRA, Roth IRA, Taxable balances, and Standard vs. Itemized deduction controls.
2. **Annual Income Inputs with Double-Counting Protection** — Covers wages, pensions, Social Security, Traditional IRA withdrawals, Roth conversions, taxable/tax-exempt interest, ordinary & qualified dividends (enforcing Form 1040 Line 3a ⊆ Line 3b), short-term & long-term capital gains, and other income.
3. **Federal Income Tax Calculator** — Computes Gross Economic Income, Social Security provisional income & taxable benefits (IRC §86 / IRS Pub. 915), AGI, applicable MAGI definitions, Standard + Age 65+ deductions, 2025–2028 Enhanced Senior Deduction (P.L. 119-21 / IRS Pub. 6142) with 6% MAGI phaseout, progressive ordinary brackets, stacked 0%/15%/20% preferential LTCG & qualified dividend rates, 3.8% NIIT (IRC §1411), marginal/effective rates, and remaining bracket capacity.
4. **Interactive Roth Conversion Planner** — Slider and smart fill targets (*Fill Current Bracket*, *Stay Below Next IRMAA Cliff*), side-by-side No Conversion vs. Proposed Conversion comparison, additional federal tax, effective marginal conversion cost, Social Security torpedo / senior deduction phaseout impact, and 2-year lookback IRMAA cliff detection.
5. **Medicare IRMAA Calculator (Part B & Part D)** — Applies the official 2-year lookback rule (`Tax Year Y → Premium Year Y + 2`), official CMS 2025, 2026, and 2027 schedules (including the compressed 3-tier MFS lived-with-spouse table), and clearly flags unannounced 2028/2029 CMS premium years rather than silently substituting estimates as official law.
6. **RMD Calculator** — Implements SECURE 2.0 starting ages (72 / 73 / 75), IRS Publication 590-B **Table III (Uniform Lifetime)**, and **Table II (Joint Life & Last Survivor)** when a sole-beneficiary spouse is more than 10 years younger.
7. **Multi-Year Retirement Planner (Ages 70–95)** — Configurable investment return, inflation, annual spending, and Social Security COLA assumptions, explicitly distinguishing **Official** (2024–2027) tax years from **Projected** (2028+) inflation-indexed estimates.
8. **Scenario Comparison (A / B / C)** — Compares **Scenario A** (No Roth Conversion), **Scenario B** (Fill Selected Tax Bracket), and **Scenario C** (IRMAA-Aware Conversion Strategy) across annual taxes, cumulative taxes, cumulative IRMAA costs, and ending IRA/Roth/Taxable balances.
9. **Interactive Recharts Visualizations** — Federal tax brackets, Roth conversion tax/IRMAA curve, IRMAA tiers, IRA vs. Roth balances, annual retirement income composition, and cumulative taxes across Scenarios A/B/C.
10. **Privacy, Save/Load, CSV Export & Print Report** — 100% client-side computation with zero external data transmission; browser-local scenario snapshots, JSON import/export, CSV exports, and a print-ready executive report stylesheet.

## Official Data Sources & Effective Dates

| Domain | Year(s) | Official Source | Effective Date |
| :--- | :--- | :--- | :--- |
| Federal Tax Brackets & Deductions | **2024** | [IRS Rev. Proc. 2023-34](https://www.irs.gov/irb/2023-48_IRB) | 2024-01-01 |
| Federal Tax Brackets & Senior Bonus | **2025** | [IRS Rev. Proc. 2024-40](https://www.irs.gov/pub/irs-drop/rp-24-40.pdf) & [P.L. 119-21 / Pub. 6142](https://www.irs.gov/pub/irs-pdf/p6142.pdf) | 2025-01-01 |
| Federal Tax Brackets & Deductions | **2026** | [IRS Rev. Proc. 2025-32](https://www.irs.gov/pub/irs-drop/rp-25-32.pdf) | 2026-01-01 |
| Federal Tax Brackets & Deductions | **2027** | [IRS Rev. Proc. 2026-35](https://www.irs.gov/pub/irs-drop/rp-26-35.pdf) | 2027-01-01 |
| Medicare Part B & D IRMAA | **2025** | [CMS 2025 Fact Sheet](https://www.cms.gov/newsroom/fact-sheets/2025-medicare-parts-b-premiums-and-deductibles) | 2025-01-01 |
| Medicare Part B & D IRMAA | **2026** | [CMS 2026 Fact Sheet](https://www.cms.gov/newsroom/fact-sheets/2026-medicare-parts-b-premiums-deductibles) | 2026-01-01 |
| Medicare Part B & D IRMAA | **2027** | [CMS 2027 Fact Sheet](https://www.cms.gov/newsroom/fact-sheets/2027-medicare-parts-b-premiums-deductibles) | 2027-01-01 |
| Social Security Taxation | Statutory | [IRS Publication 915 (IRC §86)](https://www.irs.gov/publications/p915) | 1994-01-01 |
| RMD Life Expectancy Tables | 2022–Present | [IRS Publication 590-B, Appendix B](https://www.irs.gov/publications/p590b) | 2022-01-01 |

## Local Development & Testing

```bash
npm install
npm run dev       # Start local Vite dev server
npm test          # Run Vitest unit & integration test suite
npm run lint      # Run oxlint static analysis
npm run build     # Type-check and build production bundle into dist/
```

## GitHub Pages Deployment

The repository includes `.github/workflows/deploy.yml` configured with `base: '/my-retirement-tax-planner/'` in `vite.config.ts`. To publish live:

1. In your GitHub repository, open **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Every push to `main` automatically runs tests, linting, builds the static bundle, and publishes to `https://slsu8888.github.io/my-retirement-tax-planner/`.
