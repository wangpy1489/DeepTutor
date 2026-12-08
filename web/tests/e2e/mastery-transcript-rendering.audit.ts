import { expect, test, type Page } from "@playwright/test";
import { emptyLearningIndex } from "./fixtures/learning-index";
import { sourceModuleInventory } from "./fixtures/modules";

test.use({
  viewport: { width: 1707, height: 1067 },
  contextOptions: { reducedMotion: "reduce" },
});

const pathId = "render-topic";
const sessionId = "render-session";
const messages = Array.from({ length: 52 }, (_, index) => {
  const user = index % 2 === 0;
  const derivation = Array.from({ length: 40 }, (_, term) =>
    `Term $\\frac{x_${term}^2+1}{n+1}$.`,
  ).join(" ");
  const displayEquation = index === 1
    ? `$$\n${Array.from({ length: 24 }, (_, term) => `x_{${term}}`).join(" + ")} = \\text{FormulaEnd}\n$$\n\n`
    : "";
  return {
    id: index + 1,
    session_id: sessionId,
    parent_message_id: index || null,
    role: user ? "user" : "assistant",
    capability: "mastery_path",
    content: user ? `Question ${index / 2 + 1}` : `Derivation ${(index + 1) / 2}\n\n${displayEquation}${derivation}`,
    events: [],
    attachments: [],
    created_at: 1,
  };
});

async function openSession(page: Page, sessionMessages = messages, entry: "legacy" | "chapter" | "review" = "legacy") {
  const chapterId = "chapter-one";
  const pointId = "point-one";
  const mode = entry === "review" ? "review" : "study";
  const chapter = {
    id: chapterId, name: "Limits", objective: "", order: 0, mastered: 1, total: 1,
    knowledge_points: [{ id: pointId, name: "One-sided limits", type: "concept", status: "mastered", unlock_status: "mastered" }],
    unlock_status: "mastered",
  };
  const binding = { session_id: sessionId, session_role: entry === "legacy" ? "legacy" : mode, archived_at: null };
  await page.route("**/api/**", async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    const fixtures: Record<string, unknown> = {
      "/api/auth/status": { enabled: false, authenticated: true, role: "admin", is_admin: true },
      "/api/modules": sourceModuleInventory,
      "/api/settings/ui": { language: "en" },
      "/api/settings": {
        ui: { theme: "light", language: "en", response_language: "en" },
        catalog: {
          version: 1,
          connections: [],
          services: {
            llm: { active_profile_id: null, active_model_id: null, profiles: [] },
          },
        },
      },
      "/api/dashboard/learning-index": emptyLearningIndex,
      "/api/partners": [],
      "/api/partner-groups": [],
      [`/api/mastery-paths/topics/${pathId}`]: {
        path_id: pathId,
        name: "Calculus",
        metadata: {},
        sources: [],
        next: {},
        path_revision: 1,
        map: { modules: entry === "legacy" ? [] : [chapter], counts: { mastered: entry === "legacy" ? 0 : 1, total: 1 } },
        reviews: [],
      },
      [`/api/mastery-paths/topics/${pathId}/sessions`]: { sessions: [binding] },
      [`/api/mastery-paths/topics/${pathId}/chapters/${chapterId}/session`]: {
        active_session: binding, archived_sessions: [], chapter,
      },
      [`/api/mastery-paths/topics/${pathId}/review/hub`]: {
        queue: [{
          knowledge_point_id: pointId, knowledge_point_name: "One-sided limits", due: true,
          module_id: chapterId, module_name: chapter.name, due_at: 1, has_study_brief: false,
        }],
        active_session: { ...binding, target_kp_id: pointId, queue_ids: [pointId], completed: {} },
        archived_sessions: [], stats: { due_count: 1, mastered_count: 1 },
      },
      [`/api/sessions/${sessionId}`]: {
        session_id: sessionId,
        preferences: {
          capability: "mastery_path",
          workspace_mode: "mastery_path",
          mastery_path_id: pathId,
          mastery_session_mode: mode,
          ...(entry === "review" ? { mastery_review_target_id: pointId } : {}),
        },
        messages: sessionMessages,
      },
    };
    await route.fulfill({ json: fixtures[pathname] ?? {} });
  });

  const suffix = entry === "review" ? "review" : entry === "chapter" ? `chapters/${chapterId}` : `sessions/${sessionId}`;
  const workspace = entry === "legacy" ? "" : "?dt_workspace=";
  await page.goto(`/learning/mastery/${pathId}/${suffix}${workspace}`);
}

for (const entry of ["review", "chapter"] as const) {
  test(`an existing ${entry} conversation renders on its own route`, async ({ page }) => {
    await openSession(page, messages.slice(0, 2), entry);

    const response = page.locator('[data-chat-message-id="2"]');
    const pageError = page.getByText("This page couldn’t load", { exact: true });
    await expect(response.or(pageError).first()).toBeVisible();
    await expect(pageError).toHaveCount(0);
    await expect(response).toBeVisible();
  });
}

test("a long learning transcript defers offscreen formulas without losing history or draft text", async ({ page }) => {
  await openSession(page);
  const transcript = page.locator("[data-chat-scroll-root]");
  const firstReply = transcript.locator('[data-chat-message-id="2"]');
  const lastReply = transcript.locator('[data-chat-message-id="52"]');
  const firstFormula = firstReply.locator(".katex-mathml").first();
  const lastFormula = lastReply.locator(".katex-mathml").first();

  await expect(transcript.locator("[data-chat-message-id]")).toHaveCount(52);
  await expect(firstReply.locator(".katex-mathml")).toHaveCount(41, { timeout: 15_000 });
  await expect(firstReply.getByRole("article")).toBeAttached();
  await expect(lastFormula).toBeAttached();
  await expect(lastReply).toHaveCSS("content-visibility", "visible");
  const isRendered = (locator: typeof firstFormula) =>
    locator.evaluate((element) => element.checkVisibility({ contentVisibilityAuto: true }));
  await expect.poll(() => isRendered(firstFormula)).toBe(false);
  await expect.poll(() => isRendered(lastFormula)).toBe(true);

  const composer = page.locator("textarea:visible");
  await composer.pressSequentially("Could you expand this?");
  await expect(composer).toHaveValue("Could you expand this?");

  await page.getByRole("button", { name: "1. Question 1", exact: true }).press("Enter");
  await expect(transcript.locator('[data-turn-key="m1"]')).toBeInViewport();
  await expect.poll(() => isRendered(firstFormula)).toBe(true);
  await expect(firstReply.getByRole("article")).toBeInViewport();
  await expect(firstFormula.locator("math")).toBeAttached();
  await expect(composer).toHaveValue("Could you expand this?");
});

test("a wide display formula in a historical reply scrolls to its last term on narrow screens", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openSession(page, messages.slice(0, 4));

  const transcript = page.locator("[data-chat-scroll-root]");
  const firstReply = transcript.locator('[data-chat-message-id="2"]');
  const lastReply = transcript.locator('[data-chat-message-id="4"]');
  const formula = firstReply.locator(".katex-display");
  await expect(lastReply.locator(".katex-mathml")).toHaveCount(40, { timeout: 15_000 });
  await expect(lastReply.getByRole("article")).toBeInViewport();
  await expect(formula).toBeAttached();
  await expect(formula).not.toBeInViewport();

  await page.keyboard.press("Alt+ArrowUp");
  await expect(transcript.locator('[data-turn-key="m1"]')).toBeInViewport();
  await expect(firstReply.getByRole("article")).toBeInViewport();
  await expect(formula).toBeInViewport();
  await expect.poll(() => formula.evaluate((element) => element.scrollWidth - element.clientWidth))
    .toBeGreaterThan(0);
  const lastTerm = formula.locator(".katex-html").getByText("FormulaEnd", { exact: true });
  await expect(lastTerm).not.toBeInViewport();
  await formula.hover();
  await page.mouse.wheel(await formula.evaluate((element) => element.scrollWidth), 0);
  await expect.poll(() => formula.evaluate((element) =>
    Math.abs(element.scrollWidth - element.clientWidth - element.scrollLeft),
  )).toBeLessThanOrEqual(1);
  await expect(lastTerm).toBeInViewport();
  await expect.poll(() => lastTerm.evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    const hit = document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    return element.contains(hit);
  })).toBe(true);
});
