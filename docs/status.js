import { pgnStatusBlock, tournamentStatusBlock } from "./elements.js";

const ERROR_CLASS = "error";

class Status {
  #element;

  /**@param {HTMLElement} element */
  constructor(element) {
    this.#element = element;
  }

  clear() {
    this.#show("");
  }

  showError(message) {
    this.#show(message, true);
    this.#scrollTo();
  }

  async withSlowRequestMessage(requestFn, message, delay = 3000) {
    let isSlowRequest = false;
    const slowTimer = setTimeout(() => {
      isSlowRequest = true;
      this.#showInfo(message);
    }, delay);
    try {
      return await requestFn();
    } finally {
      clearTimeout(slowTimer);
      if (isSlowRequest) this.clear();
    }
  }

  #showInfo(message) {
    this.#show(message);
    this.#scrollTo();
  }

  #scrollTo() {
    this.#element.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  #show(message, isError = false) {
    this.#element.textContent = message;
    this.#element.classList.toggle(ERROR_CLASS, isError);
  }
}

export const tournamentStatus = new Status(tournamentStatusBlock);
export const pgnStatus = new Status(pgnStatusBlock);
