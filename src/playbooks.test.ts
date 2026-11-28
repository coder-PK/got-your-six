// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { currentView, initNav, show } from "./nav.js";
import { renderPlaybooks } from "./playbooks.js";
import { state } from "./store.js";

describe("sending a playbook's steps to today", () => {
  beforeEach(() => {
    document.body.innerHTML =
      ["today", "talk", "plan", "care"]
        .map((v) => `<div id="view-${v}"></div><button class="tab" data-view="${v}"></button>`)
        .join("") + '<div id="playbooks"></div>';
    state.tasks = [];
    initNav();
    renderPlaybooks();
    show("plan");
  });

  it("adds the steps and stays on Plan, saying where they went", () => {
    document.querySelector<HTMLElement>("#playbooks summary")!.click();
    Array.from(document.querySelectorAll<HTMLButtonElement>("#playbooks button"))
      .find((b) => b.textContent === "Send steps to today")!
      .click();
    expect(state.tasks).toHaveLength(1);
    expect(state.tasks[0]?.steps).toHaveLength(7);
    expect(currentView()).toBe("plan");
    expect(document.querySelector(".toast")?.textContent).toMatch(/Today/);
  });
});
