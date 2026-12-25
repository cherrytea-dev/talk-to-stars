#!/bin/zsh

set -u

script_dir=${0:A:h}
project_root=${SOLARATLAS_PROJECT_ROOT:-${script_dir:h}}
node_bin=${SOLARATLAS_NODE_BIN:-${commands[node]:-${HOME}/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node}}
vite_cli=${SOLARATLAS_VITE_CLI:-${project_root}/node_modules/vite/bin/vite.js}
curl_bin=${SOLARATLAS_CURL_BIN:-/usr/bin/curl}
host=${SOLARATLAS_HOST:-127.0.0.1}
readonly port=4173
health_path=${SOLARATLAS_HEALTH_PATH:-/lab/solar}
health_url="http://${host}:${port}${health_path}"
health_timeout=${SOLARATLAS_HEALTH_TIMEOUT:-3}
check_interval=${SOLARATLAS_CHECK_INTERVAL:-5}
failure_threshold=${SOLARATLAS_FAILURE_THRESHOLD:-3}
startup_timeout=${SOLARATLAS_STARTUP_TIMEOUT:-60}
restart_delay=${SOLARATLAS_RESTART_DELAY:-2}
shutdown_timeout=${SOLARATLAS_SHUTDOWN_TIMEOUT:-5}

child_pid=""
stopping=0

log() {
  print -r -- "$(/bin/date '+%Y-%m-%d %H:%M:%S') [dev-supervisor] $*"
}

probe_server() {
  local -a options=(--fail --silent --max-time "$health_timeout" --output /dev/null)
  "$curl_bin" "${options[@]}" "$health_url" || return 1

  # Vite can still serve HTML while optimized imports fail with HTTP 504.
  local module content_type
  for module in react-dom.js react-dom_client.js; do
    [[ -s "$project_root/node_modules/.vite-atlas/deps/$module" ]] || return 1
    # Fetch the small entry through Vite's transform pipeline. The client bundle is large.
    [[ "$module" == react-dom_client.js ]] && options+=(--head)
    content_type=$("$curl_bin" "${options[@]}" --write-out '%{content_type}' \
      "http://${host}:${port}/node_modules/.vite-atlas/deps/${module}") || return 1
    [[ "$content_type" == *javascript* ]] || return 1
  done
}

stop_child() {
  if [[ -z "$child_pid" ]] || ! kill -0 "$child_pid" 2>/dev/null; then
    child_pid=""
    return
  fi

  kill "$child_pid" 2>/dev/null || true
  local waited=0
  while kill -0 "$child_pid" 2>/dev/null && (( waited < shutdown_timeout * 10 )); do
    /bin/sleep 0.1
    (( waited += 1 ))
  done

  if kill -0 "$child_pid" 2>/dev/null; then
    log "Vite did not stop within ${shutdown_timeout}s; sending SIGKILL (pid ${child_pid})"
    kill -KILL "$child_pid" 2>/dev/null || true
  fi

  wait "$child_pid" 2>/dev/null || true
  child_pid=""
}

shutdown() {
  stopping=1
  stop_child
}

trap shutdown EXIT INT TERM

while (( ! stopping )); do
  if [[ ! -x "$node_bin" ]]; then
    log "Node runtime is unavailable at ${node_bin}; retrying"
    /bin/sleep "$restart_delay"
    continue
  fi

  if [[ ! -f "$vite_cli" ]]; then
    log "Vite CLI is unavailable at ${vite_cli}; retrying"
    /bin/sleep "$restart_delay"
    continue
  fi

  log "starting Vite with ${node_bin}"
  "$node_bin" "$vite_cli" --host "$host" --port "$port" --strictPort &
  child_pid=$!

  local_start=$SECONDS
  ready=0
  while kill -0 "$child_pid" 2>/dev/null && (( SECONDS - local_start < startup_timeout )); do
    if probe_server; then
      ready=1
      break
    fi
    /bin/sleep 1
  done

  if ! kill -0 "$child_pid" 2>/dev/null; then
    wait "$child_pid" 2>/dev/null
    exit_code=$?
    child_pid=""
    log "Vite exited during startup with code ${exit_code}; restarting"
  elif (( ! ready )); then
    log "Vite did not become healthy within ${startup_timeout}s; restarting"
    stop_child
  else
    log "Vite is healthy at ${health_url} (pid ${child_pid})"
    failures=0

    while (( ! stopping )) && kill -0 "$child_pid" 2>/dev/null; do
      /bin/sleep "$check_interval"

      if probe_server; then
        failures=0
        continue
      fi

      (( failures += 1 ))
      log "health check failed ${failures}/${failure_threshold} for pid ${child_pid}"
      if (( failures >= failure_threshold )); then
        log "Vite is alive but unhealthy; restarting"
        stop_child
        break
      fi
    done

    if [[ -n "$child_pid" ]]; then
      wait "$child_pid" 2>/dev/null
      exit_code=$?
      child_pid=""
      if (( ! stopping )); then
        log "Vite exited with code ${exit_code}; restarting"
      fi
    fi
  fi

  if (( ! stopping )); then
    /bin/sleep "$restart_delay"
  fi
done
