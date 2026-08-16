import mongoose from "mongoose";

/** Stores live GPS position per user — one doc per userId, updated in-place. */
const LocationSchema = new mongoose.Schema({
  userId:    { type: String, required: true, unique: true, index: true },
  lat:       { type: Number, required: true },
  lng:       { type: Number, required: true },
  accuracy:  { type: Number, default: 0 },
  eventId:   { type: String },         // linked active SOS event
  updatedAt: { type: Date, default: Date.now }
});

export default mongoose.model("Location", LocationSchema);
