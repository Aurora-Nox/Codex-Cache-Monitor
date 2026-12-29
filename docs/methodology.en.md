# Rules and methodology

English | [简体中文](methodology.md) | [Back to README](../README.en.md)

Use `?` next to the session title to open the short methodology dialog at any time.

## Hit rate and ranges

**Hit rate** = cached input tokens ÷ total input tokens in the range. It is not a cost-saving ratio. The dashboard never contacts a provider or reads billing. The last request's input is not a live context occupancy, and the configured compaction threshold does not mean the running client has loaded it.

The sidebar shows totals per session; details show 10 rows per page, newest first by **Time ↓**, and can be sorted by **Most uncached input**.

## Overview

- Today and yesterday follow browser-local midnights. The 7-day and 30-day ranges include today, starting 6 or 29 calendar days ago and ending before tomorrow. Calendar boundaries accommodate daylight saving. Changing the timestamp display zone leaves the ranges intact.
- Each request uses its own timestamp. A child can make its parent session active even if the parent has no requests in the range. Response IDs are deduplicated within each tree. Separate roots remain independent. The existing legacy estimates still apply.
- Divide total cached input by total input to get the weighted rate. An empty range shows a dash. Uncached input is the difference between total and cached input. Each bar shows the row’s share of all input in the selected range, split into cached and uncached portions. Rounding to one decimal place may affect the displayed sum.
- Agent ranking groups direct requests by agent ID. The last six ID characters and parent session help distinguish agents with the same name. Select an agent to inspect its own requests.
- Model comparison groups requests across sessions by the model recorded for each request. Model switches split usage between the corresponding rows. Missing names appear under Unknown model. Each view groups the same deduplicated requests and independently sums to the overview totals.
- Sidebar search filters navigation only. Select a Sessions row for combined session details on the same dates. Select Overview to return. A direct session link still opens its details.

## Global history and comparison

Hourly or daily buckets include the starting instant and exclude the end. Single days count elapsed hours from local midnight, so daylight saving changes can yield 23 or 25 buckets. The readout disambiguates repeated times with UTC offsets. Missing hours or days break the line. Zero cache hits with requests appear at 0%. Rates are weighted by input within each bucket and across the entire range.

Today compares with yesterday through the same local time. Yesterday compares with the entire preceding day. A 7- or 30-day selection moves back by that many calendar days with the same local cutoff on the final day. Cards show percentage points for hit rate and token differences for volumes. Deltas require requests in both ranges. Partial logs contribute only the available records.

## Comparisons and chart selection

- The last 10, 50 or 100 requests, a chart selection and the range since the latest compaction use the immediately preceding equal number of requests, even outside the original chart. The two samples do not overlap. Full sessions, incomplete count windows and missing input on either side omit the comparison.
- Today compares with yesterday through the same local time. Last 7 days starts at local midnight six days ago and compares with the period shifted back seven calendar days. Custom dates shift back by the number of covered calendar days, using the current time as a cutoff for ongoing periods. An open start has no comparison. Date ranges may contain different request counts.
- Hit rate changes are differences of token-weighted rates in percentage points. Input changes are token differences. Hover the previous-range label for its first and last request times.
- Both chart endpoints are included and stay anchored as new requests arrive. Changing the session, scope or range resets the selection. Filters, pages and CSV follow it. Groups and compaction comparisons still use full history.

## Recovery after compaction

The existing before/after comparison takes equal counts from the same agent on either side, up to ten each. Recovery uses a separate token-weighted baseline from up to ten consecutive same-model requests before the cut, stopping at the previous compaction of that agent. Observe up to ten subsequent requests, stopping at a changed or missing model. #N marks the first request at or above the baseline. This does not establish sustained recovery. A dash indicates no such observation. Missing comparable samples or a zero baseline hide the indicator.

## Drop diagnosis and causes

The summary counts the union of low hits and sharp drops once per request. The combined share and largest individual share both use all uncached input in the selected range as the denominator. A model switch requires two known, different model names in consecutive requests by the same agent. It does not prove cache invalidation.

**Drop diagnosis** follows the selected range. Requests below 50% and zero-hit requests may overlap; a separate line shows how much uncached input the below-50% requests contributed. The shortcut selects the request with the most uncached input among low hits and drops, breaking ties in favor of the latest request. The filter threshold is unified at 50%.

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
