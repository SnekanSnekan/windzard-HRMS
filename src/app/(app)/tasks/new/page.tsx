
"use client";

import { useRouter } from "next/navigation";

import { Page } from "@/ui/page";
import { TaskForm } from "@/features/tasks/components/task-form";

export default function NewTaskPage() {
  const router = useRouter();

  return (
    <Page title="Add Task Emp">
      <TaskForm
        mode="create"
        task={null}
        onClose={() => router.push("/tasks")}
      />
    </Page>
  );
}
