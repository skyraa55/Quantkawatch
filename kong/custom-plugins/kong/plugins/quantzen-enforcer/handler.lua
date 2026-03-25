local cjson = require "cjson.safe"
local http = require "resty.http"

local QuantzenEnforcerHandler = {
  VERSION = "1.0.0",
  PRIORITY = 900
}

local snapshot_cache = {
  fetched_at = 0,
  value = nil
}

local function current_request_id()
  return ngx.var.request_id or "unknown-request-id"
end

local function now_seconds()
  return ngx.now()
end

local function read_body_object()
  local raw = kong.request.get_raw_body()
  if not raw or raw == "" then
    return {}
  end
  local decoded, err = cjson.decode(raw)
  if not decoded then
    return nil, "invalid_json_body:" .. (err or "decode_failed")
  end
  return decoded
end

local function request_json(httpc, method, url, timeout, payload, token)
  httpc:set_timeout(timeout)
  local headers = {
    ["content-type"] = "application/json",
    ["x-qz-internal-token"] = token
  }

  local res, err = httpc:request_uri(url, {
    method = method,
    body = payload and cjson.encode(payload) or nil,
    headers = headers
  })
  if not res then
    return nil, "http_error:" .. (err or "request_failed")
  end

  local decoded, decode_err = cjson.decode(res.body or "{}")
  if not decoded then
    return nil, "decode_error:" .. (decode_err or "invalid_json")
  end

  return { status = res.status, body = decoded }, nil
end

local function resolve_service(snapshot, path)
  if not snapshot or not snapshot.services then
    return nil
  end

  local best = nil
  for _, service in ipairs(snapshot.services) do
    local prefix = service.route_prefix or ""
    if path:sub(1, #prefix) == prefix then
      if not best or #prefix > #(best.route_prefix or "") then
        best = service
      end
    end
  end
  return best
end

local function fail_open_for_service(conf, service)
  if not service then
    return conf.default_fail_open
  end
  if conf.fail_open_monitor_disabled and (service.enforcement_mode == "monitor" or service.enforcement_mode == "disabled") then
    return true
  end
  return false
end

function QuantzenEnforcerHandler:access(conf)
  local method = kong.request.get_method()
  local path = kong.request.get_path()
  local headers = kong.request.get_headers()
  local body, body_err = read_body_object()

  if body_err then
    return kong.response.exit(400, {
      error = "invalid_payload",
      reason = "Request body must be valid JSON",
      decision = "blocked",
      transaction_id = current_request_id(),
      timestamp = os.date("!%Y-%m-%dT%H:%M:%SZ")
    })
  end

  local httpc = http.new()
  local snapshot = snapshot_cache.value
  local stale = (snapshot == nil) or ((now_seconds() - snapshot_cache.fetched_at) > conf.config_ttl_seconds)

  if stale then
    local snapshot_response, snapshot_err = request_json(
      httpc,
      "GET",
      conf.config_snapshot_url .. "?environment=" .. conf.environment,
      conf.timeout_ms,
      nil,
      conf.internal_token
    )
    if snapshot_response and snapshot_response.status == 200 and snapshot_response.body then
      snapshot = snapshot_response.body
      snapshot_cache.value = snapshot
      snapshot_cache.fetched_at = now_seconds()
    else
      kong.log.warn("quantzen-enforcer snapshot refresh failed: ", snapshot_err or (snapshot_response and snapshot_response.status))
    end
  end

  local service_hint = resolve_service(snapshot, path)
  local enforcement_payload = {
    method = method,
    path = path,
    headers = headers,
    body = body,
    environment = conf.environment,
    service_hint = service_hint and service_hint.service_id or nil
  }

  local enforcement, enforcement_err = request_json(
    httpc,
    "POST",
    conf.enforcement_url,
    conf.timeout_ms,
    enforcement_payload,
    conf.internal_token
  )

  if not enforcement or enforcement.status ~= 200 then
    local should_open = fail_open_for_service(conf, service_hint)
    if should_open then
      kong.log.warn("quantzen-enforcer fail-open due to internal enforcement call failure: ", enforcement_err or enforcement.status)
      if conf.inject_upstream_headers then
        kong.service.request.set_header("X-QZ-Decision", "allow")
        kong.service.request.set_header("X-QZ-Reason", "enforcement_unavailable_fail_open")
      end
      return
    end

    return kong.response.exit(403, {
      error = "enforcement_unavailable",
      reason = "QuantZen enforcement service unavailable",
      decision = "blocked",
      transaction_id = current_request_id(),
      timestamp = os.date("!%Y-%m-%dT%H:%M:%SZ")
    })
  end

  local decision = enforcement.body and enforcement.body.decision or "block"
  local metadata = enforcement.body and enforcement.body.metadata or {}
  local transaction_id = enforcement.body and enforcement.body.transaction_id or current_request_id()
  local block_error = enforcement.body and enforcement.body.error or "request_blocked"
  local reason = enforcement.body and enforcement.body.reason or "blocked"

  if conf.inject_upstream_headers then
    kong.service.request.set_header("X-QZ-Decision", decision)
    kong.service.request.set_header("X-QZ-Transaction-ID", transaction_id)
    kong.service.request.set_header("X-QZ-Algorithm", metadata.algorithm or "none")
    kong.service.request.set_header("X-QZ-PQC-Verified", tostring(metadata.pqc_verified == true))
  end

  if decision ~= "allow" then
    return kong.response.exit(403, {
      error = block_error,
      reason = reason,
      decision = "blocked",
      transaction_id = transaction_id,
      timestamp = os.date("!%Y-%m-%dT%H:%M:%SZ")
    })
  end
end

return QuantzenEnforcerHandler
