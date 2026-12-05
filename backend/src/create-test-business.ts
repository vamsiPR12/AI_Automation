import { prisma } from "./lib/prisma.js";

async function main() {
  const business = await prisma.business.create({
    data: {
      name: "Hyderabad Properties",
      industry: "Real Estate",
    },
  });

  console.log("Business created successfully:");
  console.log(business);
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });