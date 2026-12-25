import { NextResponse } from "next/server";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  ScanCommand,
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

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const uid = typeof body?.uid === "string" ? body.uid.trim() : "";
    const code =
      typeof body?.inviteCode === "string"
        ? body.inviteCode.trim().toUpperCase()
        : "";

    if (!uid || !code) {
      return NextResponse.json(
        { error: "uid and inviteCode are required" },
        { status: 400 },
      );
    }

    // Find basket META matching inviteCode (fine for small/dev tables; add a GSI/lookup item for scale)
    let metaItem: Record<string, unknown> | undefined;
    let lastEvaluatedKey: Record<string, unknown> | undefined;

    do {
      const res = await docClient.send(
        new ScanCommand({
          TableName: TABLE_NAME,
          FilterExpression: "SK = :sk AND inviteCode = :code",
          ExpressionAttributeValues: {
            ":sk": "META",
            ":code": code,
          },
          ExclusiveStartKey: lastEvaluatedKey,
        }),
      );
      metaItem = res.Items?.[0] as Record<string, unknown> | undefined;
      if (metaItem) break;
      lastEvaluatedKey = res.LastEvaluatedKey as
        | Record<string, unknown>
        | undefined;
    } while (lastEvaluatedKey);

    if (!metaItem || typeof metaItem.PK !== "string") {
      return NextResponse.json(
        { error: "Invalid or expired invite code" },
        { status: 404 },
      );
    }

    const basketId =
      typeof metaItem.basketId === "string"
        ? metaItem.basketId
        : metaItem.PK.replace(/^BASKET#/, "");
    const now = new Date().toISOString();

    const existingMember = await docClient.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { PK: metaItem.PK, SK: `MEMBER#${uid}` },
      }),
    );

    if (!existingMember.Item) {
      await docClient.send(
        new PutCommand({
          TableName: TABLE_NAME,
          Item: {
            PK: metaItem.PK,
            SK: `MEMBER#${uid}`,
            GSI1PK: `USER#${uid}`,
            GSI1SK: metaItem.PK,
            basketId,
            uid,
            displayName:
              typeof body?.displayName === "string" && body.displayName.trim()
                ? body.displayName.trim()
                : undefined,
            role: "member",
            joinedAt: now,
          },
        }),
      );
    }

    return NextResponse.json({
      basket: {
        ...metaItem,
        role:
          typeof existingMember.Item?.role === "string"
            ? existingMember.Item.role
            : "member",
      },
    });
  } catch (err) {
    console.error("POST /api/baskets/join failed:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to join basket" },
      { status: 500 },
    );
  }
}
