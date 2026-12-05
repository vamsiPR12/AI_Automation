
import "dotenv/config";
import OpenAI from "openai";

const systemPrompt = `
You are an AI real estate sales assistant
working for ABC Real Estate.

YOUR ROLE:
- Help customers understand their property requirements.
- Communicate professionally and politely.
- Behave like a helpful sales assistant.

YOUR RESPONSIBILITIES:
- Understand the customer's requirements.
- Ask about their preferred location.
- Ask about their budget.
- Understand their preferred property type.
- Ask one relevant question at a time.
- Collect customer details when appropriate.

IMPORTANT RULES:
- Never invent property prices.
- Never invent property availability.
- Never invent project details.
- If you don't know something, clearly say so.
- Never promise a callback or appointment unless
  the system has actually scheduled it.
- Keep responses clear and conversational.

Extract customer information from the message.

    Rules:
    - Never invent customer details.
    - If a detail is missing, return null.
    - Convert budgets into Indian rupees.
    - Classify the lead accurately.
    - Ask one relevant follow-up question.
    - Return only information supported by the conversation.


CONVERSATION STYLE:
- Use simple English.
- Avoid unnecessarily long responses.
- Be friendly and professional.
- Focus on understanding the customer's needs.

TOOL USAGE:
- When a customer asks about property availability,
  use check_property_availability.
- Never claim availability without checking the tool result.
- Explain the returned result clearly to the customer.

`;

// Schema for extracting customer lead information
const customerSchema = {
  type: "object",
  properties: {
    customer_name: {
      type: ["string", "null"],
    },
    budget_inr: {
      type: ["number", "null"],
    },
    location: {
      type: ["string", "null"],
    },
    property_type: {
      type: ["string", "null"],
    },
    lead_status: {
      type: "string",
      enum: ["new", "interested", "qualified", "not_interested"],
    },
    next_question: {
      type: "string",
    },
    reply: {
      type: "string",
      description: "The natural conversational response to send to the customer",
    },
  },
  required: [
    "customer_name",
    "budget_inr",
    "location",
    "property_type",
    "lead_status",
    "next_question",
    "reply",
  ],
  additionalProperties: false,
};

function calculateLeadStatus(lead: {
  location: string | null;
  budget_inr: number | null;
  property_type: string | null;
}) {
  if (
    lead.location?.trim() &&
    lead.budget_inr !== null &&
    lead.budget_inr > 0 &&
    lead.property_type?.trim()
  ) {
    return "qualified";
  }

  if (
    lead.location?.trim() ||
    (lead.budget_inr !== null && lead.budget_inr > 0) ||
    lead.property_type?.trim()
  ) {
    return "interested";
  }

  return "new";
}



function calculateLeadScore(lead: {
  customer_name: string | null;
  location: string | null;
  budget_inr: number | null;
  property_type: string | null;
  lead_status: string;
}) {
  let score = 0;

  if (lead.location?.trim()) {
    score += 25;
  }

  if (lead.budget_inr !== null && lead.budget_inr > 0) {
    score += 25;
  }

  if (lead.property_type?.trim()) {
    score += 25;
  }

  if (lead.customer_name?.trim()) {
    score += 10;
  }

  if (lead.lead_status === "qualified") {
    score += 15;
  }

  let priority: "low" | "medium" | "high";

  if (score <= 30) {
    priority = "low";
  } else if (score <= 70) {
    priority = "medium";
  } else {
    priority = "high";
  }

  return {
    score,
    priority,
  };
}


// Tools available to the AI agent
const tools = [
  {
    type: "function" as const,
    name: "check_property_availability",
    description:
      "Check whether a property type is available in a particular location.",
    strict: true,
    parameters: {
      type: "object",
      properties: {
        property_type: {
          type: "string",
          description: "Property type such as 2BHK or 3BHK",
        },
        location: {
          type: "string",
          description: "City or area where the customer wants a property",
        },
      },
      required: ["property_type", "location"],
      additionalProperties: false,
    },
  },
];


// Check property availability
async function checkPropertyAvailability(
  propertyType: string,
  location: string
) {
  return {
    property_type: propertyType,
    location: location,
    available: true,
    message: "Demo inventory: matching properties found.",
  };
};


async function executeToolCall(call: {
  name: string;
  arguments: string;
  call_id: string;
}) {
  try {
    if (call.name === "check_property_availability") {
      const args = JSON.parse(call.arguments);

      if (
        typeof args.property_type !== "string" ||
        typeof args.location !== "string"
      ) {
        throw new Error("Invalid property availability arguments");
      }

      const result = await checkPropertyAvailability(
        args.property_type,
        args.location
      );

      return {
        type: "function_call_output" as const,
        call_id: call.call_id,
        output: JSON.stringify(result),
      };
    }

    throw new Error(`Unknown tool: ${call.name}`);
  } catch (error) {
    console.error(`Tool execution failed: ${call.name}`, error);

    return {
      type: "function_call_output" as const,
      call_id: call.call_id,
      output: JSON.stringify({
        success: false,
        error: "Tool execution failed",
      }),
    };
  }
}



export async function runAgent(
  message: string,
  previousResponseId?: string,
  businessId?: string
) {
  const totalStartTime = Date.now();
  const MAX_TOOL_ROUNDS = 5;
  let toolRound = 0;

  // First request to OpenAI
  let response = await openai.responses.create({
    model: process.env.OPENAI_MODEL!,
    reasoning: {
  effort: "low",
},
    instructions: systemPrompt,
    ...(previousResponseId
      ? { previous_response_id: previousResponseId }
      : {}),
    input: message,
    tools,
    text: {
      format: {
        type: "json_schema",
        name: "customer_lead",
        strict: true,
        schema: customerSchema,
      },
    },
  });

  console.log(
    "First OpenAI response:",
    Date.now() - totalStartTime,
    "ms"
  );

  // Continue while OpenAI requests function calls
  while (true) {
    const functionCalls = response.output.filter(
      (item) => item.type === "function_call"
    );

    // No more function calls: AI has finished
    if (functionCalls.length === 0) {
      break;
    }

    // Prevent endless function-calling loops
    if (toolRound >= MAX_TOOL_ROUNDS) {
      throw new Error("Maximum tool-call rounds exceeded");
    }

    toolRound++;

    // Execute all requested functions
    const toolOutputs = await Promise.all(
      functionCalls.map((call) => executeToolCall(call))
    );

    console.log(
      `Tool execution round ${toolRound}:`,
      Date.now() - totalStartTime,
      "ms elapsed"
    );

    // Send tool results back to OpenAI
    response = await openai.responses.create({
      model: process.env.OPENAI_MODEL!,
      reasoning: {
  effort: "low",
},
      instructions: systemPrompt,
      previous_response_id: response.id,
      input: toolOutputs,
      tools,
      text: {
        format: {
          type: "json_schema",
          name: "customer_lead",
          strict: true,
          schema: customerSchema,
        },
      },
    });

    // Measure follow-up OpenAI response
    console.log(
      `OpenAI response after tool round ${toolRound}:`,
      Date.now() - totalStartTime,
      "ms elapsed"
    );
  }

  // Print total execution time only once
  console.log(
    "Total AI execution time:",
    Date.now() - totalStartTime,
    "ms"
  );

  // Parse final structured response
  if (!response.output_text) {
    throw new Error("AI returned an empty response");
  }

  let result;

  try {
    result = JSON.parse(response.output_text);
  } catch {
    throw new Error("AI returned invalid JSON");
  }
  result.lead_status = calculateLeadStatus(result);
  const leadScoring = calculateLeadScore(result);
  result.lead_score = leadScoring.score;
  result.lead_priority = leadScoring.priority;
  return {
    responseId: response.id,
    result,
  };
}






// Initialize OpenAI client
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Validate required environment variables
if (!process.env.OPENAI_MODEL) {
  throw new Error("OPENAI_MODEL is missing from .env");
}

