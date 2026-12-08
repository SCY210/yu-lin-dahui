-- Notification point status reads only this account's notificationPoints audits (lib/notification-enrollment.ts).
-- A partial expression index replaces a scan of every audit row on each notification request.
CREATE INDEX `audits_notification_points_actor` ON `audits` (json_extract(`payload`,'$.actor')) WHERE json_extract(`payload`,'$.action')='notificationPoints';
