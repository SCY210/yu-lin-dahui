-- 只为宗门的最早定时发放建索引；没有待发计划时定时任务不读取宗门正文。
CREATE INDEX settings_reward_schedule_due ON settings(json_extract(payload,'$.rewardScheduleNext'))
WHERE id='club' AND json_extract(payload,'$.rewardScheduleNext') IS NOT NULL;
