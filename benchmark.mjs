import { fork } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";

const password = randomUUID();
const server = fork("./server.mjs", [], {
  env: {
    ...process.env,
    PORT: "0",
    DATA_DIR: mkdtempSync(join(tmpdir(), "bj-load-")),
    TEACHER_PASSWORD: password,
  },
});
const samples = new Map();
let missing = 0;
try {
  const [port] = await once(server, "message");
  const url = "http://127.0.0.1:" + port + "/api/";
  async function request(route, token = "", data = {}) {
    const start = performance.now();
    const response = await fetch(url + route, {
      method: "POST",
      headers: { Authorization: token },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(120000),
    });
    const body = await response.json();
    assert.ok(response.ok, body.error);
    const key = data.tab || route;
    if (!samples.has(key)) samples.set(key, []);
    samples.get(key).push(performance.now() - start);
    return body;
  }
  const teacher = (await request("login", "", { password })).token;
  const { code } = await request("create", teacher, {
    decks: 6,
    strategy: true,
    base: true,
    dynamic: true,
    highlight: true,
    expect: true,
  });
  const stream = await fetch(url + "events", {
    headers: { Authorization: teacher },
  });
  const reader = stream.body.getReader();
  const start = performance.now();
  const students = await Promise.all(
    Array.from({ length: 40 }, (_, i) =>
      request("join", "", { code, name: "Simulation " + i }),
    ),
  );
  const tables = [];
  await Promise.all(
    students.map(async ({ token }) => {
      for (let i = 0; i < 5; i++) {
        if (i === 1)
          tables.push(
            request("advice", token, { tab: "hard", kind: "dynamic" }).then(
              (rows) => {
                assert.equal(rows.length, 18);
                missing += rows
                  .slice(0, -1)
                  .flatMap((r) => r.cells)
                  .filter((x) => !x?.action).length;
              },
            ),
          );
        let p = await request("deal", token, { bet: 5 });
        while (!p.hand.done) {
          const current = await request("advice", token, {
            tab: "current",
            kind: "dynamic",
          });
          assert.ok(current.result?.action);
          p = await request(current.result.action, token, {
            shown: "dynamic",
            highlight: true,
            expect: true,
          });
        }
      }
    }),
  );
  console.log("Jeu (s)", ((performance.now() - start) / 1000).toFixed(2));
  await Promise.all(tables);
  const [room] = await request("rooms", teacher);
  assert.equal(room.players.length, 40);
  assert.ok(room.players.every((p) => p.history.length >= 5));
  await reader.cancel();
  console.log(
    "Total (s)",
    ((performance.now() - start) / 1000).toFixed(2),
    "Cases inattendues sans résultat",
    missing,
  );
  assert.equal(missing, 0);
  for (const [key, values] of samples) {
    values.sort((a, b) => a - b);
    console.log(
      key,
      values.length,
      ...[0.5, 0.95, 1].map((q) =>
        values[Math.ceil(q * values.length) - 1].toFixed(1),
      ),
    );
  }
} finally {
  server.kill();
}
