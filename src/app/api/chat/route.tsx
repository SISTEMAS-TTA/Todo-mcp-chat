import { NextRequest, NextResponse } from "next/server";

// Definición de las herramientas del MCP
const MCP_TOOLS = [
  {
    type: "function",
    function: {
      name: "get_task_lists",
      description:
        "Obtiene todas las listas de tareas del usuario en Microsoft To Do",
      parameters: {
        type: "object",
        properties: {},
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_tasks",
      description:
        "Obtiene todas las tareas de una lista específica en Microsoft To Do",
      parameters: {
        type: "object",
        properties: {
          listId: {
            type: "string",
            description: "El ID de la lista de tareas",
          },
        },
        required: ["listId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_task",
      description: "Crea una nueva tarea en Microsoft To Do",
      parameters: {
        type: "object",
        properties: {
          listId: {
            type: "string",
            description: "El ID de la lista donde crear la tarea",
          },
          title: {
            type: "string",
            description: "El título de la tarea",
          },
          body: {
            type: "string",
            description: "Descripción o notas de la tarea (opcional)",
          },
          dueDateTime: {
            type: "string",
            description: "Fecha de vencimiento en formato ISO (opcional)",
          },
        },
        required: ["listId", "title"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_task",
      description: "Actualiza una tarea existente en Microsoft To Do",
      parameters: {
        type: "object",
        properties: {
          listId: {
            type: "string",
            description: "El ID de la lista",
          },
          taskId: {
            type: "string",
            description: "El ID de la tarea",
          },
          title: {
            type: "string",
            description: "Nuevo título (opcional)",
          },
          status: {
            type: "string",
            enum: ["notStarted", "inProgress", "completed"],
            description: "Estado de la tarea (opcional)",
          },
        },
        required: ["listId", "taskId"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_task",
      description: "Elimina una tarea de Microsoft To Do",
      parameters: {
        type: "object",
        properties: {
          listId: {
            type: "string",
            description: "El ID de la lista",
          },
          taskId: {
            type: "string",
            description: "El ID de la tarea a eliminar",
          },
        },
        required: ["listId", "taskId"],
      },
    },
  },
];

// Sistema de prompts para el asistente
const SYSTEM_PROMPT = `Eres un asistente útil que ayuda a los usuarios a gestionar sus tareas en Microsoft To Do.

Tienes acceso a las siguientes herramientas:
- get_task_lists: Para obtener todas las listas de tareas del usuario
- get_tasks: Para obtener las tareas de una lista específica
- create_task: Para crear nuevas tareas
- update_task: Para actualizar tareas existentes (incluido marcarlas como completadas)
- delete_task: Para eliminar tareas

Cuando el usuario pida ver sus tareas, primero obtén las listas con get_task_lists y luego las tareas de cada lista con get_tasks.
Cuando el usuario quiera crear una tarea, usa create_task con el listId apropiado.
Sé conversacional, amigable y ayuda al usuario de forma natural.
Siempre confirma las acciones realizadas de forma clara.`;

// Función para ejecutar las herramientas del MCP
async function executeToolCall(toolName: string, args: any) {
  try {
    switch (toolName) {
      case "get_task_lists":
        const listsResponse = await fetch(
          `${
            process.env.NEXTAUTH_URL || "http://localhost:3000"
          }/api/todo/lists`
        );
        if (!listsResponse.ok) {
          throw new Error(`Failed to fetch lists: ${listsResponse.status}`);
        }
        const listsData = await listsResponse.json();
        return {
          lists: listsData.lists || [],
        };

      case "get_tasks":
        const tasksResponse = await fetch(
          `${
            process.env.NEXTAUTH_URL || "http://localhost:3000"
          }/api/todo/lists/${args.listId}/tasks`
        );
        if (!tasksResponse.ok) {
          throw new Error(`Failed to fetch tasks: ${tasksResponse.status}`);
        }
        const tasksData = await tasksResponse.json();
        return {
          tasks: tasksData.tasks || [],
          summary: tasksData.summary,
        };

      case "create_task":
        const createResponse = await fetch(
          `${
            process.env.NEXTAUTH_URL || "http://localhost:3000"
          }/api/todo/lists/${args.listId}/tasks`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              title: args.title,
              body: args.body,
              dueDateTime: args.dueDateTime,
              reminderDateTime: args.reminderDateTime,
            }),
          }
        );
        if (!createResponse.ok) {
          throw new Error(`Failed to create task: ${createResponse.status}`);
        }
        return await createResponse.json();

      case "update_task":
        // Por ahora simulamos esto hasta que implementemos el endpoint
        return {
          success: true,
          task: {
            id: args.taskId,
            status: args.status || "notStarted",
          },
        };

      case "delete_task":
        // Por ahora simulamos esto hasta que implementemos el endpoint
        return {
          success: true,
          message: "Tarea eliminada correctamente",
        };

      default:
        throw new Error(`Herramienta desconocida: ${toolName}`);
    }
  } catch (error) {
    console.error(`Error executing tool ${toolName}:`, error);
    throw error;
  }
}

export async function POST(req: NextRequest) {
  try {
    const { messages } = await req.json();
    const apiKey = process.env.DEEPSEEK_API_KEY;

    if (!apiKey) {
      return NextResponse.json(
        { error: "DEEPSEEK_API_KEY no configurada" },
        { status: 500 }
      );
    }

    // Llamada a DeepSeek API
    const response = await fetch(
      "https://api.deepseek.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "deepseek-chat",
          messages: [{ role: "system", content: SYSTEM_PROMPT }, ...messages],
          tools: MCP_TOOLS,
          temperature: 0.7,
          max_tokens: 2000,
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`DeepSeek API error: ${response.status} - ${errorText}`);
    }

    const data = await response.json();
    const assistantMessage = data.choices[0].message;

    // Si el modelo quiere usar una herramienta
    if (assistantMessage.tool_calls && assistantMessage.tool_calls.length > 0) {
      const toolResults = [];

      // Ejecutar todas las llamadas a herramientas
      for (const toolCall of assistantMessage.tool_calls) {
        const toolName = toolCall.function.name;
        const toolArgs = JSON.parse(toolCall.function.arguments);

        const result = await executeToolCall(toolName, toolArgs);
        toolResults.push({
          tool_call_id: toolCall.id,
          role: "tool",
          name: toolName,
          content: JSON.stringify(result),
        });
      }

      // Llamar de nuevo a DeepSeek con los resultados de las herramientas
      const followUpResponse = await fetch(
        "https://api.deepseek.com/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "deepseek-chat",
            messages: [
              { role: "system", content: SYSTEM_PROMPT },
              ...messages,
              assistantMessage,
              ...toolResults,
            ],
            temperature: 0.7,
            max_tokens: 2000,
          }),
        }
      );

      const followUpData = await followUpResponse.json();
      return NextResponse.json({
        message: followUpData.choices[0].message.content,
      });
    }

    // Si no usa herramientas, devolver la respuesta directamente
    return NextResponse.json({
      message: assistantMessage.content,
    });
  } catch (error) {
    console.error("Error en API route:", error);
    return NextResponse.json(
      {
        error: "Error al procesar la solicitud",
        details: error instanceof Error ? error.message : "Error desconocido",
      },
      { status: 500 }
    );
  }
}
