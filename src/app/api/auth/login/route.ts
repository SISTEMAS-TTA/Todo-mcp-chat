import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  const clientId = process.env.CLIENT_ID;
  const tenantId = process.env.TENANT_ID;

  if (!clientId || !tenantId) {
    return NextResponse.json(
      {
        error: "Missing client configuration",
      },
      { status: 500 }
    );
  }

  // URL de autorización de Microsoft
  const baseUrl = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/authorize`;
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: `${
      process.env.REDIRECT_URI || "http://localhost:3000/callback"
    }`,
    scope:
      "https://graph.microsoft.com/Tasks.ReadWrite https://graph.microsoft.com/User.Read",
    response_mode: "query",
  });

  const authUrl = `${baseUrl}?${params.toString()}`;

  return NextResponse.redirect(authUrl);
}
