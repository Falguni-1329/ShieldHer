import mongoose from "mongoose";
const ContactSchema = new mongoose.Schema({
  userId: String,
  name: String,
  phone: String,
  priority: Number
});
export default mongoose.model("Contact", ContactSchema);
