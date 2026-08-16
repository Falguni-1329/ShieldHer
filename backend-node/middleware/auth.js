import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "sheildher_dev_secret_change_in_prod";

/**
 * Express middleware: validates Bearer JWT token.
 * Attaches req.userId on success.
 *
 * Usage:
 *   router.get("/protected", verifyToken, handler)
 */
export function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authorisation token required." });
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.userId;
    req.userPhone = decoded.phone;
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ error: "Token expired. Please log in again." });
    }
    return res.status(401).json({ error: "Invalid token." });
  }
}
