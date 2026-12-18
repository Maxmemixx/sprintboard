
import { Router } from "express";
import { z } from "zod";
import { pool } from "../db/pool.js";

const router = Router({ mergeParams: true });

// GET /api/projects/:projectId/tasks
router.get("/", async (req, res) => {
    const projectIdResult = z.string().uuid().safeParse(
    (req.params as { projectId: string }).projectId,
    );

  if (!projectIdResult.success) {
    res.status(400).json({ error: "Invalid project ID" });
    return;
  }

  const projectId = projectIdResult.data;

  try {
    // Check that the project exists.
    const projectResult = await pool.query(
      "SELECT id FROM projects WHERE id = $1",
      [projectId],
    );

    if (projectResult.rows.length === 0) {
      res.status(404).json({ error: "Project not found" });
      return;
    }

    // Retrieve tasks belonging to this project.
    const result = await pool.query(
      `SELECT
         id,
         project_id,
         title,
         description,
         status,
         priority,
         due_date,
         position,
         creator_id,
         assignee_id,
         created_at,
         updated_at
       FROM tasks
       WHERE project_id = $1
       ORDER BY position ASC, created_at ASC`,
      [projectId],
    );

    res.json({ tasks: result.rows });
  } catch (error) {
    console.error("Failed to fetch project tasks:", error);
    res.status(500).json({ error: "Failed to fetch project tasks" });
  }
});

// POST /api/projects/:projectId/tasks
router.post("/", async (req, res) => {
  const projectIdResult = z.string().uuid().safeParse(
    (req.params as { projectId: string }).projectId,
  );

  if (!projectIdResult.success) {
    res.status(400).json({ error: "Invalid project ID" });
    return;
  }

  const projectId = projectIdResult.data;

  const createTaskSchema = z.object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(5000).optional(),
    priority: z
      .enum(["LOW", "MEDIUM", "HIGH", "URGENT"])
      .default("MEDIUM"),
  });

  const parsed = createTaskSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid task data",
      details: parsed.error.flatten(),
    });
    return;
  }

  try {
    // Check that the project exists.
    const projectResult = await pool.query(
      "SELECT id FROM projects WHERE id = $1",
      [projectId],
    );

    if (projectResult.rows.length === 0) {
      res.status(404).json({ error: "Project not found" });
      return;
    }

    // Find the next position in this project's task list.
    const positionResult = await pool.query(
      `SELECT COALESCE(MAX(position), -1) + 1 AS next_position
       FROM tasks
       WHERE project_id = $1`,
      [projectId],
    );

    const nextPosition = positionResult.rows[0].next_position;

    // Create the task.
    const result = await pool.query(
      `INSERT INTO tasks (
         project_id,
         title,
         description,
         priority,
         position,
         creator_id
       )
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        projectId,
        parsed.data.title,
        parsed.data.description ?? null,
        parsed.data.priority,
        nextPosition,
        "adf2ef73-810c-43c7-b023-0541119409eb",
      ],
    );

    res.status(201).json({ task: result.rows[0] });
  } catch (error) {
    console.error("Failed to create task:", error);
    res.status(500).json({ error: "Failed to create task" });
  }
});

// PATCH /api/projects/:projectId/tasks/:taskId
router.patch("/:taskId", async (req, res) => {
  const projectIdResult = z.string().uuid().safeParse(
    (req.params as unknown as {
      projectId: string;
      taskId: string;
    }).projectId,
  );

  const taskIdResult = z.string().uuid().safeParse(req.params.taskId);

  if (!projectIdResult.success || !taskIdResult.success) {
    res.status(400).json({ error: "Invalid project or task ID" });
    return;
  }

  const updateTaskSchema = z.object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).optional(),
    status: z.enum(["BACKLOG", "TODO", "IN_PROGRESS", "DONE"]).optional(),
  }).refine(
    (data) => Object.keys(data).length > 0,
    { message: "At least one field must be provided." },
  );

  const parsed = updateTaskSchema.safeParse(req.body);

  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid task data",
      details: parsed.error.flatten(),
    });
    return;
  }

  try {
    const result = await pool.query(
      `UPDATE tasks
      SET
        title = COALESCE($1, title),
        description = CASE
          WHEN $2 THEN $3
          ELSE description
        END,
        priority = COALESCE($4, priority),
        status = COALESCE($5, status)
      WHERE id = $6 AND project_id = $7
      RETURNING *`,
      [
        parsed.data.title ?? null,
        parsed.data.description !== undefined,
        parsed.data.description ?? null,
        parsed.data.priority ?? null,
        parsed.data.status ?? null,
        taskIdResult.data,
        projectIdResult.data,
      ],
    );

    if (result.rows.length === 0) {
      res.status(404).json({ error: "Task not found" });
      return;
    }

    res.json({ task: result.rows[0] });
  } catch (error) {
    console.error("Failed to update task:", error);
    res.status(500).json({ error: "Failed to update task" });
  }
});

// DELETE
router.delete("/:taskId", async (req, res) => {
  const projectId = (
    req.params as unknown as {
      projectId: string;
      taskId: string;
    }
  ).projectId;

  const taskId = req.params.taskId;

  const projectIdResult = z.string().uuid().safeParse(projectId);
  const taskIdResult = z.string().uuid().safeParse(taskId);

  if (!projectIdResult.success || !taskIdResult.success) {
    res.status(400).json({
      error: "Invalid project ID or task ID.",
    });
    return;
  }

  try {
    const result = await pool.query(
      `DELETE FROM tasks
       WHERE id = $1 AND project_id = $2
       RETURNING id`,
      [taskIdResult.data, projectIdResult.data],
    );

    if (result.rowCount === 0) {
      res.status(404).json({
        error: "Task not found.",
      });
      return;
    }

    res.json({
      message: "Task deleted successfully.",
      taskId: result.rows[0].id,
    });
  } catch (err) {
    console.error("Failed to delete task:", err);

    res.status(500).json({
      error: "Could not delete task.",
    });
  }
});


export default router;
