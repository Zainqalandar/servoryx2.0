# Scoped analytics dashboards — redesign plan

Design only · 17 December 2026 · Pencil page `wLP4G` in the [editable canvas](../servoryx-mobile-ui.pen).

## Audit

The six original frames cover analytics, but the scope and period selectors do not make the active selection easy to scan. The activity chart has only endpoint labels, and its final date is not aligned with the final bar. The daily view only shows requests, whereas the app also exposes inquiry and visible review counts. The original recovery frame shows a load failure and lost access at the same time, although these have different actions and are mutually exclusive.

## Direction

Use Servoryx’s navy, warm off-white and teal at 384 × 844 dp with 20 dp gutters. Put the selected scope and period above the metrics. Use a labelled native chart and a full daily breakdown from the same fictional dataset. Separate **Try again** from **Choose scope** into two frames; no new product behavior is added.

| Original or new frame | Redesign |
| --- | --- |
| [Owner analytics dashboard](01-owner-analytics.png) | Make company scope and UTC range persistent. Distinguish period counts from the current enabled-service count. Use a zero-baseline bar chart and access to daily values. |
| [Analytics scope selection](02-choose-scope.png) | Owner views Company, Business or Branch. At Branch level, show the parent business and exact available branches. No Manager company-wide or inferred access. |
| [Analytics period selection](03-choose-period.png) | Show the existing 7-, 30- and 90-day presets, selected state and exact UTC dates for the sample day. |
| [Analytics no data](04-no-activity.png) | Show Garden Branch with zero activity, **Unrated**, and three currently enabled offerings. A longer period can show earlier activity. |
| [Analytics load failed](05-load-failed.png) | Replace the original combined recovery screen. Keep the selected period and prioritize a reload; offer scope changes as a secondary action. Show no unavailable counts or stale data. |
| [Analytics access changed](06-access-changed.png) | New separate frame for the existing denied state. Show no protected scope identity, chart or metrics. Return to the authorized scope picker. |
| [Analytics accessible daily values](07-daily-values.png) | Show date, views, inquiries and visible reviews textually, including zeros and matching totals. |

## Sample data and guardrails

- This mockup uses 8–14 December 2026 UTC. Across the seven days there are **64** public detail requests, **8** accepted inquiries and **5** visible reviews. Requests are not unique visitors. Reviews average **4.2 / 5**. The **5** enabled branch offerings are a current snapshot, not a period metric.
- Daily series use the same dates and counts in the chart and text view. A branch grant does not imply business or company totals. Recovery never treats a denied request as an empty result.
- No revenue, job completion or inferred visitor measures. No React Native, API, dependency, or native configuration changes.

## Design review

Reviewed all seven frames at 384 dp and checked layout at 360 and 414 dp. Rendered the dashboard and daily values at alternate widths. Verified that the chart’s bar heights and zero baseline match the seven date rows and totals. The PNG exports are 768 × 1688 px (2×). The six original frame IDs are preserved; the separate access-changed state has a new ID. No native device or live analytics check was part of this design pass.
