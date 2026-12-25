import { NextResponse } from "next/server";
import crypto from "crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  QueryCommand,
  TransactWriteCommand,
} from "@aws-sdk/lib-dynamodb";

const REGION =
  process.env.AWS_REGION ||
  process.env.NEXT_PUBLIC_AWS_REGION ||
  "ap-southeast-2";
const TABLE_NAME = process.env.DYNAMODB_BASKETS_TABLE || "crewbasket_data";
const GSI1_NAME = "GST1";

const docClient = DynamoDBDocumentClient.from(
  new DynamoDBClient({ region: REGION }),
  { marshallOptions: { removeUndefinedValues: true } },
);

export async function GET(req: Request) {
  try {
    const uid = new URL(req.url).searchParams.get("uid")?.trim();
    if (!uid) {
      return NextResponse.json({ error: "Missing uid" }, { status: 400 });
    }

    const membershipRes = await docClient.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        IndexName: GSI1_NAME,
        KeyConditionExpression: "GSI1PK = :pk",
        ExpressionAttributeValues: {
          ":pk": `USER#${uid}`,
        },
      }),
    );

    const memberships = membershipRes.Items ?? [];
    if (memberships.length === 0) {
      return NextResponse.json({ baskets: [] });
    }

    const baskets = (
      await Promise.all(
        memberships.map(async (m) => {
          const basketId =
            typeof m.basketId === "string"
              ? m.basketId
              : String(m.PK ?? "").replace(/^BASKET#/, "");
          if (!basketId) return null;

          const metaRes = await docClient.send(
            new GetCommand({
              TableName: TABLE_NAME,
              Key: {
                PK: `BASKET#${basketId}`,
                SK: "META",
              },
            }),
          );

          if (!metaRes.Item) return null;
          return {
            ...metaRes.Item,
            role: m.role ?? "member",
          };
        }),
      )
    ).filter(Boolean);

    return NextResponse.json({ baskets });
  } catch (err) {
    console.error("GET /api/baskets failed:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load baskets" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const uid = typeof body?.uid === "string" ? body.uid.trim() : "";
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const type = body?.type === "shared" ? "shared" : "solo";

    if (!uid || !name) {
      return NextResponse.json(
        { error: "uid and name are required" },
        { status: 400 },
      );
    }

    const basketId = crypto.randomUUID();
    const now = new Date().toISOString();
    const pk = `BASKET#${basketId}`;

    const inviteCode =
      type === "shared"
        ? typeof body?.inviteCode === "string" && body.inviteCode.trim()
          ? body.inviteCode.trim().toUpperCase()
          : crypto.randomBytes(3).toString("hex").toUpperCase()
        : undefined;

    const metaItem = {
      PK: pk,
      SK: "META",
      basketId,
      name,
      type,
      ...(inviteCode ? { inviteCode } : {}),
      ownerUid: uid,
      createdAt: now,
      updatedAt: now,
    };

    const memberItem = {
      PK: pk,
      SK: `MEMBER#${uid}`,
      GSI1PK: `USER#${uid}`,
      GSI1SK: pk,
      basketId,
      uid,
      role: "owner",
      joinedAt: now,
    };

    await docClient.send(
      new TransactWriteCommand({
        TransactItems: [
          {
            Put: {
              TableName: TABLE_NAME,
              Item: metaItem,
            },
          },
          {
            Put: {
              TableName: TABLE_NAME,
              Item: memberItem,
            },
          },
        ],
      }),
    );

    return NextResponse.json(
      {
        basket: {
          ...metaItem,
          role: "owner",
        },
      },
      { status: 201 },
    );
  } catch (err) {
    console.error("POST /api/baskets failed:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create basket" },
      { status: 500 },
    );
  }
}
