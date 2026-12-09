const url =
  "http://localhost:3000/api/inventory/a2bd19da-fe11-4418-915a-81522017584b/reserve";

const payload = {
  businessId: "51f7395e-71a6-442e-8160-ecfb1fd435d4",
  quantity: 1,
};

async function reserveInventory(requestNumber) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  return {
    request: requestNumber,
    status: response.status,
    result: data,
  };
}

const results = await Promise.all([
  reserveInventory(1),
  reserveInventory(2),
]);

console.log(JSON.stringify(results, null, 2));