import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  try {
    const accessToken = process.env.MSTODO_ACCESS_TOKEN;

    if (!accessToken) {
      return NextResponse.json(
        {
          authenticated: false,
          error: "No access token found",
        },
        { status: 401 }
      );
    }

    // Verificar si el token es válido haciendo una llamada simple a Microsoft Graph
    const response = await fetch("https://graph.microsoft.com/v1.0/me", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
    });

    if (response.ok) {
      const userData = await response.json();
      return NextResponse.json({
        authenticated: true,
        user: {
          displayName: userData.displayName,
          email: userData.mail || userData.userPrincipalName,
        },
      });
    } else {
      return NextResponse.json(
        {
          authenticated: false,
          error: "Token expired or invalid",
        },
        { status: 401 }
      );
    }
  } catch (error) {
    console.error("Auth status error:", error);
    return NextResponse.json(
      {
        authenticated: false,
        error: "Authentication check failed",
      },
      { status: 500 }
    );
  }
}
