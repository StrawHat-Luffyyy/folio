-- PostHog endpoint `site_views_by_source`, which lib/analytics/stats.ts calls. Freshness: 900 seconds.
SELECT
    toString(properties.site_id) AS site_id,
    coalesce(toString(properties.utm_source), '') AS utm_source,
    coalesce(toString(properties.referrer), '') AS referrer,
    count() AS views
FROM events
WHERE event = 'site_viewed'
    AND timestamp >= now() - toIntervalDay({variables.views_days})
    AND timestamp <= now()
    AND properties.environment = {variables.views_environment}
    AND has(splitByChar(',', {variables.site_ids}), toString(properties.site_id))
GROUP BY site_id, utm_source, referrer
ORDER BY views DESC
LIMIT 10000
