export function json(data, status = 200) {
  return Response.json(data, { status });
}

export function errorResponse(error) {
  const status = error?.status || 500;
  if (status >= 500) console.error(error);
  return json({ error: status === 401 ? "Unauthorized" : error.message || "Internal server error" }, status);
}
