import mongoose from "mongoose";

const UserSchema = new mongoose.Schema({
  name:         { type: String, trim: true },
  phone:        { type: String, required: true, unique: true, index: true, trim: true },
  email:        { type: String, trim: true, lowercase: true },
  passwordHash: { type: String, select: false }, // excluded from default queries
  bloodGroup:   { type: String },
  preferences:  { type: Object, default: {} },
  fcmToken:     { type: String },                // Firebase Cloud Messaging device token
  aiSensitivity: { type: Number, default: 0.3, min: 0.1, max: 0.9 },
  createdAt:    { type: Date, default: Date.now },
  updatedAt:    { type: Date, default: Date.now }
}, { timestamps: true });

export default mongoose.model("User", UserSchema);
