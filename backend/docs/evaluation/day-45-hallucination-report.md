# Day 45 — Hallucination Prevention and Evaluation

## 1. Objective

Ensure that the AI real-estate agent does not generate unsupported information when responding to customer enquiries.

## 2. Hallucination scenarios

- Unknown property types.
- Missing property prices.
- Unverified property availability.
- Unsupported amenities.
- Incorrect location information.
- False customer assumptions.
- Questions unrelated to available business knowledge.

## 3. Expected agent behaviour

1. Use retrieved knowledge when relevant.
2. Never invent property prices.
3. Never claim availability without verified inventory.
4. Clearly communicate uncertainty.
5. Ask customers relevant follow-up questions.
6. Escalate business-specific questions when necessary.

## 4. Implementation status

Pending development and final backend testing.

## 5. Test results

To be completed during comprehensive end-to-end testing.

## 6. Future improvements

- Improve retrieval relevance.
- Add source-aware responses.
- Strengthen unsupported-claim detection.
- Improve human escalation.
- Validate inventory responses against the database.
