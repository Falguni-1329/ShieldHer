/**
 * Fusion Engine — combines all signals into a single risk score.
 * Mirrors Dataset/SheildHer_10_Parameter_Master_Fusion_Cleaned.csv structure:
 * weighs scream probability, shake events, motion anomaly, route deviation,
 * check-in timeout, and ambient crime-risk (from backend /risk-score) into
 * one 0-1 danger score that decides whether to start the SOS cancel countdown.
 */
export function computeFusedRiskScore({
  screamProb = 0,
  shakeTriggered = false,
  motionAnomalyScore = 0,
  routeDeviationFlag = false,
  checkInMissed = false,
  ambientCrimeRisk = 0 // Low=0, Med=0.5, High=1 from backend risk-score API
}) {
  const weights = {
    scream: 0.35,
    shake: 0.20,
    motion: 0.20,
    route: 0.10,
    checkin: 0.10,
    ambient: 0.05
  };

  return (
    weights.scream * screamProb +
    weights.shake * (shakeTriggered ? 1 : 0) +
    weights.motion * motionAnomalyScore +
    weights.route * (routeDeviationFlag ? 1 : 0) +
    weights.checkin * (checkInMissed ? 1 : 0) +
    weights.ambient * ambientCrimeRisk
  );
}

export const FUSION_SOS_THRESHOLD = 0.6;
