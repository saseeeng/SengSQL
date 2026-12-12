"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { checkAnswer, execute, Exercise, exercises as fetchExercises, getHint, reset, schema, StmtResult, Table } from "@/lib/api";
import { EXAMPLES } from "@/lib/examples";
import { TIPS } from "@/lib/tips";

type SavedScript = { id: string; name: string; sql: string };
type SideTab = "tables" | "exercises" | "tips" | "examples" | "scripts" | "history";

const DEFAULT_SQL = "-- Press Ctrl+Enter (or click Run) to execute\nSELECT * FROM employees;";

function csv(r: StmtResult) {
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [r.columns!.map(esc).join(","), ...r.rows!.map((row) => row.map(esc).join(","))].join("\n");
}

export default function Home() {
  const [sql, setSql] = useState(DEFAULT_SQL);
  const [results, setResults] = useState<StmtResult[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [tables, setTables] = useState<Table[]>([]);
  const [side, setSide] = useState<SideTab>("tables");
  const [bottom, setBottom] = useState<"result" | "output">("result");
  const [scripts, setScripts] = useState<SavedScript[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const ta = useRef<HTMLTextAreaElement>(null);
  const [exList, setExList] = useState<Exercise[]>([]);
  const [current, setCurrent] = useState<Exercise | null>(null);
  const [solved, setSolved] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [hintText, setHintText] = useState("");
  const [dark, setDark] = useState(false);

  const refreshSchema = useCallback(() => {
    schema().then((r) => setTables(r.tables)).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    try {
      setScripts(JSON.parse(localStorage.getItem("sengsql.scripts") || "[]"));
      setHistory(JSON.parse(localStorage.getItem("sengsql.history") || "[]"));
      const last = localStorage.getItem("sengsql.current");
      if (last) setSql(last);
      setSolved(JSON.parse(localStorage.getItem("sengsql.solved") || "[]"));
      const d = localStorage.getItem("sengsql.dark") === "1";
      setDark(d);
    } catch {}
    refreshSchema();
    fetchExercises().then((r) => setExList(r.exercises)).catch(() => {});
  }, [refreshSchema]);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("sengsql.dark", dark ? "1" : "0");
  }, [dark]);

  const openExercise = (e: Exercise) => {
    setCurrent(e); setFeedback(null); setHintText("");
    setSql(`-- Exercise ${e.id}: ${e.title}\n`);
  };
  const check = async () => {
    if (!current) return;
    try {
      const r = await checkAnswer(current.id, sql);
      setFeedback({ ok: r.correct, text: r.message });
      if (r.correct && !solved.includes(current.id)) {
        const s = [...solved, current.id];
        setSolved(s);
        localStorage.setItem("sengsql.solved", JSON.stringify(s));
      }
    } catch (e) { setFeedback({ ok: false, text: (e as Error).message }); }
  };
  const showHint = async (solution: boolean) => {
    if (!current) return;
    const r = await getHint(current.id);
    setHintText(solution ? `Solution:\n${r.solution}` : `Hint: ${r.hint}`);
  };

  useEffect(() => { localStorage.setItem("sengsql.current", sql); }, [sql]);

  const run = useCallback(async () => {
    const el = ta.current;
    const selected = el && el.selectionStart !== el.selectionEnd ? sql.slice(el.selectionStart, el.selectionEnd) : sql;
    if (!selected.trim()) return;
    setRunning(true); setError("");
    try {
      const { results } = await execute(selected);
      setResults(results);
      setBottom(results.some((r) => r.type === "query") ? "result" : "output");
      const h = [selected.trim(), ...history.filter((x) => x !== selected.trim())].slice(0, 50);
      setHistory(h);
      localStorage.setItem("sengsql.history", JSON.stringify(h));
      if (results.some((r) => r.type !== "query")) refreshSchema();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRunning(false);
    }
  }, [sql, history, refreshSchema]);

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); run(); }
    else if (e.key === "Tab") {
      e.preventDefault();
      const t = e.currentTarget, s = t.selectionStart;
      setSql(sql.slice(0, s) + "  " + sql.slice(t.selectionEnd));
      requestAnimationFrame(() => t.setSelectionRange(s + 2, s + 2));
    }
  };

  const saveScript = () => {
    const name = prompt("Script name:");
    if (!name) return;
    const next = [{ id: crypto.randomUUID(), name, sql }, ...scripts];
    setScripts(next);
    localStorage.setItem("sengsql.scripts", JSON.stringify(next));
    setSide("scripts");
  };
  const deleteScript = (id: string) => {
    const next = scripts.filter((s) => s.id !== id);
    setScripts(next);
    localStorage.setItem("sengsql.scripts", JSON.stringify(next));
  };

  const resetDb = async () => {
    if (!confirm("Reset your database to the original sample data? All your changes will be lost.")) return;
    await reset(); setResults([]); refreshSchema();
  };

  const download = (r: StmtResult) => {
    const url = URL.createObjectURL(new Blob([csv(r)], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url; a.download = "result.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  const queryResults = results.filter((r) => r.type === "query");
  const lines = sql.split("\n").length;

  return (
    <div className="app">
      <header>
        <div className="brand">Seng<span>SQL</span> <small>SQLite practice playground</small></div>
        <div className="actions">
          <button className="primary" onClick={run} disabled={running}>▶ {running ? "Running…" : "Run"}</button>
          <button onClick={() => { setSql(""); ta.current?.focus(); }}>Clear</button>
          <button onClick={saveScript}>Save</button>
          <button onClick={() => setDark(!dark)}>{dark ? "☀" : "🌙"}</button>
          <button className="danger" onClick={resetDb}>Reset DB</button>
        </div>
      </header>

      <div className="main">
        <aside>
          <nav>
            {(["tables", "exercises", "tips", "examples", "scripts", "history"] as SideTab[]).map((t) => (
              <button key={t} className={side === t ? "active" : ""} onClick={() => setSide(t)}>{t}</button>
            ))}
          </nav>
          <div className="side-body">
            {side === "tables" && (
              <>
                {tables.length === 0 && <p className="muted">No tables.</p>}
                {tables.map((t) => (
                  <div key={t.name}>
                    <div className="tbl" onClick={() => setOpen({ ...open, [t.name]: !open[t.name] })}>
                      {open[t.name] ? "▾" : "▸"} {t.kind === "view" ? "👁" : "▦"} {t.name}
                    </div>
                    {open[t.name] && (
                      <ul className="cols">
                        {t.columns.map((c) => (
                          <li key={c.name}>
                            {c.pk && <b title="Primary key">🔑 </b>}{c.name} <em>{c.type}</em>
                          </li>
                        ))}
                        <li><a onClick={() => setSql(`SELECT * FROM ${t.name};`)}>select *</a></li>
                      </ul>
                    )}
                  </div>
                ))}
              </>
            )}
            {side === "exercises" && (
              <>
                <p className="muted">Solved {solved.length} / {exList.length}</p>
                {exList.length === 0 && <p className="muted">Could not load exercises.</p>}
                {exList.map((e) => (
                  <div key={e.id} className={`item ${current?.id === e.id ? "sel" : ""}`} onClick={() => openExercise(e)}>
                    {solved.includes(e.id) ? "✅" : "⬜"} {e.id}. {e.title}
                    <span className={`lvl ${e.level}`}>{e.level}</span>
                  </div>
                ))}
              </>
            )}
            {side === "tips" && TIPS.map((t) => (
              <div key={t.title} className="tip">
                <b>{t.title}</b>
                <div>{t.body}</div>
                {t.sql && <a onClick={() => setSql(t.sql!)}>Try it</a>}
              </div>
            ))}
            {side === "examples" && EXAMPLES.map((e) => (
              <div key={e.title} className="item" onClick={() => setSql(e.sql)}>{e.title}</div>
            ))}
            {side === "scripts" && (
              <>
                {scripts.length === 0 && <p className="muted">No saved scripts. Click “Save”.</p>}
                {scripts.map((s) => (
                  <div key={s.id} className="item" onClick={() => setSql(s.sql)}>
                    {s.name}
                    <span className="x" onClick={(e) => { e.stopPropagation(); deleteScript(s.id); }}>✕</span>
                  </div>
                ))}
              </>
            )}
            {side === "history" && (
              <>
                {history.length === 0 && <p className="muted">No history yet.</p>}
                {history.map((h, i) => (
                  <div key={i} className="item mono" title={h} onClick={() => setSql(h)}>{h.slice(0, 80)}</div>
                ))}
              </>
            )}
          </div>
        </aside>

        <section className="work">
          {current && (
            <div className="exbox">
              <div className="exhead">
                <b>Exercise {current.id}: {current.title}</b> <span className={`lvl ${current.level}`}>{current.level}</span>
                <span className="exbtns">
                  <button className="primary" onClick={check}>✔ Check answer</button>
                  <button onClick={() => showHint(false)}>Hint</button>
                  <button onClick={() => showHint(true)}>Solution</button>
                  <button onClick={() => setCurrent(null)}>✕</button>
                </span>
              </div>
              <div>{current.description.split("`").map((p, i) => (i % 2 ? <code key={i}>{p}</code> : p))}</div>
              {hintText && <pre className="hint-box">{hintText}</pre>}
              {feedback && <div className={`msg ${feedback.ok ? "ok" : "err"}`}>{feedback.text}</div>}
            </div>
          )}
          <div className="editor">
            <div className="gutter">{Array.from({ length: lines }, (_, i) => <div key={i}>{i + 1}</div>)}</div>
            <textarea
              ref={ta} value={sql} spellCheck={false}
              onChange={(e) => setSql(e.target.value)} onKeyDown={onKey}
              placeholder="Write SQL here…"
            />
          </div>

          <div className="results">
            <div className="tabs">
              <button className={bottom === "result" ? "active" : ""} onClick={() => setBottom("result")}>Query Result</button>
              <button className={bottom === "output" ? "active" : ""} onClick={() => setBottom("output")}>Script Output</button>
              <span className="hint">Ctrl+Enter to run • select text to run only the selection</span>
            </div>
            <div className="res-body">
              {error && <div className="msg err">{error}</div>}
              {bottom === "result" && (
                <>
                  {queryResults.length === 0 && !error && <p className="muted">Run a SELECT query to see results here.</p>}
                  {queryResults.map((r, idx) => (
                    <div key={idx} className="grid-wrap">
                      <div className="grid-bar">
                        <span>{r.message} • {r.elapsedMs.toFixed(1)} ms</span>
                        <button onClick={() => download(r)}>⬇ CSV</button>
                      </div>
                      <table>
                        <thead><tr>{r.columns!.map((c, i) => <th key={i}>{c}</th>)}</tr></thead>
                        <tbody>
                          {r.rows!.map((row, ri) => (
                            <tr key={ri}>{row.map((v, ci) => <td key={ci} className={v === null ? "null" : ""}>{v === null ? "NULL" : String(v)}</td>)}</tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </>
              )}
              {bottom === "output" && (
                <>
                  {results.length === 0 && !error && <p className="muted">No output yet.</p>}
                  {results.map((r, i) => (
                    <div key={i} className={`msg ${r.type === "error" ? "err" : "ok"}`}>
                      <pre className="stmt">{r.sql.length > 200 ? r.sql.slice(0, 200) + "…" : r.sql}</pre>
                      {r.message} <small>({r.elapsedMs.toFixed(1)} ms)</small>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

