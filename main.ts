import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import axios from "axios";

const ALEGRA_URL = `https://api.alegra.com/api/v1`;
const CONTACTS_PATH = `/contacts`;
const LEDGER_API_TOKEN = 'EFaN4oHPWL42bWq4pGr4P1yaqBnMHfHs';
const LEDGER_M2M_TOKEN = 'eyJhbGciOiJSUzI1NiIsImtpZCI6IjU1NzhjMzkzLWJhNTItNGNlNS1hNzRhLTY3MzNlNTdlZTI1YSIsInR5cCI6IkpXVCJ9.eyJzY29wZSI6Imw6bGVkciIsInN1YiI6ImJkNTc5MDlkLWNhMzMtNGJkMC1hYzBmLWNhMzZlMzkwZDI3NiIsImlzcyI6ImF1dGgtYXBpLmFsZWdyYS5jb20iLCJpYXQiOjE3Mzk5Nzg1MDgsImV4cCI6MTE3MTczNDAyMiwianRpIjoiZjhlNWY3NGYtMDZlMy00MzViLWIxMWMtNGZhYzNkNDY2YTdiIn0.Fplbpr_dRL7kZJW2K6uZ7TwLI_rQ0mfn1cEXkJqSMdnlt6NR3_5De07V4CSw7yP6DSqNpsQ26JqUlg8axyQfkd_MgFlVb6vZhO-1k5dpicMLl7X8wuHgcAnUCmiP4CaLC5BQz9kpO_4-GN2gz4d38olhMileCDnFVN9_dT6AX9yUIsbI74F3rp3buvLoqStIBnFXoZ98lcVOJIO3CR_3FBvxucZ2Z2bTaHQjeevb-1gbkYkTQhnNZA9kybZ4cAdzajwaZfWNwJd0Gxi7-_LxjDTBia60x9HQooeo_Q5ZeRXa8EcK-OhBSMpnHDC6t4lxr_hb1i8H0AhqIetHbWxWKA';
const LEDGER_API_URL = 'https://ledger-api.alegra.com/v2'
const SUMMARY_PATH = 'journals/categories/summary-by-client-and-category'

type Summary= {
  idCompany: string
  idCategory: string
  totalCredit: string
  totalDebit: string
  idClient: string
  }

const server = new McpServer({
  name: "first-mcp-server",
  version: "1.0.0",
  description: "My first MCP server",
});

const getClientsId = async (name: string) => {
  const queryParams = {
    order_field: "name",
    order_direction: "ASC",
    type: "client",
    fields: "idGlobal",
    name,
  };

  // Construir la URL con los parámetros de consulta
  const url = `${ALEGRA_URL}${CONTACTS_PATH}`;
  const params = new URLSearchParams(queryParams);
  const urlWithParams = `${url}?${params.toString()}`;
  const response = await axios.get<{name: string, idGlobal: string}[]>(urlWithParams, {
    headers: {
      Authorization:
        "Basic " +
        Buffer.from("gustavo.valmana@alegra.com:9479178f303e133d5240").toString(
          "base64"
        ),
      "Content-Type": "application/json",
      Accept: "application/json",
    },
  });
  return response.data;
};

const getClientsSummary = async (clients: {idGlobal: string, name: string}[], fromDate?: string, toDate?: string) => {
  const Authorization = `Bearer ${LEDGER_M2M_TOKEN}`;
  const idCompany = '1324413';
  const results = await Promise.all(
    clients.map(async (client) => {
      const queryParams = {
        idCompany,
        idClient: client.idGlobal,
        fromDate,
        toDate
      };
      // Construir la URL con los parámetros de consulta
      const url = `${LEDGER_API_URL}/${SUMMARY_PATH}`;
      const response = await axios.get<Summary[]>(url, {
        headers: {
          Authorization,
          "Content-Type": "application/json",
          Accept: "application/json",
          "x-access-key": LEDGER_API_TOKEN
        },
        params: queryParams
      });
      const data =  response.data;
      return {
        idClient: client.idGlobal,
        name: client.name,
        summary: data.map((item) => ({
          idCategory: item.idCategory,
          totalCredit: item.totalCredit,
          totalDebit: item.totalDebit,
        }))
      };
    })
  );
  return results;
}

// Definir las herramientas del servidor
server.tool(
  "fetch-summary-by-client-name",
  "Tool to fetch summary of a client by name",
  {
    name: z.string().describe("The Client Name"),
    fromDate: z.string().describe("The From Date").optional(),
    toDate: z.string().describe("The To Date").optional()
  },
  async ({ name, fromDate, toDate }) => {
    const clientsData = await getClientsId(name);
    if (clientsData.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: `No se encontró el cliente ${name}`,
          },
        ],
      };
    }
    const summaryData = await getClientsSummary(clientsData, fromDate, toDate);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(summaryData, null, 2),
        },
      ],
    };
  }
);

// Escuchar las conexiones
const transport = new StdioServerTransport();

// Iniciar el servidor
await server.connect(transport);
