"use client";

import dynamic from "next/dynamic";

export const ChapterStudyRoute = dynamic(
  () => import("./ChapterStudyWorkspace").then((module) => module.ChapterStudyWorkspace),
  { ssr: false },
);

export const ReviewHubRoute = dynamic(
  () => import("./ReviewHub").then((module) => module.ReviewHub),
  { ssr: false },
);
