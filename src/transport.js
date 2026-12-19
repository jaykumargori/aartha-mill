export function millRequest(action, x = {}, k, version) {
  if (typeof window !== "undefined" && window.millDesktop)
    return window.millDesktop.request({ action, x, k, version });
  return fetch("/api", {
    method: "POST",
    headers: { "X-Mill": "1", "Content-Type": "application/json" },
    body: JSON.stringify({ action, x, k, version }),
  }).then(async (response) => {
    const body = await response.json();
    if (!response.ok && !body.error) throw Error("Mill service unavailable");
    return body;
  });
}
