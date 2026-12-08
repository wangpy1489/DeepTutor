import { ChapterStudyRoute } from "@/components/space/learning/MasteryWorkspaceRoutes";

export default async function ChapterPage({ params }: {
  params: Promise<{ pathId: string; chapterId: string }>;
}) {
  const { pathId, chapterId } = await params;
  return <ChapterStudyRoute key={`${pathId}/${chapterId}`} pathId={pathId} chapterId={chapterId} />;
}
