
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link, useParams } from "react-router-dom";

import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCorners,
  useSensor,
  useSensors,
} from "@dnd-kit/core";

import type { DragEndEvent } from "@dnd-kit/core";

import {
  useDraggable,
  useDroppable,
} from "@dnd-kit/core";

import { CSS } from "@dnd-kit/utilities";

import {
  getProject,
  getProjectTasks,
  createTask,
  updateTaskStatus,
  updateTask,
  deleteTask,
} from "../api";

import type { Project, Task } from "../api";

// The four Kanban columns.
const statusColumns: {
  status: Task["status"];
  title: string;
}[] = [
  { status: "TODO", title: "To-do" },
  { status: "IN_PROGRESS", title: "In Progress" },
  { status: "REVIEW", title: "Review" },
  { status: "DONE", title: "Done" },
];

// Makes an individual task card draggable.
function DraggableTask({
  taskId,
  disabled,
  children,
}: {
  taskId: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    isDragging,
  } = useDraggable({
    id: taskId,
    disabled,
  });

  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      className="draggable-task"
      style={style}
    >
      <button
        type="button"
        className="drag-handle"
        aria-label="Drag task"
        title="Drag to move task"
        {...attributes}
        {...listeners}
      >
        ⠿
      </button>

      {children}
    </div>
  );
}

// Makes a Kanban column a drop target.
function DroppableColumn({
  status,
  title,
  count,
  children,
}: {
  status: Task["status"];
  title: string;
  count: number;
  children: ReactNode;
}) {
  const { isOver, setNodeRef } = useDroppable({
    id: status,
  });

  return (
    <section
      ref={setNodeRef}
      className={`kanban-column ${
        isOver ? "kanban-column-over" : ""
      }`}
    >
      <div className="kanban-column-header">
        <h3>{title}</h3>
        <span className="kanban-column-count">
          {count}
        </span>
      </div>

      <div className="kanban-column-tasks">
        {children}
      </div>
    </section>
  );
}

function ProjectDetailsPage() {
  const { projectId } = useParams<{ projectId: string }>();

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [tasks, setTasks] = useState<Task[]>([]);
  const [tasksLoading, setTasksLoading] = useState(true);

  const [taskTitle, setTaskTitle] = useState("");
  const [taskDescription, setTaskDescription] = useState("");
  const [taskPriority, setTaskPriority] = useState<Task["priority"]>("MEDIUM");
  const [creatingTask, setCreatingTask] = useState(false);
  const [taskError, setTaskError] = useState("");

  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPriority, setEditPriority] = useState<Task["priority"]>("MEDIUM");
  const [savingEdit, setSavingEdit] = useState(false);

  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);

  const [showTaskForm, setShowTaskForm] = useState(false);

  // Configure mouse and keyboard drag interactions.
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 6,
      },
    }),
    useSensor(KeyboardSensor),
  );

  // Create a new task.
  async function handleCreateTask(
    event: React.SubmitEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    if (!projectId) {
      setTaskError("Missing project ID.");
      return;
    }

    try {
      setCreatingTask(true);
      setTaskError("");

      const newTask = await createTask(
        projectId,
        taskTitle,
        taskDescription,
        taskPriority,
      );

      setTasks((currentTasks) => [
        ...currentTasks,
        newTask,
      ]);

      setTaskTitle("");
      setTaskDescription("");
      setTaskPriority("MEDIUM");
    } catch (err) {
      setTaskError(
        err instanceof Error
          ? err.message
          : "Could not create task.",
      );
    } finally {
      setCreatingTask(false);
    }
  }

  // Update a tasks status in the backend and frontend.
  async function handleStatusChange(
    taskId: string,
    newStatus: Task["status"],
  ) {
    if (!projectId) {
      setTaskError("Missing project ID.");
      return;
    }

    try {
      setTaskError("");

      const updatedTask = await updateTaskStatus(
        projectId,
        taskId,
        newStatus,
      );

      setTasks((currentTasks) =>
        currentTasks.map((task) =>
          task.id === taskId ? updatedTask : task,
        ),
      );
    } catch (err) {
      setTaskError(
        err instanceof Error
          ? err.message
          : "Could not update task status.",
      );
    }
  }

  // Handle dropping a task onto a Kanban column or another task.
  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (!over) {
      return;
    }

    const taskId = String(active.id);
    const overId = String(over.id);

    // First check whether the target is a column.
    const targetColumn = statusColumns.find(
      (column) => column.status === overId,
    );

    // If the target is another task, use that tasks column.
    const targetTask = tasks.find(
      (task) => task.id === overId,
    );

    const newStatus =
      targetColumn?.status ?? targetTask?.status;

    if (!newStatus) {
      return;
    }

    const draggedTask = tasks.find(
      (task) => task.id === taskId,
    );

    if (!draggedTask || draggedTask.status === newStatus) {
      return;
    }

    void handleStatusChange(taskId, newStatus);
  }

  // Start editing a task.
  function handleStartEditing(task: Task) {
    setEditingTaskId(task.id);
    setEditTitle(task.title);
    setEditDescription(task.description ?? "");
    setEditPriority(task.priority);
    setTaskError("");
  }

  // Save task edits.
  async function handleSaveEdit(taskId: string) {
    if (!projectId) {
      setTaskError("Missing project ID.");
      return;
    }

    if (!editTitle.trim()) {
      setTaskError("Task title cannot be empty.");
      return;
    }

    try {
      setSavingEdit(true);
      setTaskError("");

      const updatedTask = await updateTask(
        projectId,
        taskId,
        {
          title: editTitle.trim(),
          description: editDescription.trim() || null,
          priority: editPriority,
        },
      );

      setTasks((currentTasks) =>
        currentTasks.map((task) =>
          task.id === taskId ? updatedTask : task,
        ),
      );

      setEditingTaskId(null);
    } catch (err) {
      setTaskError(
        err instanceof Error
          ? err.message
          : "Could not update task.",
      );
    } finally {
      setSavingEdit(false);
    }
  }

  // Cancel editing.
  function handleCancelEdit() {
    setEditingTaskId(null);
    setTaskError("");
  }

  // Delete a task.
  async function handleDeleteTask(taskId: string) {
    if (!projectId) {
      setTaskError("Missing project ID.");
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to delete this task? This action cannot be undone.",
    );

    if (!confirmed) {
      return;
    }

    try {
      setDeletingTaskId(taskId);
      setTaskError("");

      await deleteTask(projectId, taskId);

      setTasks((currentTasks) =>
        currentTasks.filter(
          (task) => task.id !== taskId,
        ),
      );
    } catch (err) {
      setTaskError(
        err instanceof Error
          ? err.message
          : "Could not delete task.",
      );
    } finally {
      setDeletingTaskId(null);
    }
  }

  // Load project and tasks.
  useEffect(() => {
    if (!projectId) {
      setError("Missing project ID.");
      setLoading(false);
      setTasksLoading(false);
      return;
    }

    const id = projectId;

    async function loadProject() {
      try {
        setError("");
        const data = await getProject(id);
        setProject(data);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not load project.",
        );
      } finally {
        setLoading(false);
      }
    }

    async function loadTasks() {
      try {
        const data = await getProjectTasks(id);
        setTasks(data);
      } catch (err) {
        console.error("Failed to load tasks:", err);
      } finally {
        setTasksLoading(false);
      }
    }

    void loadProject();
    void loadTasks();
  }, [projectId]);

  return (
    <main className="app">
      <header className="topbar">
        <Link className="brand" to="/">
          <span className="brand-mark">S</span>
          SprintBoard
        </Link>

        <span className="topbar-label">
          PROJECT WORKSPACE
        </span>
      </header>

      <section className="content">
        <Link className="back-link" to="/">
          &larr; All projects
        </Link>

        {loading ? (
          <p className="state-message">
            Loading project...
          </p>
        ) : error ? (
          <p className="error-message">{error}</p>
        ) : project ? (
          <>
            <div className="page-heading">
              <p className="eyebrow">
                PROJECT WORKSPACE
              </p>

              <h1>{project.name}</h1>

              <p className="subtitle">
                {project.description?.trim() ||
                  "No description provided."}
              </p>
            </div>

            <section className="tasks-section">
              <div className="tasks-toolbar">
                <h2>Tasks</h2>

                <button
                  type="button"
                  className="create-task-toggle"
                  onClick={() =>
                    setShowTaskForm((current) => !current)
                  }
                  aria-expanded={showTaskForm}
                  aria-controls="create-task-form"
                >
                  {showTaskForm
                    ? "Cancel"
                    : "+ Create task"}
                </button>
              </div>

              {/* Task creation form */}
              {showTaskForm && (
                <form
                  id="create-task-form"
                  onSubmit={handleCreateTask}
                  className="task-form"
                >
                  <div>
                    <label htmlFor="task-title">
                      Task title
                    </label>

                    <input
                      id="task-title"
                      type="text"
                      value={taskTitle}
                      onChange={(event) =>
                        setTaskTitle(event.target.value)
                      }
                      placeholder="e.g. Build login page"
                      maxLength={200}
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="task-description">
                      Description
                    </label>

                    <textarea
                      id="task-description"
                      value={taskDescription}
                      onChange={(event) =>
                        setTaskDescription(event.target.value)
                      }
                      placeholder="Describe what needs to be done..."
                      maxLength={5000}
                    />
                  </div>

                  <div>
                    <label htmlFor="task-priority">
                      Priority
                    </label>

                    <select
                      id="task-priority"
                      value={taskPriority}
                      onChange={(event) =>
                        setTaskPriority(
                          event.target.value as Task["priority"],
                        )
                      }
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="URGENT">Urgent</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={creatingTask}
                  >
                    {creatingTask
                      ? "Creating..."
                      : "Create task"}
                  </button>

                  {taskError && (
                    <p role="alert">{taskError}</p>
                  )}
                </form>
              )}

              {/* Kanban board */}
              {tasksLoading ? (
                <p>Loading tasks...</p>
              ) : (
                <div className="kanban-board-wrapper">
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCorners}
                    onDragEnd={handleDragEnd}
                  >
                    <div className="kanban-board">
                      {statusColumns.map((column) => {
                        const columnTasks = tasks.filter(
                          (task) =>
                            task.status === column.status,
                        );

                        return (
                          <DroppableColumn
                            key={column.status}
                            status={column.status}
                            title={column.title}
                            count={columnTasks.length}
                          >
                            {columnTasks.length === 0 ? (
                              <p className="kanban-empty">
                                No tasks here yet.
                              </p>
                            ) : (
                              columnTasks.map((task) => (
                                <DraggableTask
                                  key={task.id}
                                  taskId={task.id}
                                  disabled={
                                    editingTaskId === task.id
                                  }
                                >
                                  <article className="task-card">
                                    {editingTaskId === task.id ? (
                                      <div className="task-edit-form">
                                        <h3>Edit task</h3>

                                        <label
                                          htmlFor={`edit-title-${task.id}`}
                                        >
                                          Title
                                        </label>

                                        <input
                                          id={`edit-title-${task.id}`}
                                          type="text"
                                          value={editTitle}
                                          onChange={(event) =>
                                            setEditTitle(
                                              event.target.value,
                                            )
                                          }
                                          maxLength={200}
                                          required
                                        />

                                        <label
                                          htmlFor={`edit-description-${task.id}`}
                                        >
                                          Description
                                        </label>

                                        <textarea
                                          id={`edit-description-${task.id}`}
                                          value={editDescription}
                                          onChange={(event) =>
                                            setEditDescription(
                                              event.target.value,
                                            )
                                          }
                                          maxLength={5000}
                                        />

                                        <label
                                          htmlFor={`edit-priority-${task.id}`}
                                        >
                                          Priority
                                        </label>

                                        <select
                                          id={`edit-priority-${task.id}`}
                                          value={editPriority}
                                          onChange={(event) =>
                                            setEditPriority(
                                              event.target.value as Task["priority"],
                                            )
                                          }
                                        >
                                          <option value="LOW">
                                            Low
                                          </option>
                                          <option value="MEDIUM">
                                            Medium
                                          </option>
                                          <option value="HIGH">
                                            High
                                          </option>
                                          <option value="URGENT">
                                            Urgent
                                          </option>
                                        </select>

                                        <div className="task-edit-actions">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleSaveEdit(task.id)
                                            }
                                            disabled={savingEdit}
                                          >
                                            {savingEdit
                                              ? "Saving..."
                                              : "Save"}
                                          </button>

                                          <button
                                            type="button"
                                            onClick={handleCancelEdit}
                                            disabled={savingEdit}
                                          >
                                            Cancel
                                          </button>
                                        </div>
                                      </div>
                                    ) : (
                                      <>
                                        <h3>{task.title}</h3>

                                        {task.description && (
                                          <p>{task.description}</p>
                                        )}

                                        <div className="task-status-control">
                                          <label
                                            htmlFor={`status-${task.id}`}
                                          >
                                            Move to
                                          </label>

                                          <select
                                            id={`status-${task.id}`}
                                            value={task.status}
                                            onChange={(event) =>
                                              handleStatusChange(
                                                task.id,
                                                event.target.value as Task["status"],
                                              )
                                            }
                                          >
                                            {statusColumns.map(
                                              (statusColumn) => (
                                                <option
                                                  key={statusColumn.status}
                                                  value={statusColumn.status}
                                                >
                                                  {statusColumn.title}
                                                </option>
                                              ),
                                            )}
                                          </select>
                                        </div>

                                        <p
                                          className={`task-priority priority-${task.priority.toLowerCase()}`}
                                        >
                                          <span>Priority</span>
                                          <strong>
                                            {task.priority}
                                          </strong>
                                        </p>

                                        <div className="task-actions">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleStartEditing(task)
                                            }
                                          >
                                            Edit
                                          </button>

                                          <button
                                            type="button"
                                            className="delete-button"
                                            onClick={() =>
                                              handleDeleteTask(task.id)
                                            }
                                            disabled={
                                              deletingTaskId === task.id
                                            }
                                          >
                                            {deletingTaskId === task.id
                                              ? "Deleting..."
                                              : "Delete"}
                                          </button>
                                        </div>
                                      </>
                                    )}
                                  </article>
                                </DraggableTask>
                              ))
                            )}
                          </DroppableColumn>
                        );
                      })}
                    </div>
                  </DndContext>
                </div>
              )}
            </section>
          </>
        ) : null}
      </section>
    </main>
  );
}

export default ProjectDetailsPage;
