import { NextResponse } from "next/server";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import {
  DynamoDBDocumentClient,
  GetCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";

const REGION =
  process.env.AWS_REGION ||
  process.env.NEXT_PUBLIC_AWS_REGION ||
  "ap-southeast-2";
const TABLE_NAME =
  process.env.DYNAMODB_USER_META_TABLE || "user_meta_information";

const docClient = DynamoDBDocumentClient.from(
  new DynamoDBClient({ region: REGION }),
  { marshallOptions: { removeUndefinedValues: true } },
);

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const uid = searchParams.get("uid");

    if (!uid) {
      return NextResponse.json({ error: "Missing uid" }, { status: 400 });
    }

    const res = await docClient.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { uid },
      }),
    );
    console.log("GET /api/profile response:", res);
    return NextResponse.json({ profile: res.Item ?? null });
  } catch (err) {
    console.error("GET /api/profile failed:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load profile" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { uid, ...updates } = body ?? {};

    if (!uid) {
      return NextResponse.json({ error: "Missing uid" }, { status: 400 });
    }

    const entries = Object.entries(updates).filter(([, v]) => v !== undefined);
    if (entries.length === 0) {
      return NextResponse.json({ success: true });
    }

    const names: Record<string, string> = {};
    const values: Record<string, unknown> = {};
    const clauses = entries.map(([key, val], i) => {
      const attrName = `#f${i}`;
      const attrVal = `:v${i}`;
      names[attrName] = key;
      values[attrVal] = val;
      return `${attrName} = ${attrVal}`;
    });

    await docClient.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { uid },
        UpdateExpression: `SET ${clauses.join(", ")}`,
        ExpressionAttributeNames: names,
        ExpressionAttributeValues: values,
      }),
    );

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("POST /api/profile failed:", err);
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to update profile",
      },
      { status: 500 },
    );
  }
}
