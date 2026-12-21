import { NextResponse } from "next/server";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  ScanCommand,
} from "@aws-sdk/lib-dynamodb";
import type { ProductSchema } from "@/types/product";

const REGION =
  process.env.AWS_REGION || process.env.NEXT_PUBLIC_AWS_REGION || "ap-southeast-2";
const TABLE_NAME = process.env.DYNAMODB_PRODUCTS_TABLE || "crewbasket_products";

const docClient = DynamoDBDocumentClient.from(
  new DynamoDBClient({ region: REGION }),
  { marshallOptions: { removeUndefinedValues: true } },
);

function toProductSchema(raw: Record<string, unknown>): ProductSchema {
  const productId = String(raw.product_id ?? "");
  return {
    id: String(raw.id ?? productId),
    product_id: productId,
    product_name: String(raw.product_name ?? ""),
    category: String(raw.category ?? ""),
    discounted_price: String(raw.discounted_price ?? ""),
    actual_price: String(raw.actual_price ?? ""),
    discount_percentage: String(raw.discount_percentage ?? ""),
    rating: String(raw.rating ?? ""),
    rating_count: String(raw.rating_count ?? ""),
    about_product: String(raw.about_product ?? ""),
    img_link: String(raw.img_link ?? ""),
    product_link: String(raw.product_link ?? ""),
    user_id: String(raw.user_id ?? ""),
    user_name: String(raw.user_name ?? ""),
    review_id: String(raw.review_id ?? ""),
    review_title: String(raw.review_title ?? ""),
    review_content: String(raw.review_content ?? ""),
  };
}

export async function GET() {
  try {
    const products: ProductSchema[] = [];
    let lastEvaluatedKey: Record<string, unknown> | undefined;

    do {
      const res = await docClient.send(
        new ScanCommand({
          TableName: TABLE_NAME,
          FilterExpression: "SK = :sk AND begins_with(PK, :pkPrefix)",
          ExpressionAttributeValues: {
            ":sk": "META",
            ":pkPrefix": "PRODUCT#",
          },
          ExclusiveStartKey: lastEvaluatedKey,
        }),
      );

      for (const item of res.Items ?? []) {
        products.push(toProductSchema(item as Record<string, unknown>));
      }

      lastEvaluatedKey = res.LastEvaluatedKey as
        | Record<string, unknown>
        | undefined;
    } while (lastEvaluatedKey);

    return NextResponse.json({ products });
  } catch (err) {
    console.error("GET /api/products failed:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to fetch products" },
      { status: 500 },
    );
  }
}