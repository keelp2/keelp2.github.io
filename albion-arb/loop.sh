#!/usr/bin/env bash
# Keep the Albion pages fresh from one GitHub Actions job, which scans every
# INTERVAL seconds for 5.5 h, archives history daily, then restarts itself
# (GitHub's cron is too unreliable). All requests share one rate limiter
# (.cache/ratelimit.json: at most 80 a minute and 250 per 5 minutes).
# The braces make bash read the whole file before running it, so the scans'
# git pulls can update this file safely.
# Kept at its old byte length for the copy that is running now. 
set -u
{
cd "$(dirname "$0")"
INTERVAL=${INTERVAL:-1800}
RUN_FOR=${RUN_FOR:-19800}          # 5 h 30 min; GitHub stops a job at 6 h
end=$(( $(date +%s) + RUN_FOR ))

push() {  # push(message, files...)
  local msg=$1; shift
  git add "$@"
  git diff --cached --quiet && return 0
  git commit -q -m "$msg"
  for i in 1 2 3 4; do
    git pull -q --rebase -X theirs && git push -q && return 0
    sleep $((i * 10))
  done
  echo "push failed" >&2
  return 1
}

archive_days() {  # how much history to refresh now, or nothing if not due
  python3 - <<'EOF'
import json, datetime as dt
now = dt.datetime.now(dt.timezone.utc)
try:
    a = json.load(open("archive.json"))
    last = dt.datetime.strptime(a["updated"], "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc)
    full = a.get("full_updated")
    last_full = dt.datetime.strptime(full, "%Y-%m-%dT%H:%M:%SZ").replace(tzinfo=dt.timezone.utc) if full else None
except Exception:
    last, last_full = None, None
if last_full is None or (now.weekday() == 6 and now - last_full > dt.timedelta(days=5)):
    print(185)
elif last is None or now - last > dt.timedelta(hours=20):
    print(21)
EOF
}

while [ "$(date +%s)" -lt "$end" ]; do
  started=$(date +%s)
  if python arb.py --tiers 4-7 --risk safe --no-premium \
       --budget 2000000 --plan-budget 164000 \
       --min-profit 150 --min-roi 0.03 --max-age 4 --depth 80 --top 10 \
       --report index.html; then
    push "Albion trade page: $(date -u +%Y-%m-%dT%H:%MZ)" index.html items.json status.json rankings.json
  else
    echo "scan failed; keeping the last good page" >&2
  fi

  days=$(archive_days)
  if [ -n "$days" ]; then
    mkdir -p data
    gh release view albion-history >/dev/null 2>&1 || gh release create albion-history \
      --title "Albion market history" \
      --notes "Daily history for every item, market and quality, one gzip CSV per month (date,item_id,city,quality,item_count,avg_price)."
    gh release download albion-history -p 'history-*.csv.gz' -D data --clobber || true
    if python archive.py --days "$days"; then
      gh release upload albion-history data/history-*.csv.gz --clobber
      push "Albion history archive: $(date -u +%Y-%m-%d) ($days days)" archive.json active.json
    fi
  fi

  left=$(( started + INTERVAL - $(date +%s) ))
  [ "$left" -lt 0 ] && left=0
  # Stop if the next scan would not finish before the job's time is up.
  [ $(( $(date +%s) + left + 600 )) -ge "$end" ] && break
  sleep "$left"
done
exit
}
