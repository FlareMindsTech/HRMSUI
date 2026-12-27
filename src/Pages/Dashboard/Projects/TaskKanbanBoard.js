import React, { useState } from "react";
import { LuCalendar, LuUser, LuGripVertical } from "react-icons/lu";
import "./ProjectsRedesign.css";

const COLUMN_TONE = {
  "To Do": "todo",
  "In Progress": "progress",
  Testing: "testing",
  Completed: "done",
};

const PRIORITY_TONE = {
  critical: "critical",
  high: "high",
  medium: "medium",
  low: "low",
};

const formatDue = (value) => {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(d);
  due.setHours(0, 0, 0, 0);
  return {
    text: d.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
    overdue: due < today,
  };
};

/**
 * Kanban view of a project's tasks. Cards move between columns by drag and drop
 * (or the status menu on each card for keyboard users). Only tasks the user may
 * change (canChangeStatus) are draggable; the parent handles the status update,
 * including the completion note when a task moves to Completed.
 */
export default function TaskKanbanBoard({
  tasks = [],
  statuses = [],
  canChangeStatus = () => false,
  onStatusChange,
  onOpenTask,
  getAssigneeName = () => "",
  getSprintName = () => "",
}) {
  const [dragTaskId, setDragTaskId] = useState(null);
  const [overColumn, setOverColumn] = useState(null);

  const dragTask = tasks.find((t) => t._id === dragTaskId) || null;

  const handleDrop = (status) => {
    setOverColumn(null);
    const task = dragTask;
    setDragTaskId(null);
    if (!task || task.status === status || !canChangeStatus(task)) return;
    onStatusChange?.(task, status);
  };

  return (
    <div className="pr-board" role="list" aria-label="Task board">
      {statuses.map((status) => {
        const columnTasks = tasks.filter((t) => (t.status || "To Do") === status);
        const tone = COLUMN_TONE[status] || "todo";
        return (
          <div
            key={status}
            role="listitem"
            className={`pr-col pr-col--${tone} ${overColumn === status ? "is-over" : ""}`}
            onDragOver={(e) => {
              if (!dragTask) return;
              e.preventDefault();
              if (overColumn !== status) setOverColumn(status);
            }}
            onDragLeave={() => setOverColumn((c) => (c === status ? null : c))}
            onDrop={(e) => {
              e.preventDefault();
              handleDrop(status);
            }}
          >
            <div className="pr-col-head">
              <span className="pr-col-dot" aria-hidden="true" />
              <span className="pr-col-title">{status}</span>
              <span className="pr-col-count">{columnTasks.length}</span>
            </div>

            <div className="pr-col-body">
              {columnTasks.length === 0 && <div className="pr-col-empty">No tasks</div>}
              {columnTasks.map((task) => {
                const movable = canChangeStatus(task);
                const due = task.status !== "Completed" ? formatDue(task.dueDate) : null;
                const priority = PRIORITY_TONE[String(task.priority || "").toLowerCase()] || "medium";
                const assignee = getAssigneeName(task);
                const sprint = getSprintName(task.sprintId);
                return (
                  <div
                    key={task._id}
                    className={`pr-task ${movable ? "is-movable" : ""} ${dragTaskId === task._id ? "is-dragging" : ""}`}
                    draggable={movable}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "move";
                      e.dataTransfer.setData("text/plain", task._id);
                      setDragTaskId(task._id);
                    }}
                    onDragEnd={() => {
                      setDragTaskId(null);
                      setOverColumn(null);
                    }}
                  >
                    <div className="pr-task-head">
                      {movable && <LuGripVertical size={14} className="pr-task-grip" aria-hidden="true" />}
                      <button
                        type="button"
                        className="pr-task-name"
                        onClick={() => onOpenTask?.(task)}
                        disabled={!onOpenTask}
                      >
                        {task.taskName}
                      </button>
                    </div>
                    <div className="pr-task-tags">
                      <span className={`pr-prio pr-prio--${priority}`}>{task.priority || "Medium"}</span>
                      <span className="pr-task-sprint">{sprint || "Backlog"}</span>
                    </div>
                    <div className="pr-task-foot">
                      <span className="pr-meta">
                        <LuUser size={12} aria-hidden="true" /> {assignee || "Unassigned"}
                      </span>
                      {due && (
                        <span className={`pr-meta ${due.overdue ? "pr-overdue-text" : ""}`}>
                          <LuCalendar size={12} aria-hidden="true" /> {due.text}
                        </span>
                      )}
                    </div>
                    {movable && (
                      <select
                        className="pr-task-move"
                        value={task.status || "To Do"}
                        aria-label={`Move ${task.taskName}`}
                        onChange={(e) => onStatusChange?.(task, e.target.value)}
                      >
                        {statuses.map((s) => (
                          <option key={s} value={s}>
                            {s === (task.status || "To Do") ? `Status: ${s}` : `Move to ${s}`}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
