import fs from "node:fs";
import path from "node:path";
import { parse } from "csv-parse";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  BatchWriteCommand,
  DynamoDBDocumentClient,
} from "@aws-sdk/lib-dynamodb";
import { toProductDoc, type ProductDoc } from "@/lib/csv/product-mapper";

if (typeof process.loadEnvFile === "function") {
  for (const file of [".env.local", ".env"]) {
    const fullPath = path.resolve(process.cwd(), file);
    if (fs.existsSync(fullPath)) process.loadEnvFile(fullPath);
  }
}

const REGION =
  process.env.AWS_REGION ||
  process.env.NEXT_PUBLIC_AWS_REGION ||
  "ap-southeast-2";
const TABLE_NAME = process.env.DYNAMODB_PRODUCTS_TABLE || "crewbasket_products";
const BATCH_SIZE = 25;

const docClient = DynamoDBDocumentClient.from(
  new DynamoDBClient({ region: REGION }),
  { marshallOptions: { removeUndefinedValues: true } },
);

async function readProducts(csvPath: string, limit: number) {
  const products = new Map<string, ProductDoc>();
  const stream = fs.createReadStream(csvPath).pipe(
    parse({
      columns: true,
      bom: true,
      skip_empty_lines: true,
      relax_quotes: true,
      relax_column_count: true,
      trim: true,
    }),
  );

  for await (const row of stream) {
    const doc = toProductDoc(row as Record<string, string>);
    if (!doc || products.has(doc.product_id)) continue;
    products.set(doc.product_id, doc);
    if (products.size >= limit) {
      stream.destroy();
      break;
    }
  }
  return [...products.values()];
}

async function main() {
  const [, , csvArg, nArg, flag] = process.argv;
  const limit = Number(nArg);
  const dryRun = flag === "--dry-run";

  if (!csvArg || !Number.isInteger(limit) || limit <= 0) {
    console.error(
      "Usage: npx tsx scripts/seed-products-dynamodb.ts <csv-path> <n> [--dry-run]",
    );
    process.exit(1);
  }

  const products = await readProducts(path.resolve(csvArg), limit);
  console.log(`Loaded ${products.length} unique products from CSV.`);

  if (dryRun) {
    console.log("Dry run sample item:", {
      PK: `PRODUCT#${products[0]?.product_id}`,
      SK: "META",
      ...products[0],
    });
    return;
  }

  const now = new Date().toISOString();
  let uploaded = 0;

  for (let i = 0; i < products.length; i += BATCH_SIZE) {
    const chunk = products.slice(i, i + BATCH_SIZE);
    await docClient.send(
      new BatchWriteCommand({
        RequestItems: {
          [TABLE_NAME]: chunk.map((product) => ({
            PutRequest: {
              Item: {
                PK: `PRODUCT#${product.product_id}`,
                SK: "META",
                ...product,
                updatedAt: now,
              },
            },
          })),
        },
      }),
    );
    uploaded += chunk.length;
    console.log(`Uploaded ${uploaded}/${products.length} to ${TABLE_NAME}`);
  }
}

main().catch((err) => {
  console.error("DynamoDB seed failed:", err);
  process.exit(1);
});
