# Phase 7 — Trust & Intelligence calculations

Phase 7 is an isolated, read-only intelligence layer. It does not write to the
auction engine, wallet, settlement, scheduler or database. Every output is
derived from the safe marketplace projection and explicitly marks unavailable
evidence instead of guessing.

## Vehicle condition indicator

The condition indicator is a weighted average over available evidence. Missing
factors receive no score and are excluded from the weighted average. Evidence
coverage is reported independently so a buyer can distinguish a strong result
with complete evidence from one based on limited data.

Formula:

```text
overall = sum(factor score × factor weight) / sum(available factor weights)
coverage = sum(available factor weights) / sum(all factor weights)
```

| Factor | Weight | Calculation |
|---|---:|---|
| Inspection data completeness | 12% | Percentage of chassis, engine, gearbox and paint fields that are known |
| Chassis | 14% | Original/excellent 100; good 85; fair 55; replaced 42; needs work 25 |
| Engine | 13% | Same published component-condition scale |
| Transmission | 11% | Same published component-condition scale |
| Paint | 7% | Published paint condition; lower mechanical impact |
| Service history | 9% | Agency 100; complete private 90; partial 62; none 25 |
| Accident history | 10% | None 100; minor 65; major 18 |
| Mileage versus age | 8% | Compared with a documented 20,000 km/year reference |
| Vehicle age | 4% | Low-weight context: 0–3 years 100; 4–7 82; 8–12 62; older 45 |
| Regional specification | 4% | Saudi/GCC 100; known alternatives use a neutral 65 |
| Warranty | 3% | Present 100; absent 55; unknown excluded |
| Owner count | 3% | 1 owner 100; 2 owners 85; 3 owners 65; more 42 |
| Registration validity | 2% | Current 100; expired 25; unknown excluded |

Displayed result bands are 80–100 (fewer concerns in available evidence),
60–79 (balanced), and below 60 (additional review recommended). The user
interface never displays these internal band names; it explains the contributing
strengths and review points in plain Arabic.

Confidence is based on evidence coverage: high at 82%+, medium at 58–81%, and
low below 58%.

## Buyer confidence panel

Published verification states are never inferred from vehicle approval, field
completeness or the presence of a declared service history. Inspection, VIN,
ownership documents, service history and transfer readiness remain “not
published” until a dedicated verification source supplies explicit evidence.
Published inspection values remain visible as vehicle information, but are not
shown inside the verified list.

## Rule-based vehicle summary

`VehicleSummaryGenerator` is a replaceable interface. The current `rules-v1`
implementation selects the strongest positive factors, the factors requiring
review and recommendations based on evidence coverage and auction state. It
makes no external AI call. A future LLM can implement the same interface.

## Price indicator

Comparables are selected in this order:

1. Same make/model and within three model years.
2. Same make/body type and within four model years.
3. Same make.

At least two priced comparables are required. The estimated range is the 25th to
75th percentile and the midpoint is the median, limiting the effect of unusually
high or low bids. A bid more than 5% below the lower quartile is “below similar
auctions”; more than 5% above the upper quartile is “above similar auctions”.
Confidence is high with 8+ comparables, medium with 4–7, otherwise low.

## Seller record

The model accepts completed sales, transfer hours, accepted/decided auctions,
response hours, satisfaction and verification evidence. Acceptance is:

```text
accepted auctions / decided auctions × 100
```

The current public projection does not expose seller performance aggregates, so
the UI correctly reports limited data and marks satisfaction as unavailable. No
seller score or verification state is invented.

## Auction activity

Activity uses bid count, participant count and bids per elapsed auction hour.
The bounded internal activity value is:

```text
min(45, bids × 3) + min(35, participants × 7) + min(20, bids/hour × 4)
```

Recent versus earlier bid timestamps determine increasing, steady or cooling
activity when at least four timestamps exist. View and watchlist counts remain
unavailable until a privacy-safe aggregate source exists and do not affect the
result.

## Review indicators

Indicators are advisory and never allegations:

- mileage below 1,000 or above 45,000 km/year;
- two or more failed transfers when evidence exists;
- three or more listings when evidence exists;
- ownership-document verification not published;
- 12+ bids with one or fewer participants.

Every indicator is returned as clear, needs review or unavailable, with a buyer
explanation and a non-accusatory disclaimer.

## Recommendations and market analytics

Similarity combines make, model, body type and model-year distance. Better-value
options are comparable vehicles at or below the current make median. Recently
sold recommendations use public sold vehicle records and never fabricate a sale
price.

Market analytics group active marketplace items by make/model. They calculate
mean and median current bid, average scheduled auction duration and demand from
bid/participant activity. Popular makes are ordered by activity then listing
count. These are live marketplace observations, not an external valuation.

## Caching and consumers

The safe market snapshot is cached for five minutes. A vehicle intelligence
bundle is cached for 30 seconds and invalidated early when current bid or bid
count changes. The HTTP API adds a 30-second shared cache with 120-second
stale-while-revalidate. The same pure algorithms and bundle can be consumed by
web, iOS, Android or future APIs.

## Product trust and marketplace quality pass

- The vehicle page starts with one decision summary: whether the published
  information justifies continuing. Detailed factors, activity, seller history,
  recommendations and market context are available through progressive
  disclosure.
- A numeric condition result always includes evidence coverage and a plain-Arabic
  explanation. Low-coverage results are explicitly labelled preliminary and tell
  the buyer not to rely on the number alone.
- Empty intelligence, recommendation, recent-view, favorite, comparison and
  listing states remain visible and explain what is unavailable and what the
  buyer can do next.
- Client fetch failures use buyer-safe Arabic messages and retry actions. Raw API
  and database errors are never rendered.
- Favorites, comparisons, sharing and saved searches provide visible, screen-reader
  friendly success or failure feedback.
- Mobile actions use touch-friendly targets. The comparison table explains
  horizontal scrolling and is keyboard focusable. The image dialog supports
  Escape, arrow keys, focus styles and device safe areas.
- `src/app/(public)/error.tsx` and the vehicle-specific not-found page provide
  recovery paths without exposing technical details.
