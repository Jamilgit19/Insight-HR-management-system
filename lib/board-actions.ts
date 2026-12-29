import { randomUUID } from "node:crypto";
import { z } from "zod";
import { check } from "./storage";
import { areas, board, phases, priorities, type WorkItem } from "./board";
import { type Person, type Workspace } from "./model";
const fields = z.object({
  title: z.string().trim().min(1).max(140),
  owner: z.string().min(1),
  area: z.enum(areas),
  due: z.iso.date(),
  priority: z.enum(priorities),
  description: z.string().trim().max(4000),
  steps: z.array(z.string().trim().min(1).max(200)).max(40),
});
export function updateBoard(
  w: Workspace,
  me: Person,
  raw: Record<string, unknown>,
  today: string,
) {
  const admin = me.role === "Owner" || me.role === "Admin";
  const tasks = (w.board ??= board(w, today));
  const log = (text: string, comment = false) => ({
    text,
    comment,
    at: new Date().toISOString(),
    by: me.id,
  });
  const employee = (id: string) => {
    const p = w.people.find((p) => p.id === id && !p.archived);
    check(p, "Select an active employee.", 400);
    return p;
  };
  if (raw.action === "board.create") {
    check(admin);
    const data = fields.parse(raw);
    const phase = z.enum(phases).parse(raw.phase);
    employee(data.owner);
    const task: WorkItem = {
      ...data,
      steps: data.steps.map((text) => ({ text, done: phase === "Done" })),
      id: randomUUID(),
      phase,
      history: [log("Created in " + phase)],
      version: 1,
      archived: false,
    };
    tasks.unshift(task);
    return task;
  }
  const task = tasks.find((t) => t.id === raw.id);
  check(task && (admin || (task.owner === me.id && !task.archived)));
  check(
    raw.version === task.version,
    "This task changed. Refresh the board before trying again.",
    409,
  );
  check(!task.archived || raw.action === "board.restore");
  let note = "";
  switch (raw.action) {
    case "board.edit": {
      check(admin);
      const data = fields.parse(raw);
      const owner = employee(data.owner);
      const changes = [];
      if (task.owner !== data.owner) changes.push("Assigned to " + owner.name);
      if (task.due !== data.due)
        changes.push("Due date changed to " + data.due);
      if (task.priority !== data.priority)
        changes.push("Priority changed to " + data.priority);
      const previous = task.steps.slice();
      const steps = data.steps.map((text) => {
        const i = previous.findIndex((s) => s.text === text);
        return i >= 0 ? previous.splice(i, 1)[0] : { text, done: false };
      });
      if (task.phase === "Done" && steps.some((s) => !s.done)) {
        task.phase = "In progress";
        changes.push("Reopened for checklist changes");
      }
      Object.assign(task, data, { steps });
      note = changes.join(" · ") || "Updated task details";
      break;
    }
    case "board.move": {
      const phase = z.enum(phases).parse(raw.phase);
      note = "Moved from " + task.phase + " to " + phase;
      task.phase = phase;
      if (phase === "Done") task.steps.forEach((s) => (s.done = true));
      if (raw.restoreSteps !== undefined) {
        const flags = z.array(z.boolean()).parse(raw.restoreSteps);
        check(flags.length === task.steps.length && phase !== "Done");
        task.steps.forEach((s, i) => (s.done = flags[i]));
      }
      break;
    }
    case "board.step": {
      const step = task.steps[z.number().int().nonnegative().parse(raw.index)];
      check(step);
      step.done = z.boolean().parse(raw.done);
      if (!step.done && task.phase === "Done") task.phase = "In progress";
      note = (step.done ? "Checked " : "Reopened ") + step.text;
      break;
    }
    case "board.comment":
      note = z.string().trim().min(1).max(2000).parse(raw.text);
      break;
    case "board.archive":
    case "board.restore":
      check(admin);
      task.archived = raw.action === "board.archive";
      note = task.archived ? "Archived task" : "Restored task";
      break;
    default:
      check(false);
  }
  task.history.unshift(log(note, raw.action === "board.comment"));
  task.version++;
  return task;
}
