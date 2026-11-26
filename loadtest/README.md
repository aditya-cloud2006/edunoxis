# Edunoxis k6 Load & Stress Testing

## Running with local `k6` CLI

```bash
k6 run \
  -e API_URL=http://127.0.0.1:4000 \
  -e SCHOOL_CODE=SVM-01 \
  -e TEACHER_USER=t.mahesh \
  -e TEACHER_PASS="$TEACHER_PASS" \
  loadtest/smoke.js
```

## Running via Docker (`grafana/k6`)

```bash
docker run --rm --add-host=host.docker.internal:host-gateway \
  -e API_URL=http://host.docker.internal:4000 \
  -i grafana/k6 run - < loadtest/smoke.js
```
