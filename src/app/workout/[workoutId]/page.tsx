import type { Metadata } from "next";
import { ProtectedShell } from "@/components/ProtectedShell";
import { WorkoutExecutionView } from "@/components/workout/WorkoutExecutionView";

export const metadata: Metadata = {
  title: "Выполнение тренировки",
};

export default async function WorkoutPage({
  params,
}: {
  params: Promise<{ workoutId: string }>;
}) {
  const { workoutId } = await params;
  return (
    <ProtectedShell>
      <WorkoutExecutionView workoutId={workoutId} />
    </ProtectedShell>
  );
}
