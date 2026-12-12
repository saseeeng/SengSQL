package com.sengsql;

import com.google.gson.Gson;
import com.google.gson.JsonObject;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.InputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import com.google.gson.reflect.TypeToken;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.regex.Pattern;

/** Tiny HTTP API: /api/execute, /api/schema, /api/reset. No authentication. */
public class App {
    private static final Gson GSON = new Gson();
    private static final Pattern ID = Pattern.compile("[A-Za-z0-9-]{8,64}");

    public static void main(String[] args) throws Exception {
        int port = Integer.parseInt(System.getenv().getOrDefault("PORT", "8080"));
        Path dataDir = Path.of(System.getenv().getOrDefault("DATA_DIR", "data"));
        Files.createDirectories(dataDir);
        Workspaces ws = new Workspaces(dataDir);

        HttpServer server = HttpServer.create(new InetSocketAddress(port), 0);
        server.setExecutor(Executors.newFixedThreadPool(8));

        server.createContext("/api/execute", ex -> handle(ex, "POST", body -> {
            String id = workspaceId(body);
            String sql = body.has("sql") ? body.get("sql").getAsString() : "";
            return Map.of("results", ws.execute(id, sql));
        }));
        server.createContext("/api/schema", ex -> handle(ex, "POST", body ->
            Map.of("tables", ws.schema(workspaceId(body)))));
        server.createContext("/api/reset", ex -> handle(ex, "POST", body -> {
            ws.reset(workspaceId(body));
            return Map.of("ok", true);
        }));
        String exJson;
        try (InputStream in = App.class.getResourceAsStream("/exercises.json")) {
            exJson = new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
        List<Map<String, Object>> exercises = GSON.fromJson(exJson, new TypeToken<List<Map<String, Object>>>() {}.getType());
        server.createContext("/api/exercises", ex -> handle(ex, "GET", b -> {
            List<Map<String, Object>> pub = new ArrayList<>();
            for (Map<String, Object> e : exercises) {
                Map<String, Object> m = new LinkedHashMap<>(e);
                m.remove("solution"); m.remove("hint");
                pub.add(m);
            }
            return Map.of("exercises", pub);
        }));
        server.createContext("/api/hint", ex -> handle(ex, "POST", b -> {
            Map<String, Object> e = findExercise(exercises, b);
            return Map.of("hint", e.get("hint"), "solution", e.get("solution"));
        }));
        server.createContext("/api/check", ex -> handle(ex, "POST", b -> {
            Map<String, Object> e = findExercise(exercises, b);
            String sql = b.has("sql") ? b.get("sql").getAsString() : "";
            return ws.check(sql, (String) e.get("solution"), Boolean.TRUE.equals(e.get("ordered")));
        }));
        server.createContext("/api/health", ex -> handle(ex, "GET", b -> Map.of("status", "ok")));

        server.start();
        System.out.println("SengSQL API listening on http://localhost:" + port);
    }

    private static Map<String, Object> findExercise(List<Map<String, Object>> list, JsonObject body) {
        int id = body.has("exerciseId") ? body.get("exerciseId").getAsInt() : -1;
        for (Map<String, Object> e : list) if (((Number) e.get("id")).intValue() == id) return e;
        throw new IllegalArgumentException("Unknown exercise");
    }

    private static String workspaceId(JsonObject body) {
        String id = body.has("workspaceId") ? body.get("workspaceId").getAsString() : "";
        if (!ID.matcher(id).matches()) throw new IllegalArgumentException("Invalid workspaceId");
        return id;
    }

    interface Handler { Object apply(JsonObject body) throws Exception; }

    private static void handle(HttpExchange ex, String method, Handler h) throws IOException {
        int status = 200;
        Object out;
        try {
            ex.getResponseHeaders().add("Access-Control-Allow-Origin", "*");
            ex.getResponseHeaders().add("Access-Control-Allow-Headers", "Content-Type");
            if (ex.getRequestMethod().equals("OPTIONS")) { ex.sendResponseHeaders(204, -1); ex.close(); return; }
            if (!ex.getRequestMethod().equals(method)) { status = 405; out = Map.of("error", "Method not allowed"); }
            else {
                JsonObject body = new JsonObject();
                try (InputStream in = ex.getRequestBody()) {
                    String s = new String(in.readAllBytes(), StandardCharsets.UTF_8);
                    if (!s.isBlank()) body = GSON.fromJson(s, JsonObject.class);
                }
                out = h.apply(body);
            }
        } catch (IllegalArgumentException e) {
            status = 400; out = Map.of("error", e.getMessage());
        } catch (Exception e) {
            status = 500; out = Map.of("error", String.valueOf(e.getMessage()));
        }
        byte[] bytes = GSON.toJson(out).getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().add("Content-Type", "application/json; charset=utf-8");
        ex.sendResponseHeaders(status, bytes.length);
        ex.getResponseBody().write(bytes);
        ex.close();
    }
}

