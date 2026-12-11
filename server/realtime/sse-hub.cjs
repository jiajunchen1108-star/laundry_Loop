// Notify connected clients when their room snapshot needs a refresh.
function createSseHub() {
  const subscribers = new Set();

  function broadcast(frame) {
    for (const stream of subscribers) {
      if (!stream.destroyed && !stream.writableNeedDrain) stream.write(frame);
    }
  }

  return {
    subscribe(res) {
      res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8" });
      res.write("retry: 2000\n: connected\n\n");
      subscribers.add(res);
      res.once("close", () => subscribers.delete(res));
    },
    roomChanged: () => broadcast("event: room-changed\ndata: {}\n\n"),
    heartbeat: () => broadcast(": keep-alive\n\n"),
    close() {
      for (const stream of subscribers) stream.end();
    },
  };
}

module.exports = { createSseHub };
