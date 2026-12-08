import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { isPlatformAdmin } from "@/lib/auth/roles";
import { getGrokBotConnectorStatus } from "@/lib/mcp/status";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const status = await getGrokBotConnectorStatus();
  const publicBody = {
    ok: true,
    transport: "streamable-http",
    grokBotVerified: status.grokBotVerified,
  };

  const user = await getCurrentUser();
  if (!user || !isPlatformAdmin(user)) {
    return NextResponse.json(publicBody);
  }

  return NextResponse.json({
    ...publicBody,
    sdk: "@modelcontextprotocol/sdk",
    resource: status.mcpUrl,
    authorization: status.oauthAuthorize,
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
