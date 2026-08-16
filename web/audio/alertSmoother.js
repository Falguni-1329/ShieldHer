// alertSmoother.js
// Prevents a single noisy prediction from triggering a false alarm.
// Requires N_OF votes out of the last M predictions to raise an alert,
// then uses hysteresis (lower threshold to STAY alerted) + a cooldown
// so it doesn't flicker on/off or re-fire immediately after resolving.

export class AlertSmoother {
  constructor({
    triggerThreshold = 0.6, // probability needed to count as a "vote"
    releaseThreshold = 0.4, // once alerted, prob must drop below this to end the alert
    voteWindow = 5, // look at the last N predictions
    votesNeeded = 3, // need at least this many "positive" votes in the window to trigger
    cooldownMs = 15000, // after an alert ends, wait this long before allowing another
  } = {}) {
    this.triggerThreshold = triggerThreshold;
    this.releaseThreshold = releaseThreshold;
    this.voteWindow = voteWindow;
    this.votesNeeded = votesNeeded;
    this.cooldownMs = cooldownMs;

    this.history = [];
    this.isAlerting = false;
    this.lastAlertEndTime = 0;
  }

  /**
   * Feed in the latest model probability (0-1).
   * Returns { alert: boolean, justTriggered: boolean, justEnded: boolean }
   */
  update(prob) {
    const now = Date.now();
    this.history.push(prob);
    if (this.history.length > this.voteWindow) {
      this.history.shift();
    }

    const votes = this.history.filter((p) => p >= this.triggerThreshold).length;
    const inCooldown = now - this.lastAlertEndTime < this.cooldownMs;

    let justTriggered = false;
    let justEnded = false;

    if (!this.isAlerting) {
      if (votes >= this.votesNeeded && !inCooldown) {
        this.isAlerting = true;
        justTriggered = true;
      }
    } else {
      // hysteresis: only end the alert once probability has clearly dropped
      const recentBelowRelease = this.history.every((p) => p < this.releaseThreshold);
      if (recentBelowRelease) {
        this.isAlerting = false;
        this.lastAlertEndTime = now;
        justEnded = true;
      }
    }

    return { alert: this.isAlerting, justTriggered, justEnded, votes, inCooldown };
  }

  reset() {
    this.history = [];
    this.isAlerting = false;
    this.lastAlertEndTime = 0;
  }
}