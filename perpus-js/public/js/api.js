export async function api(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      (data.errors || ["Terjadi kesalahan pada server."]).join("\n"),
    );
  }
  return data;
}

export function escapeHtml(value) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(value ?? "").replace(/[&<>"']/g, (character) => map[character]);
}

export function showMessage(message, type = "success", target = "pesan") {
  const container = document.getElementById(target);
  const alert = document.createElement("div");
  alert.className = `alert alert-${type}`;
  alert.setAttribute("role", "status");
  alert.textContent = message;
  container.replaceChildren(alert);
  if (type === "success") {
    window.setTimeout(() => {
      if (container.contains(alert)) container.replaceChildren();
    }, 3500);
  }
}
