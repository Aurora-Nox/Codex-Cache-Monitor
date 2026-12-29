"""Desktop reminders use the same local-day totals as the floating monitor."""


def due_alerts(state, data, day, zh):
    if not data or data['errors'] or data['hit'] is None:
        return {}
    lines = {}
    tokens, rate = data['tokens'], data['hit']
    limit, minimum = state['token_limit'], state['hit_limit']
    if state['token_alert'] and state['token_day'] != day and tokens >= limit:
        lines['token_day'] = (f'今日已用 {tokens:,} Token，达到 {limit:,} 的提醒值。' if zh else
                              f'Today: {tokens:,} tokens (limit {limit:,}).')
    if state['hit_alert'] and state['hit_day'] != day and rate < minimum / 100:
        lines['hit_day'] = (f'今日缓存命中率 {rate:.2%}，低于 {minimum}%。' if zh else
                            f'Cache hit rate today: {rate:.2%} (below {minimum}%).')
    return lines
