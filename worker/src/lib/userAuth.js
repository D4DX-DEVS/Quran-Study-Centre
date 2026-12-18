// Replacements for the Mongoose User instance methods (getSignedJwtToken, getRefreshToken, matchPassword, matchPin).
import bcrypt from "bcryptjs";
import { signToken } from "./jwt.js";

export const getSignedJwtToken = (user, idleMinutes, loginTokenDuration) =>
  signToken({ id: String(user._id), idleMinutes, loginTokenDuration }, loginTokenDuration);

export const getRefreshToken = (user, refreshTokenDuration) => signToken({ id: String(user._id) }, refreshTokenDuration);

// `user` must have been read with .select("+password") / .select("+pin").
export const matchPassword = (user, enteredPassword) => bcrypt.compare(enteredPassword, user.password);
export const matchPin = (user, enteredPin) => (user.pin ? bcrypt.compare(enteredPin, user.pin) : false);
