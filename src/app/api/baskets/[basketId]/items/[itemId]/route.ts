import { NextResponse } from "next/server";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DeleteCommand,
  DynamoDBDocumentClient,
  GetCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";
import type { BasketItem } from "@/types/basket";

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

export async function PATCH(
  req: Request,
  context: { params: Promise<{ basketId: string; itemId: string }> },
) {
  try {
    const { basketId, itemId } = await context.params;
    const body = await req.json();
    const uid = typeof body?.uid === "string" ? body.uid.trim() : "";

    if (!basketId || !itemId || !uid) {
      return NextResponse.json(
        { error: "basketId, itemId, and uid are required" },
        { status: 400 },
      );
    }

    const role = await getMemberRole(basketId, uid);
    if (!role || role === "viewer") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const sets: string[] = ["updatedAt = :updatedAt"];
    const values: Record<string, unknown> = {
      ":updatedAt": new Date().toISOString(),
    };

    if (typeof body?.quantity === "number" && Number.isFinite(body.quantity)) {
      if (body.quantity <= 0) {
        await docClient.send(
          new DeleteCommand({
            TableName: TABLE_NAME,
            Key: {
              PK: `BASKET#${basketId}`,
              SK: `ITEM#${itemId}`,
            },
          }),
        );
        return NextResponse.json({ deleted: true, product_id: itemId });
      }
      sets.push("quantity = :quantity");
      values[":quantity"] = body.quantity;
    }

    if (typeof body?.discounted_price === "string") {
      sets.push("discounted_price = :discounted_price");
      values[":discounted_price"] = body.discounted_price;
    }

    if (typeof body?.actual_price === "string") {
      sets.push("actual_price = :actual_price");
      values[":actual_price"] = body.actual_price;
    }

    if (typeof body?.img_link === "string") {
      sets.push("img_link = :img_link");
      values[":img_link"] = body.img_link;
    }

    const res = await docClient.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: {
          PK: `BASKET#${basketId}`,
          SK: `ITEM#${itemId}`,
        },
        UpdateExpression: `SET ${sets.join(", ")}`,
        ExpressionAttributeValues: values,
        ConditionExpression: "attribute_exists(PK) AND attribute_exists(SK)",
        ReturnValues: "ALL_NEW",
      }),
    );

    const attrs = res.Attributes ?? {};
    const item: BasketItem = {
      product_id: String(attrs.product_id ?? itemId),
      product_name: String(attrs.product_name ?? ""),
      discounted_price: String(attrs.discounted_price ?? ""),
      actual_price: String(attrs.actual_price ?? ""),
      quantity: typeof attrs.quantity === "number" ? attrs.quantity : 1,
      img_link: typeof attrs.img_link === "string" ? attrs.img_link : undefined,
    };

    return NextResponse.json({ item });
  } catch (err: unknown) {
    if (
      typeof err === "object" &&
      err !== null &&
      "name" in err &&
      err.name === "ConditionalCheckFailedException"
    ) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }
    console.error("PATCH /api/baskets/[basketId]/items/[itemId] failed:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update item" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ basketId: string; itemId: string }> },
) {
  try {
    const { basketId, itemId } = await context.params;
    const uid = new URL(req.url).searchParams.get("uid")?.trim();

    if (!basketId || !itemId || !uid) {
      return NextResponse.json(
        { error: "basketId, itemId, and uid are required" },
        { status: 400 },
      );
    }

    const role = await getMemberRole(basketId, uid);
    if (!role || role === "viewer") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await docClient.send(
      new DeleteCommand({
        TableName: TABLE_NAME,
        Key: {
          PK: `BASKET#${basketId}`,
          SK: `ITEM#${itemId}`,
        },
        ConditionExpression: "attribute_exists(PK) AND attribute_exists(SK)",
      }),
    );

    return NextResponse.json({ deleted: true, product_id: itemId });
  } catch (err: unknown) {
    if (
      typeof err === "object" &&
      err !== null &&
      "name" in err &&
      err.name === "ConditionalCheckFailedException"
    ) {
      return NextResponse.json({ error: "Item not found" }, { status: 404 });
    }
    console.error("DELETE /api/baskets/[basketId]/items/[itemId] failed:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete item" },
      { status: 500 },
    );
  }
}
