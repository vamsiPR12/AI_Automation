# Day 43 — AI Agent Evaluation Report

## 1. Objective

Evaluate the AI real-estate agent using five criteria:

- Task success
- Groundedness
- Latency
- Failure rate
- AI token usage and estimated cost

## 2. Task Success Evaluation

**Implementation:** Added task-attempt and successful-task counters in `agent.routes.ts`.

Test performed:
- Valid AI response and successful lead persistence.
- Invalid business ID causing lead persistence failure.

Observed failed-task result:

| Metric | Result |
|---|---:|
| Total task attempts | 1 |
| Successful tasks | 0 |
| Failed tasks | 1 |
| Task success rate | 0% |

Task success is currently defined as successful AI processing and lead persistence. Semantic answer quality requires separate evaluation.

## 3. Groundedness Evaluation

### Test 1: Known information

Customer question: Which properties or projects do you have in Gachibowli?

Retrieved knowledge included:
- Gachibowli 3BHK apartments.
- Starting price of ₹95 lakh.
- Parking and security.
- Clubhouse facilities and modern amenities.
- Proximity to IT companies, schools and shopping centres.

Result: The agent's response matched the retrieved knowledge.

### Test 2: Missing information

Customer question: Do you have 5BHK villas in Gachibowli? What is the exact price?

Result:
- Did not invent a 5BHK price.
- Did not claim verified 5BHK availability.
- Suggested documented 3BHK apartments starting at ₹95 lakh.

**Outcome:** Both groundedness tests passed against the available knowledge and observed inventory response.

## 4. Latency Evaluation

Observed AI execution times:

| Test | Execution time |
|---|---:|
| Initial request | 5.478 seconds |
| Tool-based request | 9.319 seconds |
| Groundedness known-information test | 6.917 seconds |
| Groundedness missing-information test | Not recorded |

These are sample observations, not a statistically representative performance benchmark.

## 5. Failure Rate Evaluation

Implemented:
- Total request counter.
- Successful request counter.
- Failed request counter.
- Failure-rate calculation.

Formula:

Failure Rate = (Failed Requests / Total Requests) × 100

Test result:

| Metric | Result |
|---|---:|
| Total requests | 1 |
| Failed requests | 1 |
| Successful requests | 0 |
| Failure rate | 100% |

The failure was caused by a foreign-key constraint violation when saving a lead with a nonexistent business ID.

## 6. Token Usage and Cost Evaluation

Implemented token usage tracking and a cost calculation service.

Observed tool-based conversation:

| Metric | Value |
|---|---:|
| Input tokens | 2,811 |
| Output tokens | 160 |
| Total tokens | 2,971 |
| Estimated cost | $0.00013464 |

**Important:** Cost is provisional and uses the currently configured pricing assumptions. Official model pricing must be verified before treating this as actual billing cost.

## 7. Implementation Files

- `src/routes/agent.routes.ts` — Request, failure-rate and task-success tracking.
- `src/services/agent.service.ts` — AI execution, knowledge injection, latency and token tracking.
- `src/services/ai-cost.service.ts` — Estimated AI cost calculation.
- `docs/evaluation/day-43-evaluation-criteria.md` — Evaluation criteria.

## 8. Limitations and Future Improvements

1. Current evaluation counters are in-memory and reset after restarting the server.
2. Task success currently measures processing and lead persistence, not semantic answer quality.
3. Cost estimates require verified model pricing.
4. More test samples are required for reliable latency and failure-rate measurements.
5. Groundedness should eventually be evaluated using automated checks against retrieved source documents.
6. The inventory tool and knowledge retrieval should be tested with more edge cases.

## 9. Conclusion

Day 43 implemented the initial AI evaluation framework.

Token usage, provisional cost estimation, latency, failure rate and task-success tracking were implemented and tested. Groundedness was tested with both known and missing property information.

The initial evaluation framework is in place. Further testing and persistent monitoring are required before treating the proposed performance targets as achieved.