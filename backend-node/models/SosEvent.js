import mongoose from "mongoose";

const SosEventSchema = new mongoose.Schema({
  userId:    { type: String, required: true, index: true },
  reason:    { type: String, enum: ["shake", "scream", "motion", "manual", "checkin", "route_deviation", "volume_key", "fusion"], default: "manual" },
  status:    { type: String, enum: ["pending", "cancelled", "dispatched", "resolved"], default: "pending" },
  lat:       { type: Number },
  lng:       { type: Number },
  audioUrl:  { type: String },       // Firebase Storage URL of recorded evidence
  contactNotified: { type: Boolean, default: false },
}, { timestamps: true });

export default mongoose.model("SosEvent", SosEventSchema);
