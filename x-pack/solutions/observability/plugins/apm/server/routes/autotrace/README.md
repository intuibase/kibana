# AutoTrace (demo)

Demo-grade Kibana side of AutoTrace inside the APM plugin. Not production code.

- UI: APM > Settings > **AutoTrace** (`public/components/app/settings/autotrace/`)
- Pure logic: `common/autotrace/` (`validateDesiredState`, `previewChanges`, `computeWarnings`, `renderInstallScript`, `applyItemToggles`)
- Server: `server/routes/autotrace/`

## Enable

Default is OFF. In `config/kibana.dev.yml`:

```yaml
xpack.apm.featureFlags.autotraceEnabled: true
```

or start with `node scripts/kibana --dev --xpack.apm.featureFlags.autotraceEnabled=true`.
When off, the tab is hidden and every route returns 404.

## Storage

One hidden saved object per target (type `autotrace-demo-state`, id `host` / `k8s`) holding desired
state, last status and inventory as JSON. State survives Kibana restarts. Access goes through an
internal saved objects repository, so the external poller's API key needs no saved object
privileges. Read-modify-write is not atomic, which is fine for a demo. All access is in
`state_store.ts`, so the backend is swappable.

## Calling the API with curl

Internal routes need `kbn-xsrf` and `x-elastic-internal-origin: Kibana`. An external poller
authenticates with `Authorization: ApiKey <base64 key>`; the key needs the `apm` / `apm_write`
Kibana privileges. Locally you can use basic auth instead.

```bash
K=http://localhost:5601          # add your base path if any
A='-u elastic:changeme'          # or: -H "Authorization: ApiKey $KEY"
H=(-H 'kbn-xsrf: true' -H 'x-elastic-internal-origin: Kibana' -H 'Content-Type: application/json')

# install script (UI)
curl $A "${H[@]}" "$K/internal/apm/autotrace/install-script?target=host"

# desired state (agent/manager and UI)
curl $A "${H[@]}" "$K/internal/apm/autotrace/desired-state?target=host"

# replace desired state (UI); revision is bumped by the server
curl $A "${H[@]}" -X PUT "$K/internal/apm/autotrace/desired-state?target=host" -d '{
  "revision": 0, "target": "host",
  "obi": { "enabled": true, "excludes": [] },
  "agentInstrumentation": [ { "app": "orders", "language": "java", "enabled": true } ]
}'

# status report (agent/manager)
curl $A "${H[@]}" -X POST "$K/internal/apm/autotrace/status?target=host" -d '{
  "componentVersions": { "demoAgent": "0.1.0" }, "appliedRevision": 1, "lastError": null,
  "restartNeeded": [ { "app": "orders", "reason": "agent enabled", "command": "systemctl restart orders.service" } ],
  "reportedAt": "2026-12-01T12:00:00Z"
}'

# inventory report (agent/manager). Deviation: body is an object { items: [...] }, not a bare array.
curl $A "${H[@]}" -X POST "$K/internal/apm/autotrace/inventory?target=host" -d '{ "items": [ {
  "id": "demo-vm/orders", "name": "orders", "language": "java", "target": "host",
  "host": { "name": "demo-vm", "unit": "orders.service", "exe": "/usr/bin/java", "cmdline": "java -jar orders.jar", "containerised": false },
  "instrumentation": { "obi": true, "agent": false } } ] }'

# merged inventory + desired state + status (UI)
curl $A "${H[@]}" "$K/internal/apm/autotrace/inventory?target=host"

# dev only: seed fake inventory and status
curl $A "${H[@]}" -X POST "$K/internal/apm/autotrace/dev/seed-inventory?target=k8s"
```

Use `target=k8s` for Kubernetes; items then carry `k8s` instead of `host`
(`{ namespace, kind, workload, containers, annotations }`).

## Shapes

See `common/autotrace/types.ts` (`DesiredState`, `InventoryItem`, `AutotraceStatus`). They match
the spec in the demo prompt.

## Secrets

The ingest API key is typed in the UI and substituted into the script in the browser. It is never
sent to Kibana, logged or stored. The server renders `{{API_KEY}}` as a placeholder.

## Mocked / TODO

- `TODO(demo)` in `install_script_templates.ts`: Injector, OBI, Operator and demo agent/manager install steps, component versions, the systemd `ExecStart`, the manager image.
- `previewChanges` host rule lines use a placeholder syntax, not the real Injector/OBI format.
- Supported agent languages (`java`, `nodejs`, `python`, `dotnet`) are an assumption.
- K8s preview shows namespace annotations, as in the spec.
- Seed data in `seed_inventory.ts`.

## Manual test checklist

1. Flag on: AutoTrace tab visible in APM settings. Flag off: no tab, API returns 404.
2. Seed inventory for host and k8s: table populates.
3. Configure an app: preview changes when toggling.
4. Apply: `desired-state` revision increments (curl).
5. POST a status: "Connected, last seen" and applied revision appear.
6. After an agent toggle, the restart banner shows with a copyable command.
7. K8s: `orders` and `notifier` share container `app` in `shop`: "Scope broader than selection" shows.
8. Containerised host app (`payments`) and unsupported language (`legacy-go`): agent toggle disabled with a reason.
