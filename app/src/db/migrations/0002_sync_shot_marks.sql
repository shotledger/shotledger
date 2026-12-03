-- shot_marks joins the synced tables (docs/specs/sync-shot-marks-spec.md §3.3).
-- drizzle-kit models neither triggers nor seed rows, so this file is by hand:
-- the outbox trigger pair, the same text as the shots pair, and a backfill
-- that queues the marks this phone already holds so they reach the server.
CREATE TRIGGER `sync_outbox_shot_marks_insert` AFTER INSERT ON `shot_marks`
WHEN (SELECT `applying` FROM `sync_control` WHERE `id` = 0) = 0
BEGIN
  UPDATE `sync_control` SET `last_rev` = `last_rev` + 1 WHERE `id` = 0;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`, `rev`, `client_change_id`)
    VALUES ('shot_marks', new.`id`, (SELECT `last_rev` FROM `sync_control` WHERE `id` = 0), NULL)
    ON CONFLICT(`table_name`, `row_id`) DO UPDATE
      SET `rev` = excluded.`rev`, `client_change_id` = NULL;
END;
--> statement-breakpoint
CREATE TRIGGER `sync_outbox_shot_marks_update` AFTER UPDATE ON `shot_marks`
WHEN (SELECT `applying` FROM `sync_control` WHERE `id` = 0) = 0
BEGIN
  UPDATE `sync_control` SET `last_rev` = `last_rev` + 1 WHERE `id` = 0;
  INSERT INTO `sync_outbox` (`table_name`, `row_id`, `rev`, `client_change_id`)
    VALUES ('shot_marks', new.`id`, (SELECT `last_rev` FROM `sync_control` WHERE `id` = 0), NULL)
    ON CONFLICT(`table_name`, `row_id`) DO UPDATE
      SET `rev` = excluded.`rev`, `client_change_id` = NULL;
END;
--> statement-breakpoint
-- Backfill (S8): every existing mark, tombstones included, each with its own
-- rev above the current last_rev, as one trigger firing per row would give.
INSERT INTO `sync_outbox` (`table_name`, `row_id`, `rev`, `client_change_id`)
  SELECT 'shot_marks', `id`,
    (SELECT `last_rev` FROM `sync_control` WHERE `id` = 0)
      + ROW_NUMBER() OVER (ORDER BY `created_at`, `id`),
    NULL
  FROM `shot_marks`
  WHERE true
  ON CONFLICT(`table_name`, `row_id`) DO NOTHING;
--> statement-breakpoint
UPDATE `sync_control`
  SET `last_rev` = `last_rev` + (SELECT COUNT(*) FROM `shot_marks`)
  WHERE `id` = 0;
