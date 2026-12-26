# Trusted visit attribution

Public browser events are stored with `company_id = NULL`. A browser-supplied school id is never accepted (`docs/api-contracts.md`, Event admission).
A source application links a visit to a school by sending a trusted event to `POST /internal/v1/events` with the source bearer credential.

## Event the source must send

```json
{
  "events": [{
    "event_id": "<unique id>",
    "schema_version": 1,
    "name": "visit.school_linked",
    "occurred_at": "<ISO time>",
    "effective_at": "<ISO time>",
    "source": "crm",
    "environment": "production",
    "aggregate_type": "visit",
    "aggregate_id": "<anonymous_id or session_id>",
    "aggregate_version": "1",
    "company_id": "<authoritative Company.id of the signed-in school>",
    "properties": { "anonymous_id": "<tracker anonymous id>", "session_id": "<tracker session id>" }
  }]
}
```

- At least one of `properties.anonymous_id` or `properties.session_id` is required.
- `company_id` must come from the source server's authenticated school context, not from the browser.
- The school must already exist in analytics; otherwise the event waits as `PARENT_NOT_READY`.
- The browser can read its ids from the tracker: `tracker.identity()` returns `{anonymousId, sessionId}` after the first tracked event while consent is granted, otherwise `undefined`. The browser sends those ids to its own backend; the backend sends the trusted event.

## Reporting

A public event belongs to a school only when every trusted link matching its `anonymous_id` or `session_id` names the same school. If links disagree, the visit stays unattributed.
School-scoped traffic, referrers, goals, funnels and journeys include attributed visits.
When a school is selected and the period still has unattributed public events, the response includes warning `PUBLIC_TRAFFIC_NOT_ATTRIBUTED_TO_SCHOOL`.
