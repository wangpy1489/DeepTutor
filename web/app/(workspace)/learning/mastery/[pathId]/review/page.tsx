import { ReviewHubRoute } from "@/components/space/learning/MasteryWorkspaceRoutes";

export default async function ReviewPage({ params, searchParams }: {
  params: Promise<{ pathId: string }>;
  searchParams: Promise<{ point?: string | string[] }>;
}) {
  const { pathId } = await params;
  const { point } = await searchParams;
  return <ReviewHubRoute key={pathId} pathId={pathId} initialPoint={typeof point === "string" ? point : undefined} />;
}
