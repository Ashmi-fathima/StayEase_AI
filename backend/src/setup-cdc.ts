import pool from "./db";

pool.query(`
  CREATE OR REPLACE FUNCTION capture_room_change() RETURNS trigger AS $$
  BEGIN
    INSERT INTO outbox_events (event_type, payload)
    VALUES ('room:updated', jsonb_build_object('room', to_jsonb(NEW)));
    RETURN NEW;
  END;
  $$ LANGUAGE plpgsql;
  DROP TRIGGER IF EXISTS rooms_cdc ON rooms;
  CREATE TRIGGER rooms_cdc AFTER INSERT OR UPDATE ON rooms
  FOR EACH ROW EXECUTE FUNCTION capture_room_change();
`).then(() => console.log("CDC trigger installed"))
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => pool.end());
