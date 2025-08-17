import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

// Definir el servidor MCP
const server = new McpServer({
  name: "first-mcp-server",
  version: "1.0.0",
  description: "My first MCP server",
});

// Definir las herramientas del servidor
server.tool(
  "fetch-weather",
  "Tool to fetch the weather for a given city",
  {
    city: z.string().describe("The City Name"),
  },
  async ({ city }) => {
    const response = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${city}&count=10&language=en&format=json`
    );
    const data = await response.json();
    if (data.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: `No se encontró la ciudad ${city}`,
          },
        ],
      };
    }
    const { latitude, longitude } = data.results[0];
    const weatherResponse = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&hourly=temperature_2m&current=is_day,precipitation,rain,temperature_2m`
    );
    const weatherData = await weatherResponse.json();
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(weatherData, null, 2),
        },
      ],
    };
  }
);

// Escuchar las conexiones
const transport = new StdioServerTransport();

// Iniciar el servidor
await server.connect(transport);
