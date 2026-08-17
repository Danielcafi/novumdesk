import 'dotenv/config';
import type { Express, RequestHandler } from "express";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || process.env.SESSION_SECRET || "dev-secret";

export async function setupAuth(_app: Express) {
  // Stateless JWT auth; nothing to initialize
    return;
  }

export const isAuthenticated: RequestHandler = (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : undefined;
  if (!token) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET) as any;
    (req as any).user = {
      claims: {
        sub: payload.sub,
        email: payload.email,
        first_name: payload.firstName,
        last_name: payload.lastName,
      }
    };
    return next();
  } catch (err) {
    return res.status(401).json({ message: "Unauthorized" });
  }
};
