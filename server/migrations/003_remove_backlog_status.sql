-- Move existing BACKLOG tasks to TODO.
UPDATE tasks
SET status = 'TODO'
WHERE status = 'BACKLOG';

-- Create a replacement enum without BACKLOG.
CREATE TYPE task_status_new AS ENUM (
    'TODO',
    'IN_PROGRESS',
    'REVIEW',
    'DONE'
);

-- Remove the old default before changing the column type.
ALTER TABLE tasks
ALTER COLUMN status DROP DEFAULT;

-- Convert the column to the new enum.
ALTER TABLE tasks
ALTER COLUMN status TYPE task_status_new
USING status::text::task_status_new;

-- Replace the old enum with the new one.
DROP TYPE task_status;

ALTER TYPE task_status_new RENAME TO task_status;

-- Set the new default.
ALTER TABLE tasks
ALTER COLUMN status SET DEFAULT 'TODO';