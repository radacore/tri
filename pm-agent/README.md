# BrandingPulse PM: agent AI project manager

The agent runs every morning at 08:00 WIB on Claude Managed Agents. It reads order data through the API, then writes a report and draft replies to **Admin → AI Assistant**. It never sends email and cannot change orders.

> Managed Agents is still in beta. Cost = sandbox runtime + tokens; each run is capped at $1 (`budget` in `deployment-daily.yaml`). Session history is kept by Anthropic until deleted.

## Security model

| What the agent can do | What it cannot do |
|---|---|
| `GET /api/v1/agent/summary`, `/orders`, `/inbox` | Log in as admin, change or delete orders, settings and content |
| `POST /api/v1/agent/reports` (max 12 per 24 hours) | Send email, refund, contact clients |
| Reach `brandingpulse.co` | Reach any other host (networking `limited`) |

- The `AGENT_API_TOKEN` token is separate from the admin JWT. If it is empty on the server, every `/agent` endpoint returns 404.
- The token is stored in a Claude vault. The sandbox sees only a placeholder; the real value is inserted into the `Authorization` header when the request leaves the sandbox, and only for `brandingpulse.co`.
- Client text (brief, notes) is treated as data. Text that tries to give the agent an order is reported as `urgent`.

## Setup (one time)

Run every command from the `pm-agent/` folder. You need `ant` version 2.18.0 or later (`brew install anthropics/tap/ant`) and an account signed in with `ant auth login`.

**1. Server: create the token and run the migration**

```bash
openssl rand -hex 32
```

Add `AGENT_API_TOKEN=<result>` to `/opt/brandingpulse/.env` on the server, then deploy the backend. `migrate_agent.sql` runs automatically through `deploy.sh`.

**2. Create the agent, environment and vault**

```bash
ant apply --dry-run -v agents/brandingpulse-pm/agent.md agents/brandingpulse-pm/environment.yaml agents/brandingpulse-pm/vault.yaml
ant apply agents/brandingpulse-pm/agent.md agents/brandingpulse-pm/environment.yaml agents/brandingpulse-pm/vault.yaml
```

**3. Save the token in the vault** (in your own terminal; paste the token at the silent prompt)

```bash
VAULT_ID=$(jq -r '.resources["./agents/brandingpulse-pm/vault.yaml"].id' claude-lock.json)
read -rs CMA_BP_AGENT_TOKEN && export CMA_BP_AGENT_TOKEN
jq -n -f /dev/stdin <<'JQ' | ant beta:vaults:credentials create --vault-id "$VAULT_ID"
{
  display_name: "BrandingPulse agent API",
  auth: {
    type: "environment_variable",
    secret_name: "AGENT_API_TOKEN",
    secret_value: (env.CMA_BP_AGENT_TOKEN // error("CMA_BP_AGENT_TOKEN is not set")),
    networking: {type: "limited", allowed_hosts: ["brandingpulse.co"]},
    injection_location: {header: true, body: false}
  }
}
JQ
curl -sS -o /dev/null -w "%{http_code}\n" -H "Authorization: Bearer $CMA_BP_AGENT_TOKEN" https://brandingpulse.co/api/v1/agent/summary   # expect 200
unset CMA_BP_AGENT_TOKEN
```

**4. Deployment, test it once by hand first**

Put the vault ID (`echo $VAULT_ID`) in `vault_ids` in `deployment-daily.yaml`, then:

```bash
ant apply agents/brandingpulse-pm/deployment-daily.yaml
DEPL_ID=$(jq -r '.resources["./agents/brandingpulse-pm/deployment-daily.yaml"].id' claude-lock.json)
ant beta:deployments run --deployment-id "$DEPL_ID"
```

Check **Admin → AI Assistant**. If the report looks right, uncomment the `schedule:` line, run `ant apply agents/brandingpulse-pm/deployment-daily.yaml` again, and commit `claude-lock.json`.

## Turning the agent on and off

Use the **Turn off / Turn on** button in **Admin → AI Assistant**.

- **Off:** every `/api/v1/agent/*` endpoint returns 423, so the agent cannot read data or write reports.
- **Automatic schedule pause (optional, recommended):** add these two lines to the server `.env` and restart the API:
  ```
  ANTHROPIC_API_KEY=<Console API key, preferably from a dedicated workspace for this agent>
  AGENT_DEPLOYMENT_ID=<depl_... from claude-lock.json>
  ```
  The button will then pause and resume the deployment in Claude as well. While it is off, no runs happen and nothing is billed. Without these two lines, the schedule keeps firing, but each run stops at its first call (small cost).
- After the button pauses or resumes the deployment, `ant apply` on `deployment-daily.yaml` will refuse to run. Check that nobody made other changes, then run it with `--force`.

## Connect email later

The `GET /agent/inbox` endpoint currently returns `enabled: false`. Once there is a business email (Google Workspace is recommended), the backend fetches the latest email and passes it to this endpoint. The agent can then report emails that need a reply and write their drafts. The email credentials stay on the server and never reach the agent.
