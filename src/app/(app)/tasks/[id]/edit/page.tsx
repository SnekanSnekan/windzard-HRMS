
"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import { Page } from "@/ui/page";
import { Button } from "@/ui/button";
import { TaskForm } from "@/features/tasks/components/task-form";
import type { Task } from "@/features/tasks/types";

export default function EditTaskPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();

  const id = params.id;

  const [task, setTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;

    const storageKey = `windzard-task-edit-${id}`;

    try {
      const savedData = window.sessionStorage.getItem(storageKey);

      console.log("EDIT PAGE ID:", id);
      console.log("EDIT PAGE STORAGE:", savedData);

      if (!savedData) {
        setTask(null);
        return;
      }

      const parsedTask = JSON.parse(savedData) as Task;

      if (String(parsedTask._id) !== String(id)) {
        setTask(null);
        return;
      }

      setTask(parsedTask);
    } catch (error) {
      console.error("Edit task loading error:", error);
      setTask(null);
    } finally {
      setLoading(false);
    }
  }, [id]);

  const handleBack = () => {
    router.push("/tasks");
  };

  if (loading) {
    return (
      <Page title="Update Task">
        <p className="text-sm text-muted">Loading task...</p>
      </Page>
    );
  }

  if (!task) {
    return (
      <Page title="Update Task">
        <div className="rounded-2xl border border-line bg-surface p-6">
          <p className="mb-4 text-sm text-muted">
            Task data unavailable. Please open Edit from the Tasks page.
          </p>

          <Button onClick={handleBack}>
            Back to Tasks
          </Button>
        </div>
      </Page>
    );
  }

  return (
    <Page title="Update Task">
      <TaskForm
        key={task._id}
        mode="edit"
        task={task}
        onClose={handleBack}
      />
    </Page>
  );
}
