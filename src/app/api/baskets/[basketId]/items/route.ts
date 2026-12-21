import { NextResponse } from "next/server";
import crypto from "crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  QueryCommand,
} from "@aws-sdk/lib-dynamodb";

const REGION =
  process.env.AWS_REGION ||
  process.env.NEXT_PUBLIC_AWS_REGION ||
  "ap-southeast-2";
const TABLE_NAME = process.env.DYNAMODB_BASKETS_TABLE || "crewbasket_data";

const docClient = DynamoDBDocumentClient.from(
  new DynamoDBClient({ region: REGION }),
  { marshallOptions: { removeUndefinedValues: true } },
);

async function getMemberRole(
  basketId: string,
  uid: string,
): Promise<string | null> {
  const res = await docClient.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: {
        PK: `BASKET#${basketId}`,
        SK: `MEMBER#${uid}`,
      },
    }),
  );
  return typeof res.Item?.role === "string" ? res.Item.role : null;
}

export async function GET(
  req: Request,
  context: { params: Promise<{ basketId: string }> },
) {
  try {
    const { basketId } = await context.params;
    const uid = new URL(req.url).searchParams.get("uid")?.trim();

    if (!basketId || !uid) {
      return NextResponse.json(
        { error: "basketId and uid are required" },
        { status: 400 },
      );
    }

    const role = await getMemberRole(basketId, uid);
    if (!role) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const res = await docClient.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: "PK = :pk AND begins_with(SK, :prefix)",
        ExpressionAttributeValues: {
          ":pk": `BASKET#${basketId}`,
          ":prefix": "ITEM#",
        },
      }),
    );

    return NextResponse.json({ items: res.Items ?? [] });
  } catch (err) {
    console.error("GET /api/baskets/[basketId]/items failed:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load items" },
      { status: 500 },
    );
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ basketId: string }> },
) {
  try {
    const { basketId } = await context.params;
    const body = await req.json();
    const uid = typeof body?.uid === "string" ? body.uid.trim() : "";
    const productName =
      typeof body?.product_name === "string" && body.product_name.trim()
        ? body.product_name.trim()
        : typeof body?.title === "string"
          ? body.title.trim()
          : "";

    if (!basketId || !uid || !productName) {
      return NextResponse.json(
        { error: "basketId, uid, and product_name are required" },
        { status: 400 },
      );
    }

    const role = await getMemberRole(basketId, uid);
    if (!role || role === "viewer") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const itemId = crypto.randomUUID();
    const now = new Date().toISOString();
    const qty =
      typeof body?.qty === "number" && Number.isFinite(body.qty) && body.qty > 0
        ? body.qty
        : 1;

    const item = {
      PK: `BASKET#${basketId}`,
      SK: `ITEM#${itemId}`,
      basketId,
      itemId,
      product_name: productName,
      qty,
      checked: Boolean(body?.checked),
      productId:
        typeof body?.productId === "string" ? body.productId : undefined,
      addedByUid: uid,
      createdAt: now,
      updatedAt: now,
    };

    await docClient.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: item,
      }),
    );

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    console.error("POST /api/baskets/[basketId]/items failed:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to add item" },
      { status: 500 },
    );
  }
}
