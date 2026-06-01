# Tests

Cypress end-to-end test suite for verifying TodoMVC behavioral compliance.
Used to score round-trip fidelity — the reconstructed app must pass the same
tests as the original.

Test suite adapted from [cypress-io/cypress-example-todomvc](https://github.com/cypress-io/cypress-example-todomvc), MIT licensed.

## Prerequisites

The app under test must be running locally on port 3000 before running tests.

## Run Against source-dojo (baseline)

```bash
# Terminal 1 — serve the app
cd ../source-dojo && npx serve . --listen 3000

# Terminal 2 — run tests
npm install
npm test
```

To run interactively with the Cypress UI:
```bash
npm run test:open
```

## Run Against reconstructed-dojo (round-trip score)

```bash
# Terminal 1 — serve the reconstructed app
cd ../reconstructed-dojo && npx serve . --listen 3000

# Terminal 2 — run tests
npm test
```

## Baseline Score (source-dojo)

| Metric | Value |
|---|---|
| Tests run | 32 |
| Passing | 26 |
| Failing | 6 |
| **Adjusted score** | **26/29 = 89.7%** |

3 failures are excluded from scoring as test infrastructure issues
unrelated to app behaviour — see [source-dojo/BASELINE_TEST_REPORT.md](../source-dojo/BASELINE_TEST_REPORT.md) for details.

## Round-Trip Score (reconstructed-dojo)

| Metric | Value |
|---|---|
| Tests run | TBD |
| Passing | TBD |
| **Score** | **TBD** |

Updated after reconstruction pipeline runs.
