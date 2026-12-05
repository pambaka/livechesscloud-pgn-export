const isLocal = ["127.0.0.1", "localhost"].includes(location.hostname);
const API_BASE = isLocal
  ? "http://127.0.0.1:8000"
  : "https://livechesscloud-pgn-export.onrender.com";

const NETWORK_ERROR_STATUS = 0;
const DEFAULT_MESSAGES = {
  [NETWORK_ERROR_STATUS]: "Network error, check your connection",
  429: "Too many requests, try in a minute",
  502: "Service is unavailable",
};
const FALLBACK_MESSAGE = "Something went wrong";

function getUrl(id, path = "") {
  return `${API_BASE}/api/tournaments/${encodeURIComponent(id)}${path}`;
}

export class ApiError extends Error {
  constructor(status) {
    super(`Request failed: ${status}`);
    this.status = status;
  }
}

async function request(url) {
  let response;
  try {
    response = await fetch(url);
  } catch {
    throw new ApiError(NETWORK_ERROR_STATUS);
  }
  if (!response.ok) {
    throw new ApiError(response.status);
  }
  return response.json();
}

export async function fetchRounds(tournamentId) {
  return request(getUrl(tournamentId));
}

export async function fetchPgns(tournamentId, games) {
  return request(getUrl(tournamentId, `/pgn?games=${games.join(",")}`));
}

export function getErrorMessage(error, customMessages = {}) {
  const messages = { ...DEFAULT_MESSAGES, ...customMessages };
  if (error instanceof ApiError)
    return messages[error.status] ?? FALLBACK_MESSAGE;
  return FALLBACK_MESSAGE;
}
