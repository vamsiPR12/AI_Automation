
# Day 43 — AI Agent Evaluation Criteria

## 1. Task Success
Measure whether the agent successfully completes the customer's request.

Criteria:
- Understands customer requirements.
- Collects relevant lead information.
- Retrieves relevant property information.
- Saves lead information successfully.

## 2. Groundedness
Measure whether the agent's answers are supported by the business knowledge base and inventory.

Criteria:
- Does not invent property prices.
- Does not invent property availability.
- Uses available business information.
- Admits when information is unavailable.

## 3. Latency
Measure the time taken to generate an agent response.

Criteria:
- Record response time for each request.
- Calculate average response time.
- Identify unusually slow requests.

## 4. Failure Rate
Measure how often requests fail.

Criteria:
- Track API errors.
- Track database persistence failures.
- Track AI service failures.
- Track invalid responses.

Formula:
Failure Rate = (Failed Requests / Total Requests) × 100

## 5. Cost
Measure the cost of running the AI agent.

Criteria:
- Record input tokens.
- Record output tokens.
- Record model usage.
- Calculate estimated cost per conversation.

## Evaluation Goal
Build a measurable evaluation process to identify weaknesses and improve the reliability of the AI agent.
