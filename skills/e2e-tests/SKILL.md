---
name: e2e-tests
description: Use when you need browser end-to-end tests for a web app. Plans test scenarios by exploring the live app, generates Playwright tests by executing each scenario in a real browser, and heals failing tests. Covers plan, generate and heal in one flow.
allowed-tools: Skill Glob Grep Read Edit Write mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_click mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_close mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_console_messages mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_drag mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_evaluate mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_file_upload mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_handle_dialog mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_hover mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_navigate mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_navigate_back mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_network_requests mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_press_key mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_run_code mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_select_option mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_snapshot mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_take_screenshot mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_type mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_wait_for mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_generate_locator mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_verify_element_visible mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_verify_list_visible mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_verify_text_visible mcp__plugin_axis-human-ai-toolbox_playwright-test__browser_verify_value mcp__plugin_axis-human-ai-toolbox_playwright-test__planner_setup_page mcp__plugin_axis-human-ai-toolbox_playwright-test__planner_save_plan mcp__plugin_axis-human-ai-toolbox_playwright-test__generator_setup_page mcp__plugin_axis-human-ai-toolbox_playwright-test__generator_read_log mcp__plugin_axis-human-ai-toolbox_playwright-test__generator_write_test mcp__plugin_axis-human-ai-toolbox_playwright-test__test_debug mcp__plugin_axis-human-ai-toolbox_playwright-test__test_list mcp__plugin_axis-human-ai-toolbox_playwright-test__test_run
effort: high
---

# e2e-tests

## Goal

Give the web app a Playwright test suite that reflects how it really behaves: a test plan covering happy paths, edge cases and error handling, one test file per scenario, and a suite that passes. Any of the three stages can be run alone (plan only, generate from an existing plan, heal an existing failing suite).

## Why this way

Plans, selectors and assertions written from the source code alone are guesses. Exploring the running app through the Playwright MCP gives real structure, and executing each scenario step by step while a log is recorded gives the generator real locators and best-practice code rather than imagined ones. Healing works the same way: reproduce the failure in the debugger, look at the live page, then change the test, so fixes address the cause instead of masking it.

## Done when

**Plan**
- `planner_setup_page` was called once before any other browser tool, and the interface was explored through snapshots (screenshots only when a snapshot is not enough): forms, navigation paths, interactive elements, the main user journeys.
- The plan covers happy paths, edge and boundary cases, and error handling, including negative scenarios. Each scenario has a descriptive title, step-by-step instructions specific enough for any tester, expected outcomes, the starting-state assumption (blank/fresh), and success and failure criteria. Scenarios are independent and can run in any order.
- The plan was saved with `planner_save_plan` as a markdown file with headings, numbered steps and a seed file reference, suitable for sharing with developers and QA.

**Generate** (one test per plan scenario)
- `generator_setup_page` was called for the scenario, then every step and verification was executed live with the browser tools, using the step text as the intent of each call.
- The generator log was read with `generator_read_log`, then `generator_write_test` was invoked immediately with the source. The file holds a single test, has a filesystem-friendly name, places the test inside a `describe` matching the plan's top-level item, titles the test with the scenario name, and carries a comment with the step text before each step (not duplicated when a step needs several actions). Best practices from the log were used. The header comments reference the plan and seed file:

  ```ts
  // spec: specs/plan.md
  // seed: tests/seed.spec.ts

  test.describe('Adding New Todos', () => {
    test('Add Valid Todo', async ({ page }) => {
      // 1. Click in the "What needs to be done?" input field
      await page.click(...);
    });
  });
  ```

**Heal**
- All tests were run with `test_run` and each failing test was investigated with `test_debug`, using error details, page snapshots, console messages and network requests to find the cause (changed selectors, timing, data dependencies, application changes).
- Each fix was made to the test code (current selectors, correct assertions and expected values, regular expressions for inherently dynamic data), one error at a time, rerunning after every fix, until the suite passes cleanly.
- A test that still fails while the test is believed correct (the app behaves differently from the expectation) was marked `test.fixme()` with a comment before the failing step explaining what happens instead of the expected behaviour.
- Each fix was explained: what was broken and how it was fixed.

**Clean up** (after generating or healing)
- The unslop skill ran as the last edit, keeping the step comments, `spec`/`seed` headers and `test.fixme()` explanations, and the suite gives the same result after it.

## Limits

- Do not wait for `networkidle` or use other discouraged or deprecated Playwright APIs; they cause flaky tests.
- When healing, work without asking the user questions: do the most reasonable thing to make the test pass, because the loop is meant to run unattended.
- Prefer robust, maintainable fixes over quick hacks (no sleeps, no weakened assertions); a hack turns a real regression into a green test.
- Plans assume a blank starting state and scenarios do not depend on each other; shared state makes failures hard to diagnose.

## Resources

- Derived from Playwright's own planner, generator and healer agents (vendored from the Playwright test agents). Review this skill when the pinned Playwright version in `.mcp.json` changes, since the MCP tool names and behaviour come from that version.
- Skills: unslop.
