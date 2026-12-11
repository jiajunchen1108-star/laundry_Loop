// Refreshes remote room data and follows the selected connection mode.
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchResidentState, fetchServerState, isMark1State } from "../services/api";

export function useRemoteRoomSync({ hydrated, dataSource, endpoint, residentMode }) {
  const [syncStatus, setSyncStatus] = useState({ ok: true, error: "" });
  const [remoteRoom, setRemoteRoom] = useState(null);
  const connectionRef = useRef(null);
  const refreshRoom = useCallback(() => {
    const connection = connectionRef.current;
    if (connection && connection.endpoint !== "mock") return connection.refresh();
  }, []);

  useEffect(() => {
    if (!hydrated || dataSource !== "nodered") return;
    const connection = { endpoint, revision: 0, reading: false, writing: false, writable: false, refreshPending: false, refresh };
    connectionRef.current = connection;
    setSyncStatus({ ok: true, error: "" });
    let timer;

    function refresh() {
      if (connectionRef.current !== connection) return;
      clearTimeout(timer);
      if (connection.reading || connection.writing) {
        connection.refreshPending = true;
        return;
      }
      connection.refreshPending = false;
      return syncOnce();
    }

    async function syncOnce() {
      const revision = connection.revision;
      connection.reading = true;
      try {
        const remote = residentMode ? await fetchResidentState(endpoint) : await fetchServerState(endpoint);
        if (connectionRef.current !== connection || revision !== connection.revision) return;
        connection.writable = !isMark1State(remote);
        setRemoteRoom({ endpoint, state: remote, receivedAt: Date.now() });
        setSyncStatus({ ok: true, error: "" });
      } catch (err) {
        if (connectionRef.current !== connection || revision !== connection.revision) return;
        const failedAt = Date.now();
        setRemoteRoom(last => last?.endpoint === endpoint && !last.frozenAt && isMark1State(last.state)
          ? { ...last, frozenAt: failedAt } : last);
        setSyncStatus({ ok: false, error: err?.message || "Sync failed" });
      } finally {
        connection.reading = false;
        if (connectionRef.current === connection && endpoint !== "mock") {
          if (connection.refreshPending && !connection.writing) refresh();
          else timer = setTimeout(refresh, 2000);
        }
      }
    }

    refresh();
    return () => {
      if (connectionRef.current === connection) connectionRef.current = null;
      clearTimeout(timer);
    };
  }, [hydrated, dataSource, endpoint, residentMode]);

  async function commitServerRequest(request, residentAction) {
    const connection = connectionRef.current;
    if (!connection || connection.endpoint !== endpoint || connection.writing) throw new Error("busy");
    if (residentAction ? !residentMode : !connection.writable) throw new Error("invalidRequest");
    connection.revision += 1;
    connection.writing = true;
    try {
      const remote = await request();
      if (connectionRef.current !== connection) throw new Error("invalidRequest");
      setRemoteRoom({ endpoint, state: remote, receivedAt: Date.now() });
      setSyncStatus({ ok: true, error: "" });
      return remote;
    } catch (err) {
      if (connectionRef.current === connection) {
        if (!residentAction || err.message === "nodeRedUnavailable") setSyncStatus({ ok: false, error: err.message });
      }
      throw err;
    } finally {
      connection.writing = false;
      if (connection.refreshPending) connection.refresh();
    }
  }

  return { syncStatus, setSyncStatus, remoteRoom, refreshRoom, commitServerRequest };
}
