import { NextRequest, NextResponse } from "next/server";

export async function GET() {
  try {
    const accessToken = process.env.MSTODO_ACCESS_TOKEN;

    if (!accessToken) {
      return NextResponse.json(
        {
          error: "No access token found",
        },
        { status: 401 }
      );
    }

    // Obtener todas las listas de To Do
    const response = await fetch(
      "https://graph.microsoft.com/v1.0/me/todo/lists",
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Error fetching lists:", response.status, errorText);
      return NextResponse.json(
        {
          error: `Failed to fetch lists: ${response.status}`,
        },
        { status: response.status }
      );
    }

    const data = await response.json();

    // Obtener detalles adicionales para cada lista (número de tareas)
    const listsWithTaskCount = await Promise.all(
      data.value.map(async (list: any) => {
        try {
          const tasksResponse = await fetch(
            `https://graph.microsoft.com/v1.0/me/todo/lists/${list.id}/tasks`,
            {
              headers: {
                Authorization: `Bearer ${accessToken}`,
                "Content-Type": "application/json",
              },
            }
          );

          const tasksData = await tasksResponse.json();
          const completedTasks =
            tasksData.value?.filter((task: any) => task.status === "completed")
              .length || 0;
          const totalTasks = tasksData.value?.length || 0;

          return {
            ...list,
            taskCount: totalTasks,
            completedCount: completedTasks,
            pendingCount: totalTasks - completedTasks,
          };
        } catch (error) {
          console.error(`Error fetching tasks for list ${list.id}:`, error);
          return {
            ...list,
            taskCount: 0,
            completedCount: 0,
            pendingCount: 0,
          };
        }
      })
    );

    return NextResponse.json({
      lists: listsWithTaskCount,
      total: listsWithTaskCount.length,
    });
  } catch (error) {
    console.error("Lists endpoint error:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch lists",
      },
      { status: 500 }
    );
  }
}
