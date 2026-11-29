import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { getGrokBotConnectorStatus } from "@/lib/mcp/status";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const status = await getGrokBotConnectorStatus();
  return NextResponse.json({
    ok: true,
    transport: "streamable-http",
    sdk: "@modelcontextprotocol/sdk",
    resource: status.mcpUrl,
    authorization: status.oauthAuthorize,
    grokBotVerified: status.grokBotVerified,
    grokBotNote: status.connection.value,
    tools: status.tools,
    lastMcpEvent: status.lastSuccessfulConnection
      ? { type: status.lastSuccessfulConnection.label, at: status.lastSuccessfulConnection.at }
      : null,
    lastToolExecution: status.lastToolExecution
      ? {
          tool: status.lastToolExecution.tool_name,
          ok: status.lastToolExecution.ok,
          at: status.lastToolExecution.created_at,
          error: status.lastToolExecution.error,
        }
      : null,
  });
}
