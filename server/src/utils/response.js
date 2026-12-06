export function sendSuccess(res, data = null, statusCode = 200) {
  return res.status(statusCode).json(data);
}

export function sendError(res, statusCode, message) {
  return res.status(statusCode).json({ message });
}
