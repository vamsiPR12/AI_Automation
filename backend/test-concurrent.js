const requests = [
  {
    message: "I need a 2BHK apartment in Kondapur. My name is Concurrent Test One. My phone number is 9000000001. My budget is 70 lakhs.",
    sessionId: "day42-concurrent-001",
    businessId: "51f7395e-71a6-442e-8160-ecfb1fd435d4",
    leadSource: "website",
  },
  {
    message: "I need a 3BHK apartment in Miyapur. My name is Concurrent Test Two. My phone number is 9000000002. My budget is 90 lakhs.",
    sessionId: "day42-concurrent-002",
    businessId: "51f7395e-71a6-442e-8160-ecfb1fd435d4",
    leadSource: "website",
  },
  {
    message: "I need a 2BHK apartment in Gachibowli. My name is Concurrent Test Three. My phone number is 9000000003. My budget is 80 lakhs.",
    sessionId: "day42-concurrent-003",
    businessId: "51f7395e-71a6-442e-8160-ecfb1fd435d4",
    leadSource: "website",
  },
];

async function testConcurrentChats() {
  const results = await Promise.all(
    requests.map(async (body) => {
      try {
        const response = await fetch(
          "http://localhost:3000/api/agent/chat",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }
        );

        const data = await response.json();

        return {
          sessionId: body.sessionId,
          status: response.status,
          success: data.success,
          error: data.error ?? null,
        };
      } catch (error) {
        return {
          sessionId: body.sessionId,
          error: error.message,
        };
      }
    })
  );

  console.table(results);
}

testConcurrentChats();
