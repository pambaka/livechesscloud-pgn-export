import { pgnBlock, pgnTemplate } from "./elements.js";

// const FORBIDDEN_CHARS = ' /\\:*?"<>|';

const timers = new WeakMap();

const COPY_STATUS = Object.freeze({
  success: "copy-success",
  failure: "copy-failure",
});

class PgnList {
  #element;
  #downloadButton;
  #games = [];
  #hasGamesWithIllegalMoves = false;

  /**@param {HTMLElement} element*/
  constructor(element) {
    this.#element = element;
    this.#downloadButton = document.getElementById("download-button");
    this.#downloadButton.addEventListener("click", () => {
      downloadAsPgn(this.#games);
    });
    this.#downloadButton.disabled = false;
  }

  get hasGamesWithIllegalMoves() {
    return this.#hasGamesWithIllegalMoves;
  }

  clear() {
    this.#element.replaceChildren();
    this.#games = [];
    this.#hasGamesWithIllegalMoves = false;
  }

  addPgn(roundNum, boardNum, pairing, text) {
    /**@type {HTMLElement} */
    const pgnItem = pgnTemplate.content.firstElementChild.cloneNode(true);
    pgnItem.querySelector(".round-board").textContent =
      `Round ${roundNum} Board ${boardNum}`;
    pgnItem.querySelector(".white").append(pairing.white);
    pgnItem.querySelector(".black").append(pairing.black);
    this.#renderPgnText(pgnItem.querySelector(".pgn-text"), text);
    this.#games.push(text);
    /**@type {HTMLButtonElement} */
    const copyButton = pgnItem.querySelector(".copy-button");
    copyButton.addEventListener("click", (event) => copyPgn(event, text));
    this.#element.append(pgnItem);
  }

  scrollTo() {
    this.#downloadButton.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }

  /**
   * @param {HTMLElement} element
   * @param {string} text
   */
  #renderPgnText(element, text) {
    const tagsEnd = text.indexOf("\n\n");
    const commentStart = text.indexOf("{", tagsEnd);
    if (commentStart === -1) {
      element.textContent = text;
      return;
    }
    const commentEnd = text.indexOf("}", commentStart);
    const span = document.createElement("span");
    span.classList.add("illegal-move");
    span.textContent = text.slice(commentStart + 1, commentEnd);
    element.append(
      text.slice(0, commentStart + 1),
      span,
      text.slice(commentEnd),
    );
    this.#hasGamesWithIllegalMoves = true;
  }
}

// function getFileName(roundNum, boardNum, pairing) {
//   const fileName = `${roundNum}-${boardNum}_${pairing.white}-${pairing.black}.pgn`;
//   return [...fileName]
//     .map((c) => (FORBIDDEN_CHARS.includes(c) ? "_" : c))
//     .join("");
// }

/** @param {PointerEvent} event */
async function copyPgn(event, text) {
  /** @type {HTMLButtonElement} */
  const button = event.currentTarget;
  navigator.vibrate?.(30);
  let statusClass;
  try {
    await navigator.clipboard.writeText(text);
    statusClass = COPY_STATUS.success;
  } catch (error) {
    console.error("Failed to copy:", error);
    statusClass = COPY_STATUS.failure;
  }
  clearTimeout(timers.get(button));
  button.classList.remove(...Object.values(COPY_STATUS));
  button.classList.add(statusClass);
  timers.set(
    button,
    setTimeout(() => {
      button.classList.remove(...Object.values(COPY_STATUS));
    }, 2000),
  );
}

function download(data, filename, type) {
  const blob = new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function downloadAsPgn(games) {
  download(games.join("\n"), "games.pgn", "application/x-chess-pgn");
}

// function downloadAsZip() {}

export const pgnList = new PgnList(pgnBlock);
