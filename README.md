# www.atabertay.com

Source for Ata Can Bertay's academic website, built with [Quarto](https://quarto.org) and published by GitHub Pages. Every push to `main` rebuilds and publishes the site in about two minutes.

## Common updates

| To do this | Edit this |
| --- | --- |
| Add or update a published paper | `data/publications.yml` (newest first; copy an existing entry) |
| Add a working paper | `data/working-papers.yml` |
| Add a policy paper or technical note | `data/policy.yml` |
| Change which papers are featured | set `featured: true` and `featured_order` on 3 entries |
| Add or edit an "In one line" answer | `question`, `answer` and `cite` (short reference, e.g. Bertay et al. 2013 JFI) under the paper in its `data/` file. Add `on_home: true` and `home_order` to show it on the home page too |
| Replace the CV | upload the new PDF as `files/cv.pdf` (keep the name so links never break) |
| Post a new version of *Firm Automation and Cost of Lending* | replace `files/bertay-et-al-2026-firm-automation.pdf` and keep the name. The stable link `www.atabertay.com/firm-automation` then opens the new version (it is set in `firm-automation/index.html`) |
| Add a news item | the News list in `index.qmd` |
| Change the bio or contact details | `index.qmd`; email lives in `_variables.yml` |
| Teaching | `teaching.qmd` |
| Columns, press, policy work | `media.qmd` |
| Add a tool to the Tools page | `tools.qmd` (copy an existing entry) |
| Refresh the Türkiye income page | Actions tab > **Update income data** > **Run workflow** (it also runs by itself on 28 December and 28 January) |
| Refresh the banking monitor | Actions tab > Update bank data > Run workflow (also runs by itself every weekday) |
| Add an Inflation Report to the output gap page | `output-gap/data/forecasts.csv` and `realised.csv`, by hand, after each report |
| Refresh the income rank page | the same workflow. It also runs by itself on the 5th, 10th, 15th, 20th and 25th of each month to pick up new monthly prices from the OECD |
| Refresh its World Inequality Database view | upload a new Stata export as `turkiye-incomes/wid_export.csv`, then run the same workflow |

Paper PDFs go in `files/` and are linked as `files/name.pdf`.

## Editing without installing anything

Open a file on github.com, click the pencil icon, edit, then "Commit changes". The Actions tab shows the rebuild; the site updates when it turns green.

## Previewing locally (optional)

Install Quarto, then run `quarto preview` in this folder.

## Automatic checks

`.github/workflows/link-check.yml` checks every link on the 1st of each month and opens an issue listing any that are broken.
