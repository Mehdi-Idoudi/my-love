import { matchMaker, Server, WebSocketTransport } from "colyseus";
import type { IncomingMessage, ServerResponse } from "node:http";
import { DateRoom } from "./room";

const port = Number(process.env.PORT || process.env.GAME_PORT || 2567);
let ready = false;
const transport = new WebSocketTransport({ maxPayload: 4096 });
transport.getExpressApp().get("/health", (_request: IncomingMessage, response: ServerResponse) => {
  response.writeHead(ready ? 200 : 503, { "Content-Type": "application/json" });
  response.end(JSON.stringify({ ready }));
});
const server = new Server({ transport, greet: false });
server.define("date", DateRoom);
void server.listen(port, "0.0.0.0").then(async () => {
  await matchMaker.createRoom("date", { giftRoom: true });
  ready = true;
  console.log(`Colyseus listening on port ${port}`);
});
