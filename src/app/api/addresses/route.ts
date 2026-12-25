import { NextResponse } from "next/server";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
} from "@aws-sdk/lib-dynamodb";

const REGION =
  process.env.AWS_REGION ||
  process.env.NEXT_PUBLIC_AWS_REGION ||
  "ap-southeast-2";
const TABLE_NAME = process.env.DYNAMODB_ADDRESSES_TABLE || "user_addresses";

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

    const res = await docClient.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { uid },
      }),
    );

    const addresses = Array.isArray(res.Item?.addresses)
      ? res.Item.addresses
      : [];

    return NextResponse.json({ addresses });
  } catch (err) {
    console.error("GET /api/addresses failed:", err);
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to load addresses",
      },
      { status: 500 },
    );
  }
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    const { uid, addresses } = body ?? {};

    if (!uid || !Array.isArray(addresses)) {
      return NextResponse.json(
        { error: "uid and addresses array are required" },
        { status: 400 },
      );
    }

    await docClient.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: {
          uid,
          addresses,
          updatedAt: new Date().toISOString(),
        },
      }),
    );

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("PUT /api/addresses failed:", err);
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to save addresses",
      },
      { status: 500 },
    );
  }
}
