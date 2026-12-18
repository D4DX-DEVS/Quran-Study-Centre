import { M } from "../context.js";

// Function to log errors to the database
export const errorLog = async (req, err) => {
  try {
    await M.ErrorLog.create({
      api: req?.path,
      method: req?.method,
      headers: req?.headers?.host,
      query: req?.originalUrl,
      user: req?.user?._id,
      error: { message: err.message.toString(), stack: err.stack.toString() },
      errorMessage: err.message.toString(),
      errorStack: err.stack.toString(),
    });
  } catch (error) {
    console.error("Error logging failed:", error);
  }
};
