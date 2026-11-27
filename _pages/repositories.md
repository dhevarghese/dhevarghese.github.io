---
layout: page
permalink: /repositories/
title: Code
nav: true
nav_order: 4
---

<ul class="code-index">
  {% for repo in site.data.repositories.github_repos %}
    <li>
      <a href="https://github.com/{{ repo }}">
        <div><h2>{{ repo | split: '/' | last }}</h2>
        {% if site.data.repositories.descriptions[repo] %}<p>{{ site.data.repositories.descriptions[repo] }}</p>{% endif %}</div>
        <span aria-hidden="true">↗</span>
      </a>
    </li>
  {% endfor %}
</ul>
{% for user in site.data.repositories.github_users %}
  <a class="text-link" href="https://github.com/{{ user }}">More on GitHub <span aria-hidden="true">↗</span></a>
{% endfor %}
