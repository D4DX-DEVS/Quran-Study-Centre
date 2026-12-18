// HS256 tokens interchangeable with the old `jsonwebtoken` ones, so existing sessions stay valid.
import { sign, verify } from "hono/jwt";
import { env } from "../context.js";

const UNITS = { s: 1, m: 60, h: 3600, d: 86400, w: 604800, y: 31536000 };

// jsonwebtoken-style `expiresIn`: a number of seconds, or "15m" / "1d" / "7 days".
export function toSeconds(expiresIn) {
  if (typeof expiresIn === "number") return expiresIn;
  const m = /^\s*(\d+(?:\.\d+)?)\s*([a-z]*)/i.exec(String(expiresIn));
  if (!m) throw new Error(`Bad expiresIn: ${expiresIn}`);
  const unit = m[2] ? UNITS[m[2][0].toLowerCase()] : 1;
  if (!unit) throw new Error(`Bad expiresIn unit: ${expiresIn}`);
  return Math.round(Number(m[1]) * unit);
}

export const signToken = (payload, expiresIn) => {
  const iat = Math.floor(Date.now() / 1000);
  return sign({ ...payload, iat, exp: iat + toSeconds(expiresIn) }, env().JWT_SECRET, "HS256");
};

// Throws on a bad signature or an expired token.
export const verifyToken = (token) => verify(token, env().JWT_SECRET, "HS256");
