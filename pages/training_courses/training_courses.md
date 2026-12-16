---
title: Training Courses
no_bioschemas: true
---

{%- assign tc_pages = site.pages | where: "type", "training_courses" -%}
{%- assign tc_upcoming = tc_pages | where: "state", "upcoming" -%}
{%- assign tc_closed = tc_pages | where: "state", "closed" -%}

{%- if tc_pages.size == 0 %}
No training courses are currently scheduled. You can browse past editions in the [2026 archive]({{ '/training_courses_2026' | relative_url }}) or view the [full events list]({{ '/events' | relative_url }}).
{%- else %}
{% include section-navigation-tiles.html type="training_courses" except="index.md" %}
{%- if tc_upcoming.size > 0 %}

### Upcoming

{% include section-navigation-tiles-upc.html type="training_courses" except="index.md" %}
{%- endif %}
{%- if tc_closed.size > 0 %}

### Completed

{% include section-navigation-tiles-clo.html type="training_courses" except="index.md" %}
{%- endif %}
{%- endif %}
