---
title: Meetings and Workshops
no_bioschemas: true
---

{%- assign mw_pages = site.pages | where: "type", "meetings_workshops" -%}
{%- assign mw_upcoming = mw_pages | where: "state", "upcoming" -%}
{%- assign mw_closed = mw_pages | where: "state", "closed" -%}

{%- if mw_pages.size == 0 %}
No meetings or workshops are currently scheduled. You can browse past editions in the [2026 archive]({{ '/meetings_workshops_2026' | relative_url }}) or view the [full events list]({{ '/events' | relative_url }}).
{%- else %}
{% include section-navigation-tiles.html type="meetings_workshops" except="index.md" %}
{%- if mw_upcoming.size > 0 %}

### Upcoming

{% include section-navigation-tiles-upc.html type="meetings_workshops" except="index.md" %}
{%- endif %}
{%- if mw_closed.size > 0 %}

### Completed

{% include section-navigation-tiles-clo.html type="meetings_workshops" except="index.md" %}
{%- endif %}
{%- endif %}
