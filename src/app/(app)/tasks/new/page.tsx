
"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { Page } from "@/ui/page";
import { Button } from "@/ui/button";
import { TaskForm } from "@/features/tasks/components/task-form";

export default function NewTaskPage() {
  const router = useRouter();
  /* one way out, shared by the header button and the form's own Cancel */
  const back = () => router.push("/tasks");

  return (
    <Page
      title="Add Task Emp"
      actions={
        <Button type="button" variant="outline" onClick={back}>
          <ArrowLeft size={15} /> Back to Tasks
        </Button>
      }
    >
      <TaskForm mode="create" task={null} onClose={back} />
    </Page>
  );
}
