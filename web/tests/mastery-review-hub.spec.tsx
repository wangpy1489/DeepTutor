import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { ReviewQueueRail } from "@/components/space/learning/ReviewQueueRail";
import { initI18n } from "@/i18n/init";
import type { ReviewQueueItem } from "@/lib/mastery-workspace-api";

initI18n("en");

it("lists due items first and allows review of other mastered points through the filters", () => {
  const select = vi.fn();
  const queue: ReviewQueueItem[] = [
    {
      knowledge_point_id: "due", knowledge_point_name: "Due point", module_id: "one", module_name: "Chapter one",
      due: true, due_at: 100, forgetting_risk: 0.6, retrievability: 0.4, has_study_brief: true,
    },
    {
      knowledge_point_id: "scheduled", knowledge_point_name: "Scheduled point", module_id: "two", module_name: "Chapter two",
      due: false, due_at: 200, forgetting_risk: 0.2, retrievability: 0.8, has_study_brief: false,
    },
  ];
  render(<ReviewQueueRail queue={queue} selectedId="due" onSelect={select} />);
  expect(screen.getByRole("button", { name: /Due point/ })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Scheduled point/ })).toBeNull();

  fireEvent.change(screen.getByLabelText("Review queue filter"), { target: { value: "all" } });
  fireEvent.click(screen.getByRole("button", { name: /Scheduled point/ }));
  expect(select).toHaveBeenCalledExactlyOnceWith("scheduled");

  fireEvent.change(screen.getByLabelText("Review queue filter"), { target: { value: "chapter:two" } });
  expect(screen.queryByRole("button", { name: /Due point/ })).toBeNull();
});
