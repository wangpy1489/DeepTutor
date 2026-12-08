import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { ChapterOutlineRail } from "@/components/space/learning/ChapterOutlineRail";
import { initI18n } from "@/i18n/init";
import type { MapModule } from "@/lib/learning-api";

initI18n("en");

it("leaves locked chapters and KnowledgePoints closed while allowing inspection of the current point", () => {
  const onSelect = vi.fn();
  const chapters: MapModule[] = [
    {
      id: "first", name: "First chapter", objective: "", order: 0, mastered: 0, total: 2,
      unlock_status: "unlocked",
      knowledge_points: [
        { id: "one", name: "First point", type: "memory", status: "new", mastery: 0, mastery_source: "",
          override_note: "", prerequisite_ids: [], topic_source_ids: [], unlock_status: "unlocked" },
        { id: "two", name: "Second point", type: "memory", status: "new", mastery: 0, mastery_source: "",
          override_note: "", prerequisite_ids: [], topic_source_ids: [], unlock_status: "locked",
          blocking_kp_name: "First point" },
      ],
    },
    {
      id: "second", name: "Second chapter", objective: "", order: 1, mastered: 0, total: 1,
      unlock_status: "locked", blocking_chapter_name: "First chapter", knowledge_points: [],
    },
  ];
  render(<ChapterOutlineRail pathId="algebra" chapters={chapters} chapterId="first" pointId="one" onSelect={onSelect} />);

  expect(screen.queryByRole("link", { name: /Second chapter/ })).toBeNull();
  expect(screen.getByRole("button", { name: /Second point/ })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: /First point/ }));
  expect(onSelect).toHaveBeenCalledExactlyOnceWith("one");
});
