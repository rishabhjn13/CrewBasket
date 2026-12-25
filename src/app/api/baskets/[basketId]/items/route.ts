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

    const rawProductId =
      typeof body?.product_id === "string" && body.product_id.trim()
        ? body.product_id.trim()
        : typeof body?.productId === "string" && body.productId.trim()
          ? body.productId.trim()
          : "";
    const itemId = rawProductId || crypto.randomUUID();
    const now = new Date().toISOString();

    const rawQty =
      typeof body?.quantity === "number"
        ? body.quantity
        : typeof body?.qty === "number"
          ? body.qty
          : 1;
    const quantity = Number.isFinite(rawQty) && rawQty > 0 ? rawQty : 1;

    const discountedPrice =
      body?.discounted_price !== undefined && body?.discounted_price !== null
        ? String(body.discounted_price)
        : "";
    const actualPrice =
      body?.actual_price !== undefined && body?.actual_price !== null
        ? String(body.actual_price)
        : discountedPrice;
    const imgLink =
      typeof body?.img_link === "string" && body.img_link.trim()
        ? body.img_link.trim()
        : undefined;

    const item = {
      PK: `BASKET#${basketId}`,
      SK: `ITEM#${itemId}`,
      basketId,
      itemId,
      product_id: rawProductId || itemId,
      productId: rawProductId || undefined,
      product_name: productName,
      discounted_price: discountedPrice,
      actual_price: actualPrice,
      quantity,
      qty: quantity,
      img_link: imgLink,
      checked: Boolean(body?.checked),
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
