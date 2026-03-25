local typedefs = require "kong.db.schema.typedefs"

return {
  name = "quantzen-enforcer",
  fields = {
    {
      consumer = typedefs.no_consumer
    },
    {
      protocols = typedefs.protocols_http
    },
    {
      config = {
        type = "record",
        fields = {
          { enforcement_url = { type = "string", required = true, default = "http://quantzen-middleware:4001/internal/enforce" } },
          { config_snapshot_url = { type = "string", required = true, default = "http://quantzen-middleware:4001/internal/config/snapshot" } },
          { environment = { type = "string", required = true, one_of = { "local", "uat", "prod" }, default = "local" } },
          { internal_token = { type = "string", required = true, len_min = 1 } },
          { config_ttl_seconds = { type = "integer", required = true, default = 10, between = { 1, 300 } } },
          { timeout_ms = { type = "integer", required = true, default = 2000, between = { 200, 10000 } } },
          { fail_open_monitor_disabled = { type = "boolean", required = true, default = true } },
          { default_fail_open = { type = "boolean", required = true, default = false } },
          { inject_upstream_headers = { type = "boolean", required = true, default = true } }
        }
      }
    }
  }
}
