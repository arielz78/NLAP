-- Decision_Log §117: the Confirm job signs into beehiiv's MCP with a refresh token that beehiiv rotates on every
-- use. The runner saves each new token here before doing anything else, so the next run can sign in. One row per
-- service; read and written only by the runner (scripts/confirm/beehiivFill.js), never by the console.
CREATE TABLE service_tokens (
  name text PRIMARY KEY,
  client_id text NOT NULL,
  refresh_token text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
