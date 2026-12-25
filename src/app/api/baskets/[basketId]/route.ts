import { NextResponse } from "next/server";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  BatchWriteCommand,
  DynamoDBDocumentClient,
  GetCommand,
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

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export async function GET(
  req: Request,
  context: { params: Promise<{ basketId: string }> },
) {
  try {
    const { basketId } = await context.params;
    const uid = new URL(req.url).searchParams.get("uid")?.trim();

    if (!basketId) {
      return NextResponse.json({ error: "Missing basketId" }, { status: 400 });
    }

    const pk = `BASKET#${basketId}`;
    const metaRes = await docClient.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { PK: pk, SK: "META" },
      }),
    );

    if (!metaRes.Item) {
      return NextResponse.json({ error: "Basket not found" }, { status: 404 });
    }

    if (uid) {
      const memberRes = await docClient.send(
        new GetCommand({
          TableName: TABLE_NAME,
          Key: { PK: pk, SK: `MEMBER#${uid}` },
        }),
      );
      if (!memberRes.Item) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      return NextResponse.json({
        basket: { ...metaRes.Item, role: memberRes.Item.role ?? "member" },
      });
    }

    return NextResponse.json({ basket: metaRes.Item });
  } catch (err) {
    console.error("GET /api/baskets/[basketId] failed:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load basket" },
      { status: 500 },
    );
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ basketId: string }> },
) {
  try {
    const { basketId } = await context.params;
    const url = new URL(req.url);
    const queryUid = url.searchParams.get("uid")?.trim() || "";
    const body = await req.json().catch(() => ({}));
    const bodyUid = typeof body?.uid === "string" ? body.uid.trim() : "";
    const requesterUid = queryUid || bodyUid;

    if (!basketId) {
      return NextResponse.json({ error: "Missing basketId" }, { status: 400 });
    }

    const pk = `BASKET#${basketId}`;

    const metaRes = await docClient.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { PK: pk, SK: "META" },
      }),
    );

    if (!metaRes.Item) {
      return NextResponse.json({ error: "Basket not found" }, { status: 404 });
    }

    if (
      requesterUid &&
      typeof metaRes.Item.ownerUid === "string" &&
      metaRes.Item.ownerUid !== requesterUid
    ) {
      return NextResponse.json(
        { error: "Only the basket owner can delete this basket" },
        { status: 403 },
      );
    }

    const keysToDelete: { PK: string; SK: string }[] = [];
    let lastEvaluatedKey: Record<string, unknown> | undefined;

    do {
      const queryRes = await docClient.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          KeyConditionExpression: "PK = :pk",
          ExpressionAttributeValues: { ":pk": pk },
          ProjectionExpression: "PK, SK",
          ExclusiveStartKey: lastEvaluatedKey,
        }),
      );

      for (const item of queryRes.Items ?? []) {
        if (typeof item.PK === "string" && typeof item.SK === "string") {
          keysToDelete.push({ PK: item.PK, SK: item.SK });
        }
      }

      lastEvaluatedKey = queryRes.LastEvaluatedKey as
        | Record<string, unknown>
        | undefined;
    } while (lastEvaluatedKey);

    for (const batch of chunkArray(keysToDelete, 25)) {
      let unprocessed = batch.map((Key) => ({
        DeleteRequest: { Key },
      }));

      while (unprocessed.length > 0) {
        const res = await docClient.send(
          new BatchWriteCommand({
            RequestItems: {
              [TABLE_NAME]: unprocessed,
            },
          }),
        );

        const nextUnprocessed = res.UnprocessedItems?.[TABLE_NAME];
        unprocessed = Array.isArray(nextUnprocessed)
          ? (nextUnprocessed as typeof unprocessed)
          : [];
      }
    }

    return NextResponse.json({
      deleted: true,
      basketId,
      deletedCount: keysToDelete.length,
    });
  } catch (err) {
    console.error("DELETE /api/baskets/[basketId] failed:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete basket" },
      { status: 500 },
    );
  }
}
