export type Status = "open" | "in_progress" | "done";
export const STATUSES: readonly Status[] = ["open", "in_progress", "done"];

export interface Task {
  id: string;
  title: string;
  status: Status;
  assignee: string | null;
  /** ISO 8601 timestamp. */
  createdAt: string;
}

export interface NewTask {
  title: string;
  status?: Status;
  assignee?: string | null;
  createdAt?: string;
}

/** In-memory task storage. Ids are sequential: t_0001, t_0002, ... */
export class TaskStore {
  private tasks = new Map<string, Task>();
  private seq = 0;

  add(input: NewTask): Task {
    const id = `t_${String(++this.seq).padStart(4, "0")}`;
    const task: Task = {
      id,
      title: input.title,
      status: input.status ?? "open",
      assignee: input.assignee ?? null,
      createdAt: input.createdAt ?? new Date().toISOString(),
    };
    this.tasks.set(id, task);
    return task;
  }

  get(id: string): Task | undefined {
    return this.tasks.get(id);
  }

  all(): Task[] {
    return [...this.tasks.values()];
  }
}
