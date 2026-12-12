export type StmtResult = {
  sql: string;
  type: "query" | "update" | "error";
  columns?: string[];
  rows?: (string | number | null)[][];
  truncated?: boolean;
  message: string;
  elapsedMs: number;
};

export type Column = { name: string; type: string; pk: boolean; notNull: boolean };
export type Table = { name: string; kind: string; columns: Column[] };

export function getWorkspaceId(): string {
  let id = localStorage.getItem("sengsql.workspace");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("sengsql.workspace", id);
  }
  return id;
}

async function post<T>(path: string, body: object): Promise<T> {
  const res = await fetch(`/api/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ workspaceId: getWorkspaceId(), ...body }),
  });
  const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data as T;
}

export const execute = (sql: string) => post<{ results: StmtResult[] }>("execute", { sql });
export const schema = () => post<{ tables: Table[] }>("schema", {});
export const reset = () => post<{ ok: boolean }>("reset", {});

export type Exercise = { id: number; title: string; level: string; description: string; ordered: boolean };
export const exercises = () =>
  fetch("/api/exercises").then((r) => r.json() as Promise<{ exercises: Exercise[] }>);
export const checkAnswer = (exerciseId: number, sql: string) =>
  post<{ correct: boolean; message: string }>("check", { exerciseId, sql });
export const getHint = (exerciseId: number) =>
  post<{ hint: string; solution: string }>("hint", { exerciseId });


