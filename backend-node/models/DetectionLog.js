import mongoose from "mongoose";

/** AI inference decision log — one document per inference evaluation from the Android app. */
const DetectionLogSchema = new mongoose.Schema({
  userId:         { type: String, required: true, index: true },
  source:         { type: String, enum: ["scream_detector", "motion_anomaly", "shake", "manual", "volume_key", "fusion"], required: true },
  screamScore:    { type: Number, default: 0 },
  motionScore:    { type: Number, default: 0 },
  shakeScore:     { type: Number, default: 0 },
  weightedScore:  { type: Number, default: 0 },
  triggered:      { type: Boolean, default: false },
  decisionReason: { type: String, default: "" },
  timestampMs:    { type: Number, required: true },
}, { timestamps: true });

export default mongoose.model("DetectionLog", DetectionLogSchema);
