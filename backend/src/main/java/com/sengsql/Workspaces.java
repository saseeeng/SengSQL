package com.sengsql;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.*;
import java.util.*;

/** One SQLite database file per browser workspace, seeded with sample tables. */
public class Workspaces {
    static final int MAX_ROWS = 1000;
    static final int TIMEOUT_SECONDS = 10;

    private final Path dir;
    private final String seed;

    public Workspaces(Path dir) throws IOException {
        this.dir = dir;
        try (InputStream in = Workspaces.class.getResourceAsStream("/seed.sql")) {
            this.seed = new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    private Connection open(String id) throws SQLException, IOException {
        Path file = dir.resolve(id + ".db");
        boolean fresh = !Files.exists(file);
        Connection c = DriverManager.getConnection("jdbc:sqlite:" + file.toAbsolutePath());
        try (Statement st = c.createStatement()) { st.execute("PRAGMA foreign_keys = ON"); }
        if (fresh) {
            for (String s : split(seed)) try (Statement st = c.createStatement()) { st.execute(s); }
        }
        return c;
    }

    public synchronized void reset(String id) throws IOException {
        Files.deleteIfExists(dir.resolve(id + ".db"));
    }

    public List<Map<String, Object>> execute(String id, String sql) throws Exception {
        List<Map<String, Object>> results = new ArrayList<>();
        try (Connection c = open(id)) {
            for (String stmt : split(sql)) {
                Map<String, Object> r = new LinkedHashMap<>();
                r.put("sql", stmt);
                long t0 = System.nanoTime();
                try (Statement st = c.createStatement()) {
                    st.setQueryTimeout(TIMEOUT_SECONDS);
                    st.setMaxRows(MAX_ROWS + 1);
                    if (st.execute(stmt)) {
                        ResultSet rs = st.getResultSet();
                        ResultSetMetaData md = rs.getMetaData();
                        int n = md.getColumnCount();
                        List<String> cols = new ArrayList<>();
                        for (int i = 1; i <= n; i++) cols.add(md.getColumnLabel(i));
                        List<List<Object>> rows = new ArrayList<>();
                        boolean truncated = false;
                        while (rs.next()) {
                            if (rows.size() >= MAX_ROWS) { truncated = true; break; }
                            List<Object> row = new ArrayList<>(n);
                            for (int i = 1; i <= n; i++) {
                                Object v = rs.getObject(i);
                                if (v instanceof byte[] b) v = "<BLOB " + b.length + " bytes>";
                                row.add(v);
                            }
                            rows.add(row);
                        }
                        r.put("type", "query");
                        r.put("columns", cols);
                        r.put("rows", rows);
                        r.put("truncated", truncated);
                        r.put("message", rows.size() + " row(s) returned" + (truncated ? " (limited to " + MAX_ROWS + ")" : ""));
                    } else {
                        int count = st.getUpdateCount();
                        r.put("type", "update");
                        String w = firstWord(stmt);
                        boolean dml = w.equals("INSERT") || w.equals("UPDATE") || w.equals("DELETE") || w.equals("REPLACE");
                        r.put("message", dml ? w + " executed. " + Math.max(count, 0) + " row(s) affected."
                                             : w + " executed successfully.");
                    }
                } catch (SQLException e) {
                    r.put("type", "error");
                    r.put("message", e.getMessage());
                }
                r.put("elapsedMs", (System.nanoTime() - t0) / 1_000_000.0);
                results.add(r);
                if ("error".equals(r.get("type"))) break; // stop script on first error
            }
        }
        return results;
    }

    public List<Map<String, Object>> schema(String id) throws Exception {
        List<Map<String, Object>> tables = new ArrayList<>();
        try (Connection c = open(id); Statement st = c.createStatement();
             ResultSet rs = st.executeQuery(
                 "SELECT name, type FROM sqlite_master WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%' ORDER BY name")) {
            List<String[]> names = new ArrayList<>();
            while (rs.next()) names.add(new String[]{rs.getString(1), rs.getString(2)});
            for (String[] t : names) {
                List<Map<String, Object>> cols = new ArrayList<>();
                try (Statement s2 = c.createStatement();
                     ResultSet ci = s2.executeQuery("PRAGMA table_info(\"" + t[0].replace("\"", "\"\"") + "\")")) {
                    while (ci.next()) {
                        Map<String, Object> col = new LinkedHashMap<>();
                        col.put("name", ci.getString("name"));
                        col.put("type", ci.getString("type"));
                        col.put("pk", ci.getInt("pk") > 0);
                        col.put("notNull", ci.getInt("notnull") > 0);
                        cols.add(col);
                    }
                }
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("name", t[0]); m.put("kind", t[1]); m.put("columns", cols);
                tables.add(m);
            }
        }
        return tables;
    }

    /** Run a single query against a pristine in-memory copy of the sample data; returns rows as normalized strings. */
    private List<List<String>> runFresh(String sql) throws SQLException {
        try (Connection c = DriverManager.getConnection("jdbc:sqlite::memory:")) {
            for (String s : split(seed)) try (Statement st = c.createStatement()) { st.execute(s); }
            List<String> stmts = split(sql);
            if (stmts.isEmpty()) throw new SQLException("Write a query first.");
            try (Statement st = c.createStatement()) {
                st.setQueryTimeout(TIMEOUT_SECONDS);
                for (int i = 0; i < stmts.size() - 1; i++) st.execute(stmts.get(i));
                if (!st.execute(stmts.get(stmts.size() - 1))) throw new SQLException("The last statement must be a SELECT query.");
                ResultSet rs = st.getResultSet();
                int n = rs.getMetaData().getColumnCount();
                List<List<String>> rows = new ArrayList<>();
                while (rs.next() && rows.size() < 10000) {
                    List<String> row = new ArrayList<>();
                    for (int i = 1; i <= n; i++) {
                        Object v = rs.getObject(i);
                        if (v == null) row.add("NULL");
                        else if (v instanceof Number num) row.add(String.format(Locale.ROOT, "%.4f", num.doubleValue()));
                        else row.add(v.toString());
                    }
                    rows.add(row);
                }
                return rows;
            }
        }
    }

    /** Compare the user's query result with the reference solution's result. */
    public Map<String, Object> check(String userSql, String solution, boolean ordered) {
        Map<String, Object> out = new LinkedHashMap<>();
        try {
            List<List<String>> expected = runFresh(solution);
            List<List<String>> actual = runFresh(userSql);
            String msg;
            if (!expected.isEmpty() && !actual.isEmpty() && expected.get(0).size() != actual.get(0).size())
                msg = "Not quite: expected " + expected.get(0).size() + " column(s) but got " + actual.get(0).size() + ".";
            else if (expected.size() != actual.size())
                msg = "Not quite: expected " + expected.size() + " row(s) but got " + actual.size() + ".";
            else {
                List<String> e = new ArrayList<>(), a = new ArrayList<>();
                for (List<String> r : expected) e.add(String.join("\u0001", r));
                for (List<String> r : actual) a.add(String.join("\u0001", r));
                if (!ordered) { Collections.sort(e); Collections.sort(a); }
                msg = e.equals(a) ? null : ordered && new HashSet<>(e).equals(new HashSet<>(a))
                        ? "Right rows, but the order is wrong." : "Not quite: the rows don't match the expected result.";
            }
            out.put("correct", msg == null);
            out.put("message", msg == null ? "Correct! 🎉 Your result matches the expected output." : msg);
        } catch (SQLException ex) {
            out.put("correct", false);
            out.put("message", "Error: " + ex.getMessage());
        }
        return out;
    }

    private static String firstWord(String s) {
        String[] p = s.trim().split("\\s+", 2);
        return p[0].toUpperCase();
    }

    /** Split a script on ';' while respecting quotes, comments and CREATE TRIGGER ... END blocks. */
    static List<String> split(String sql) {
        List<String> out = new ArrayList<>();
        StringBuilder cur = new StringBuilder();
        int i = 0, n = sql.length();
        boolean inTrigger = false;
        while (i < n) {
            char ch = sql.charAt(i);
            if (ch == '\'' || ch == '"' || ch == '`') {
                int j = i + 1;
                while (j < n) {
                    if (sql.charAt(j) == ch) {
                        if (j + 1 < n && sql.charAt(j + 1) == ch) { j += 2; continue; }
                        break;
                    }
                    j++;
                }
                cur.append(sql, i, Math.min(j + 1, n)); i = j + 1;
            } else if (ch == '-' && i + 1 < n && sql.charAt(i + 1) == '-') {
                while (i < n && sql.charAt(i) != '\n') i++;
            } else if (ch == '/' && i + 1 < n && sql.charAt(i + 1) == '*') {
                int e = sql.indexOf("*/", i + 2);
                i = e < 0 ? n : e + 2;
            } else if (ch == ';') {
                String s = cur.toString().trim();
                String up = s.toUpperCase();
                if (inTrigger && !up.endsWith("END")) { cur.append(ch); i++; continue; }
                inTrigger = false;
                if (!s.isEmpty()) out.add(s);
                cur.setLength(0); i++;
            } else {
                cur.append(ch); i++;
                if (!inTrigger && cur.length() < 40 && cur.toString().trim().toUpperCase().startsWith("CREATE TRIGGER")) inTrigger = true;
                if (!inTrigger && cur.length() < 40 && cur.toString().trim().toUpperCase().matches("CREATE\\s+TEMP(ORARY)?\\s+TRIGGER.*")) inTrigger = true;
            }
        }
        String s = cur.toString().trim();
        if (!s.isEmpty()) out.add(s);
        return out;
    }
}

