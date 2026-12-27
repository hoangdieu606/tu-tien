export async function community(route, data) {
  const res = await fetch("/tu-tien/api/community/" + route, {
    cache: "no-store",
    ...(data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {}),
  });
  const json = await res.json();
  if (!res.ok) {
    const error = Error(json.error || "Chưa thể xử lý yêu cầu.");
    error.status = res.status;
    throw error;
  }
  return json;
}
