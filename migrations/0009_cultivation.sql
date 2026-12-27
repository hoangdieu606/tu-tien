ALTER TABLE editors ADD COLUMN total_points INTEGER NOT NULL DEFAULT 0 CHECK(total_points>=0);
CREATE INDEX points_top ON editors(total_points DESC,id) WHERE total_points>0;
ALTER TABLE editors ADD COLUMN login_day TEXT;
ALTER TABLE editors ADD COLUMN pending_from INTEGER;
-- Same order as the guide's realms. A changed sequence of realms resets custom thresholds.
ALTER TABLE guides ADD COLUMN thresholds TEXT CHECK(thresholds IS NULL OR json_valid(thresholds));
CREATE TRIGGER reset_thresholds AFTER UPDATE OF realms ON guides
WHEN NEW.thresholds IS NOT NULL AND
 (SELECT json_group_array(value->>'name') FROM json_each(NEW.realms)) <>
 (SELECT json_group_array(value->>'name') FROM json_each(OLD.realms)) BEGIN
 UPDATE guides SET thresholds=NULL WHERE slug=NEW.slug;
END;

CREATE TABLE point_events (
 id INTEGER PRIMARY KEY,
 event_key TEXT NOT NULL UNIQUE,
 user_id INTEGER NOT NULL REFERENCES editors(id),
 actor INTEGER NOT NULL REFERENCES editors(id),
 kind TEXT NOT NULL CHECK(kind IN ('login','comment','like','approval','reverse')),
 delta INTEGER NOT NULL CHECK(
  (kind='login' AND delta=10) OR (kind='comment' AND delta=5) OR
  (kind='like' AND delta=2) OR (kind='approval' AND delta=50) OR
  (kind='reverse' AND delta IN (-5,-2))
 ),
 created INTEGER NOT NULL DEFAULT(unixepoch()),
 day_vn TEXT NOT NULL DEFAULT(date('now','+7 hours')),
 comment_id INTEGER REFERENCES comments(id),
 like_id INTEGER REFERENCES comment_likes(id),
 suggestion_id INTEGER REFERENCES suggestions(id),
 reverses_id INTEGER UNIQUE REFERENCES point_events(id),
 CHECK((kind='reverse')=(reverses_id IS NOT NULL))
);
CREATE INDEX points_history ON point_events(user_id,id DESC);
CREATE INDEX points_daily ON point_events(user_id,kind,day_vn);
CREATE INDEX points_comment ON point_events(comment_id);
CREATE INDEX points_like ON point_events(like_id);
CREATE INDEX points_suggestion ON point_events(suggestion_id);
CREATE TRIGGER balance AFTER INSERT ON point_events BEGIN
 UPDATE editors SET total_points=total_points+NEW.delta,
 pending_from=CASE WHEN NEW.delta>0 THEN min(coalesce(pending_from,total_points),total_points) ELSE pending_from END
 WHERE id=NEW.user_id;
END;
CREATE TRIGGER login_day AFTER INSERT ON editor_sessions BEGIN
 UPDATE editors SET login_day=date('now','+7 hours')
 WHERE id=NEW.editor_id AND login_day IS NOT date('now','+7 hours');
END;
CREATE TRIGGER daily_reward AFTER UPDATE OF login_day ON editors
WHEN NEW.login_day IS NOT OLD.login_day AND NEW.login_day=date('now','+7 hours') BEGIN
 INSERT INTO point_events(event_key,user_id,actor,kind,delta)
 VALUES('login/'||NEW.id||'/'||NEW.login_day,NEW.id,NEW.id,'login',10)
 ON CONFLICT(event_key) DO NOTHING;
END;
CREATE TRIGGER comment_reward AFTER INSERT ON comments
WHEN (SELECT count(*) FROM point_events WHERE user_id=NEW.author AND kind='comment'
 AND day_vn=date('now','+7 hours'))<5 BEGIN
 INSERT INTO point_events(event_key,user_id,actor,kind,delta,comment_id)
 VALUES('comment/'||NEW.id,NEW.author,NEW.author,'comment',5,NEW.id);
END;
CREATE TRIGGER like_reward AFTER INSERT ON comment_likes BEGIN
 INSERT INTO point_events(event_key,user_id,actor,kind,delta,comment_id,like_id)
 SELECT 'like/'||NEW.id,c.author,NEW.actor,'like',2,c.id,NEW.id FROM comments c
 WHERE c.id=NEW.comment_id AND c.author<>NEW.actor AND c.deleted_at IS NULL
 AND (SELECT count(*) FROM point_events WHERE user_id=c.author AND kind='like'
 AND day_vn=date('now','+7 hours'))<10;
END;
CREATE TRIGGER approval_reward AFTER UPDATE OF status ON suggestions
WHEN OLD.status='pending' AND NEW.status='approved' AND NEW.author<>NEW.reviewer BEGIN
 INSERT INTO point_events(event_key,user_id,actor,kind,delta,suggestion_id)
 VALUES('approval/'||NEW.id,NEW.author,NEW.reviewer,'approval',50,NEW.id);
END;
-- Removing a comment also deactivates each like in remove_comment. Both paths
-- reverse only an actual award. A spent daily slot is never refunded.
CREATE TRIGGER reverse_like AFTER UPDATE OF removed_at ON comment_likes
WHEN OLD.removed_at IS NULL AND NEW.removed_at IS NOT NULL BEGIN
 INSERT INTO point_events(event_key,user_id,actor,kind,delta,comment_id,like_id,reverses_id)
 SELECT 'reverse/'||id,user_id,coalesce((SELECT removed_by FROM comments WHERE id=NEW.comment_id),NEW.actor),
 'reverse',-delta,comment_id,like_id,id FROM point_events
 WHERE like_id=NEW.id AND kind='like' ON CONFLICT(reverses_id) DO NOTHING;
END;
CREATE TRIGGER reverse_comment AFTER UPDATE OF deleted_at ON comments
WHEN OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL BEGIN
 INSERT INTO point_events(event_key,user_id,actor,kind,delta,comment_id,reverses_id)
 SELECT 'reverse/'||id,user_id,NEW.removed_by,'reverse',-delta,comment_id,id FROM point_events
 WHERE comment_id=NEW.id AND kind='comment' ON CONFLICT(reverses_id) DO NOTHING;
END;
