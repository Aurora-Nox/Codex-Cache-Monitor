# Rules and methodology

English | [简体中文](methodology.md) | [Back to README](../README.en.md)

Use `?` next to the session title to open the short methodology dialog at any time.

## Hit rate and ranges

**Hit rate** = cached input tokens ÷ total input tokens in the range. It is not a cost-saving ratio. The dashboard never contacts a provider or reads billing. The last request's input is not a live context occupancy, and the configured compaction threshold does not mean the running client has loaded it.

The sidebar shows totals per session; details show 10 rows per page, newest first by **Time ↓**, and can be sorted by **Most uncached input**.

## Drop diagnosis and causes

**Drop diagnosis** follows the selected range. Requests below 50% and zero-hit requests may overlap; the summary shows how much uncached input the below-50% requests contributed. The shortcut selects the request with the most uncached input among low hits and drops, breaking ties in favor of the latest request. The filter threshold is unified at 50%.

- Drops of at least 30 percentage points or input decreases of at least 4,000 tokens are flagged. Both thresholds are investigation hints; the numbers alone cannot prove provider routing or cache invalidation.
- Requests below 50% or flagged as drops show likely causes in the **Flags** column and chart tooltip: first request after compaction, model switch, first request of this agent, input jump (≥ 4,000 tokens). Causes are hints only.
- When the current page has no flags, the Flags column is hidden to avoid a wide empty column; the Agent column appears when source records exist.
- Comparisons use the previous request of the same agent and may reach before the selected range. The first request after compaction and model changes do not trigger drop warnings. The **vs prev** column keeps the raw delta; hover its header for details.
- The `#` serial is the 1-based request index of that agent across its full history, unaffected by filters, time zone or display order. The main details table does not show it; it appears on row hover next to the model name and in the lookup list of the **Groups & price** dialog for entering ranges.

## Groups and price

Codex usage logs have no relay group. To label requests, open **Groups & price**, pick an agent and enter a name, start/end serial and an optional price gap. A lookup list of `#serial · time · input · hit rate` is shown in the dialog for reference. Ranges include both ends and must not overlap for the same agent. An empty end covers all following requests; close the old range before switching groups. Remove a label with the row × and save.

Group comparison always uses the full history of the selected agent scope; groups with the same name are merged. Unlabelled requests are listed separately. Labels and price gaps live in this browser's local storage and are lost when site data is cleared. Re-check labels after replacing, trimming or reordering logs.

Enter the price gap as actual uncached price minus cached price per million input tokens in USD, including discounts or multipliers. Per-request estimate: `max(0, input × 90% − cached) × gap ÷ 1,000,000`, summed per group. If any request lacks a gap, the total shows —. 90% is only a comparison baseline. New content may be uncacheable; estimates are neither billed amounts nor guaranteed savings and exclude output, fixed or other fees.

## Main sessions and subagents

The sidebar groups sessions under their main session; the heading totals include the main agent and all linked subagents. **Subagents** expands or collapses the list; click a nickname to view one agent. Duplicate nicknames get an ID suffix. Records whose parent session is missing stay separate.

Opening a main session with subagents defaults to **All combined**; **Main only** and **Subagents only** are also available. Range filters apply after scope selection — e.g. last 50 under subagents only picks the 50 most recent requests across all subagents. Chart tooltips and details mark the source. Aggregates weight hit rate by input and count each response ID once per group. Old logs without response IDs are estimated.

**Since last compaction** uses the last compaction point in the current scope. The before/after comparison uses only requests from the agent that compacted. The model context window belongs to the source of the latest request.

Restart the local monitor service and reload the page after upgrading from an older version.
