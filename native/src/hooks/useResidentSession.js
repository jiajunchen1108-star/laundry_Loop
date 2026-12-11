// Manages account actions for the current resident session.
import { useEffect, useRef, useState } from "react";
import { checkInResident, confirmSimulatedPickup, loginResident, logoutResident } from "../services/api";

export function useResidentSession(endpoint, commitServerRequest) {
  const [residentError, setResidentError] = useState("");
  const [residentDialog, setResidentDialog] = useState(null);
  const [residentBusy, setResidentBusy] = useState(false);
  const pending = useRef(null);

  useEffect(() => {
    setResidentBusy(false);
    setResidentError("");
    return () => { pending.current = null; };
  }, [endpoint]);

  async function commitResidentRequest(request) {
    if (pending.current) throw new Error("busy");
    const operation = {};
    pending.current = operation;
    setResidentError("");
    setResidentBusy(true);
    try {
      return await commitServerRequest(request, true);
    } catch (error) {
      if (pending.current === operation) setResidentError(error.message);
      throw error;
    } finally {
      if (pending.current === operation) {
        pending.current = null;
        setResidentBusy(false);
      }
    }
  }

  async function submit(request) {
    try {
      await commitResidentRequest(request);
      return true;
    } catch {
      return false;
    }
  }

  return {
    residentError, residentDialog, residentBusy, commitResidentRequest,
    openResidentDialog(kind, washerId = null) {
      setResidentError("");
      setResidentDialog({ kind, washerId });
    },
    closeResidentDialog: () => setResidentDialog(null),
    signIn: (name, password) => submit(() => loginResident(endpoint, name, password)),
    signOut: () => submit(() => logoutResident(endpoint)),
    reserveWasher: (id, cancel = false) => submit(() => checkInResident(endpoint, id, cancel)),
    submitSimulatedPickup: (id, sessionId) => commitResidentRequest(() => confirmSimulatedPickup(endpoint, id, sessionId)),
  };
}
