# Repository guidance

- Product scope and acceptance criteria are in `docs/product/product-goal.md`; keep implementation aligned with the browser-based barrier-grid animation tool and static GitHub Pages hosting constraint.
- The static browser app lives in `site/`; `npm test` runs the dependency-free Node tests. Keep image processing in the browser and the deployed site as static files.

## Agent skills

### Issue tracker

Issues and specs live in this repo's GitHub Issues; use `gh`. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context domain docs use root `GLOSSARY.md` and `docs/adr/`. See `docs/agents/domain.md`.
