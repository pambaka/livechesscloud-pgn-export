import {
  form,
  tournamentInput,
  responseBlock,
  roundsBlock,
  pairsBlock,
  rowTemplate,
  selectAllCheckbox,
  selectedGamesCounter,
  searchBar,
  searchInput,
  introBlock,
} from "./elements.js";

import { fetchPgns, fetchRounds, getErrorMessage } from "./api.js";
import { pgnStatus, tournamentStatus } from "./status.js";
import { pgnList } from "./pgn-list.js";
import { pgnButton, submitButton } from "./stateful-button.js";

const DISABLE_REASON = {
  pgnLoading: "pgnLoading",
  noSelectedGames: "noSelectedGames",
};

const WAKE_UP_MESSAGE = "Waking up the server, this may take up to a minute";

let loadedTournamentId = "";
let roundsData = null;
let visibleGames = {};
const selectedGames = new Set();
const filters = {
  round: null,
  query: "",
};

selectAllCheckbox.addEventListener("change", () => {
  const isAllChecked = selectAllCheckbox.checked;
  for (const round in visibleGames) {
    for (const board in visibleGames[round]) {
      updateSelectedGames(round, board, isAllChecked);
    }
  }
  const checkboxes = pairsBlock.querySelectorAll("input");
  for (const checkbox of checkboxes) {
    checkbox.checked = isAllChecked;
  }
  updateSelectionState();
});

pgnButton.onClick(async () => {
  pgnStatus.clear();
  pgnList.clear();
  pgnButton.setLoading(true);
  submitButton.setDisabledBy(DISABLE_REASON.pgnLoading, true);
  const sortedGames = [...selectedGames].sort((game1, game2) => {
    const [round1, board1] = game1.split("-").map(Number);
    const [round2, board2] = game2.split("-").map(Number);
    return round1 - round2 || board1 - board2;
  });
  let pgnsData;
  try {
    pgnsData = await pgnStatus.withSlowRequestMessage(
      () => fetchPgns(loadedTournamentId, sortedGames),
      WAKE_UP_MESSAGE,
    );
  } catch (error) {
    pgnStatus.showError(
      getErrorMessage(error, {
        404: `Games not found (round-board): ${sortedGames.join(", ")}`,
      }),
    );
    return;
  } finally {
    pgnButton.setLoading(false);
    submitButton.setDisabledBy(DISABLE_REASON.pgnLoading, false);
    updateSelectionState();
  }
  const { games, missing } = pgnsData;
  for (const game of games) {
    pgnList.addPgn(game.round, game.board, game.pairing, game.pgn);
  }
  const errors = [];
  if (missing.length) {
    errors.push(`Some games are missing (round-board): ${missing.join(", ")}`);
  }
  if (pgnList.hasGamesWithIllegalMoves) {
    errors.push(`‘!’ marks games containing illegal moves`);
  }
  if (errors.length) {
    pgnStatus.showError(errors.join("\n\n"));
  } else pgnList.scrollTo();
});

form.addEventListener("submit", handleSubmit);
/** @param {SubmitEvent} event */
async function handleSubmit(event) {
  event.preventDefault();
  resetTournament();
  tournamentStatus.clear();
  pgnStatus.clear();
  submitButton.setLoading(true);
  const id = tournamentInput.value.trim();
  try {
    roundsData = await tournamentStatus.withSlowRequestMessage(
      () => fetchRounds(id),
      WAKE_UP_MESSAGE,
    );
  } catch (error) {
    tournamentStatus.showError(
      getErrorMessage(error, {
        422: "Incorrect tournament ID format",
        502: "Tournament not found or Service is unavailable",
      }),
    );
    return;
  } finally {
    submitButton.setLoading(false);
  }
  loadedTournamentId = id;
  introBlock.hidden = true;
  responseBlock.hidden = false;

  for (const round in roundsData) {
    const tab = document.createElement("button");
    tab.classList.add("round-tab");
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-selected", "false");
    tab.addEventListener("click", handleTabClick);
    tab.textContent = round;
    tab.dataset.round = round;
    roundsBlock.appendChild(tab);
  }
  updateScrollHints();
  const firstRound = roundsBlock.firstElementChild;
  if (firstRound) {
    firstRound.click();
  }
}
/** @param {PointerEvent} event */
function handleTabClick(event) {
  const tab = /** @type {HTMLButtonElement}*/ (event.currentTarget);
  if (event.isTrusted) {
    tab.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "nearest",
    });
  }
  if (filters.round === null) {
    filters.query = "";
    selectedGames.clear();
  }
  updateSearch();
  const round = tab.dataset.round;
  if (round === filters.round) return;
  filters.round = round;
  updateTabs();
  renderTable();
  updateSelectAllCheckbox();
  updateSelectionState();
}

function createTableRow(round, board, pairing) {
  const row = rowTemplate.content.firstElementChild.cloneNode(true);
  row.querySelector("th").textContent = board;
  row.querySelector(".white").textContent = pairing["white"];
  row.querySelector(".black").textContent = pairing["black"];
  row.querySelector(".result").textContent = pairing["result"].replaceAll(
    "1/2",
    "½",
  );
  const checkbox = row.querySelector("input");
  checkbox.checked = selectedGames.has(getGameKey(round, board));
  checkbox.addEventListener("change", () => {
    updateSelectedGames(round, board, checkbox.checked);
    updateSelectAllCheckbox();
    updateSelectionState();
  });
  row.addEventListener("click", (event) => {
    if (event.target === checkbox) return;
    checkbox.checked = !checkbox.checked;
    checkbox.dispatchEvent(new Event("change"));
  });
  return row;
}

function updateSelectAllCheckbox() {
  selectAllCheckbox.checked = false;
  for (const round in visibleGames) {
    for (const board in visibleGames[round]) {
      if (!selectedGames.has(getGameKey(round, board))) {
        selectAllCheckbox.checked = false;
        return;
      }
      selectAllCheckbox.checked = true;
    }
  }
}

function updateSelectedGames(round, board, isChecked) {
  const gameKey = getGameKey(round, board);
  if (isChecked) selectedGames.add(gameKey);
  else selectedGames.delete(gameKey);
}

function getGameKey(round, board) {
  return `${round}-${board}`;
}

function updateSelectionState() {
  pgnButton.setDisabledBy(
    DISABLE_REASON.noSelectedGames,
    selectedGames.size === 0,
  );
  selectedGamesCounter.textContent = selectedGames.size;
}

function resetTournament() {
  responseBlock.hidden = true;
  roundsBlock.replaceChildren();
  pairsBlock.replaceChildren();
  selectedGames.clear();
  loadedTournamentId = "";
  roundsData = null;
  visibleGames = {};
  filters.round = null;
  filters.query = "";
  updateSelectionState();
  pgnList.clear();
}

searchBar.addEventListener("submit", (event) => {
  event.preventDefault();
  const query = searchInput.value.trim();
  searchInput.value = query;
  if (filters.round === null && query === filters.query) return;
  filters.round = null;
  filters.query = query;
  selectedGames.clear();
  updateTabs();
  renderTable();
  updateSelectAllCheckbox();
  updateSelectionState();
});

function updateTabs() {
  for (const tab of roundsBlock.querySelectorAll("[data-round]")) {
    const isSelected = tab.dataset.round === filters.round;
    tab.setAttribute("aria-selected", `${isSelected}`);
  }
}

function updateSearch() {
  searchInput.value = filters.query;
}

function renderTable() {
  visibleGames = getVisibleGames();
  pairsBlock.replaceChildren();
  for (const round in visibleGames) {
    if (filters.round === null) {
      pairsBlock.append(getRoundSeparator(round));
    }
    for (const board in visibleGames[round]) {
      const row = createTableRow(round, board, visibleGames[round][board]);
      pairsBlock.append(row);
    }
  }
}

function getVisibleGames() {
  if (filters.round !== null)
    return { [filters.round]: roundsData[filters.round] };

  const filtered = {};
  const query = filters.query.toLowerCase();
  for (const round in roundsData) {
    for (const board in roundsData[round]) {
      const game = roundsData[round][board];
      const white = game["white"].toLowerCase();
      const black = game["black"].toLowerCase();
      if (white.includes(query) || black.includes(query)) {
        if (!filtered[round]) filtered[round] = {};
        filtered[round][board] = game;
      }
    }
  }
  return filtered;
}

function getRoundSeparator(round) {
  const row = document.createElement("tr");
  row.classList.add("round-separator");
  const cell = document.createElement("td");
  cell.colSpan = 5;
  const span = document.createElement("span");
  span.textContent = `Round ${round}`;
  cell.append(span);
  row.append(cell);
  return row;
}

function updateScrollHints() {
  const { scrollLeft, scrollWidth, clientWidth } = roundsBlock;
  const canScrollLeft = scrollLeft > 1;
  const canScrollRight = scrollLeft + clientWidth < scrollWidth - 1;

  roundsBlock.classList.toggle("fade-left", canScrollLeft);
  roundsBlock.classList.toggle("fade-right", canScrollRight);
}

roundsBlock.addEventListener("scroll", updateScrollHints);
new ResizeObserver(updateScrollHints).observe(roundsBlock);
