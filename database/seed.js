import mongoose from "../backend-node/node_modules/mongoose/index.js";
import dotenv from "../backend-node/node_modules/dotenv/lib/main.js";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, "../backend-node/.env") });
dotenv.config({ path: path.join(__dirname, "../.env") });

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/sheildher";

// Schemas
const userSchema = new mongoose.Schema({
  name: String,
  phone: { type: String, required: true, unique: true },
  email: String,
  city: String,
  createdAt: { type: Date, default: Date.now }
});

const contactSchema = new mongoose.Schema({
  userId: String,
  name: String,
  phone: String,
  relation: String,
  priority: Number,
  createdAt: { type: Date, default: Date.now }
});

const sosEventSchema = new mongoose.Schema({
  userId: String,
  userName: String,
  triggerSource: String,
  latitude: Number,
  longitude: Number,
  status: { type: String, default: "ACTIVE" },
  dispatchedAt: { type: Date, default: Date.now }
});

const User = mongoose.model("User", userSchema);
const Contact = mongoose.model("Contact", contactSchema);
const SOSEvent = mongoose.model("SOSEvent", sosEventSchema);

async function seedDatabase() {
  console.log(`Connecting to MongoDB at: ${MONGODB_URI}...`);
  try {
    await mongoose.connect(MONGODB_URI);
    console.log("Connected to MongoDB.");

    console.log("Clearing existing collections...");
    await User.deleteMany({});
    await Contact.deleteMany({});
    await SOSEvent.deleteMany({});

    console.log("Seeding sample users...");
    const sampleUser = await User.create({
      name: "Ananya Sharma",
      phone: "+919876543210",
      email: "ananya.sharma@example.com",
      city: "New Delhi"
    });

    console.log("Seeding sample emergency contacts...");
    await Contact.create([
      { userId: sampleUser._id.toString(), name: "Rajesh Sharma (Father)", phone: "+919876500001", relation: "Father", priority: 1 },
      { userId: sampleUser._id.toString(), name: "Priya Sharma (Sister)", phone: "+919876500002", relation: "Sister", priority: 2 },
      { userId: sampleUser._id.toString(), name: "Police Helpline", phone: "112", relation: "Emergency Authority", priority: 3 }
    ]);

    console.log("Seeding sample SOS events...");
    await SOSEvent.create({
      userId: sampleUser._id.toString(),
      userName: sampleUser.name,
      triggerSource: "VOICE_SCREAM_DETECTION",
      latitude: 28.6139,
      longitude: 77.2090,
      status: "RESOLVED"
    });

    console.log("✅ Database successfully seeded!");
    console.log("  - 1 User Created");
    console.log("  - 3 Emergency Contacts Created");
    console.log("  - 1 SOS Alert Event Created");

  } catch (error) {
    console.error("❌ Seeding Error:", error.message);
  } finally {
    await mongoose.connection.close();
    console.log("MongoDB connection closed.");
  }
}

seedDatabase();
