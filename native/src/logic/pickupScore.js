// Exposes the shared pickup scoring rules to the mobile client.
import scoring from "../../../shared/pickupScore.js";
export const { pickupScore, pickupScorePolicy, evaluateSessionOutcome, reservationBlockedUntil } = scoring;
