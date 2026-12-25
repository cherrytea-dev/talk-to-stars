import type { QueryResult } from "./queryEngine";
import type { QueryWorkerClient } from "./queryWorkerClient";

function csvCell(value: unknown): string {
  if (value == null) return "";
  const raw = typeof value === "object" ? JSON.stringify(value) : String(value);
  // Spreadsheet readers can evaluate catalogue names as formulas, even inside quotes.
  const text = typeof value === "string" && /^[\s]*[=+@-]|^[\t\r\n]/.test(raw) ? "'" + raw : raw;
  return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
}

export async function exportQueryCsv(result: QueryResult, client: Pick<QueryWorkerClient, "run">) {
  const columns = result.columns.filter((column) => column.field !== "id");
  const header = [
    "id",
    ...columns.map(({ field, unit }) => (unit ? field + " (" + unit + ")" : field)),
  ];
  const lines = [header.map(csvCell).join(",")];
  const query = { ...result.resolvedQuery.spec, limit: 1000 };
  // A displayed page can start in the middle. Re-run the same pinned query for a complete export.
  let page = result.offset === 0 && !result.nextCursor ? result : await client.run(query);
  for (;;) {
    for (const row of page.rows) {
      lines.push(
        [row.id, ...columns.map(({ field }) => Reflect.get(row.values, field))]
          .map(csvCell)
          .join(","),
      );
    }
    if (!page.nextCursor) break;
    page = await client.run(query, { cursor: page.nextCursor });
  }
  return lines.join("\r\n") + "\r\n";
}
