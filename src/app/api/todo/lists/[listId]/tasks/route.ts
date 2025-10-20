import { NextRequest, NextResponse } from "next/server";

export async function GET(
  request: NextRequest,
  { params }: { params: { listId: string } }
) {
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

    const { listId } = params;

    // Obtener las tareas de la lista específica
    const response = await fetch(
      `https://graph.microsoft.com/v1.0/me/todo/lists/${listId}/tasks`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Error fetching tasks:", response.status, errorText);
      return NextResponse.json(
        {
          error: `Failed to fetch tasks: ${response.status}`,
        },
        { status: response.status }
      );
    }

    const data = await response.json();

    // Organizar las tareas por estado
    const tasks = data.value || [];
    const pendingTasks = tasks.filter(
      (task: any) => task.status !== "completed"
    );
    const completedTasks = tasks.filter(
      (task: any) => task.status === "completed"
    );

    return NextResponse.json({
      listId,
      tasks: tasks,
      pendingTasks,
      completedTasks,
      summary: {
        total: tasks.length,
        pending: pendingTasks.length,
        completed: completedTasks.length,
      },
    });
  } catch (error) {
    console.error("Tasks endpoint error:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch tasks",
      },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { listId: string } }
) {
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

    const { listId } = params;
    const body = await request.json();
    const { title, body: taskBody, dueDateTime, reminderDateTime } = body;

    if (!title) {
      return NextResponse.json(
        {
          error: "Task title is required",
        },
        { status: 400 }
      );
    }

    // Crear la nueva tarea
    const taskData: any = {
      title: title,
      body: {
        content: taskBody || "",
        contentType: "text",
      },
    };

    if (dueDateTime) {
      taskData.dueDateTime = {
        dateTime: dueDateTime,
        timeZone: "UTC",
      };
    }

    if (reminderDateTime) {
      taskData.reminderDateTime = {
        dateTime: reminderDateTime,
        timeZone: "UTC",
      };
    }

    const response = await fetch(
      `https://graph.microsoft.com/v1.0/me/todo/lists/${listId}/tasks`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(taskData),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Error creating task:", response.status, errorText);
      return NextResponse.json(
        {
          error: `Failed to create task: ${response.status}`,
        },
        { status: response.status }
      );
    }

    const newTask = await response.json();

    return NextResponse.json({
      success: true,
      task: newTask,
    });
  } catch (error) {
    console.error("Create task error:", error);
    return NextResponse.json(
      {
        error: "Failed to create task",
      },
      { status: 500 }
    );
  }
}
