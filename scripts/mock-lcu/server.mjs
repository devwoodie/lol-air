// 127.0.0.1 빈 포트에 HTTPS + WSS. 실행(열기)마다 인증서·토큰을 새로 만든다.
import { randomBytes } from "node:crypto";
import { createServer } from "node:https";
import { generate } from "selfsigned";
import { WebSocketServer } from "ws";

async function createCertificate() {
  const pems = await generate([{ name: "commonName", value: "127.0.0.1" }], {
    keySize: 2048,
    algorithm: "sha256",
    notAfterDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
    extensions: [{ name: "subjectAltName", altNames: [{ type: 7, ip: "127.0.0.1" }] }],
  });
  return { key: pems.private, cert: pems.cert };
}

function isAuthorized(header, token) {
  const expected = `Basic ${Buffer.from(`riot:${token}`).toString("base64")}`;
  return header === expected;
}

function send(response, status, body) {
  if (body === undefined) {
    response.writeHead(status);
    response.end();
    return;
  }
  response.writeHead(status, { "content-type": "application/json" });
  response.end(JSON.stringify(body));
}

async function readJson(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const text = Buffer.concat(chunks).toString("utf8");
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * routes: [[method, 정규식, ({ params, body }) => ({ status, body })]].
 * 열린 서버의 { port, token, publish, close } 를 돌려준다.
 * publish(uri, data, eventType) 는 구독한 웹소켓에 [8, "OnJsonApiEvent", {...}] 를 보낸다.
 */
export async function openServer(routes) {
  const token = randomBytes(16).toString("base64url");
  const server = createServer(await createCertificate(), async (request, response) => {
    if (!isAuthorized(request.headers.authorization, token)) {
      send(response, 401, { message: "unauthorized" });
      return;
    }
    const path = (request.url ?? "").split("?")[0];
    for (const [method, pattern, handle] of routes) {
      const match = request.method === method ? pattern.exec(path) : null;
      if (!match) continue;
      const body = await readJson(request);
      const result = handle({ params: match.slice(1), body });
      send(response, result.status, result.body);
      return;
    }
    send(response, 404, { message: "not found" });
  });

  const sockets = new WebSocketServer({ noServer: true });
  const subscribers = new Set();
  server.on("upgrade", (request, socket, head) => {
    if (!isAuthorized(request.headers.authorization, token)) {
      socket.end("HTTP/1.1 401 Unauthorized\r\n\r\n");
      return;
    }
    sockets.handleUpgrade(request, socket, head, (client) => {
      client.on("message", (raw) => {
        try {
          const [opcode, topic] = JSON.parse(raw.toString());
          if (opcode === 5 && topic === "OnJsonApiEvent") subscribers.add(client);
        } catch {
          // WAMP 가 아닌 메시지는 무시
        }
      });
      client.on("close", () => subscribers.delete(client));
    });
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  return {
    port: server.address().port,
    token,
    publish(uri, data, eventType = "Update") {
      const message = JSON.stringify([8, "OnJsonApiEvent", { uri, eventType, data }]);
      subscribers.forEach((client) => client.send(message));
    },
    async close() {
      sockets.clients.forEach((client) => client.terminate());
      server.closeAllConnections();
      await new Promise((resolve) => server.close(() => resolve()));
    },
  };
}
