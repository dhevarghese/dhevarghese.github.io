---
layout: default
permalink: /blog/
title: Blog
description: Dheeraj Varghese’s research notes on multimodal learning and interactive models.
nav: true
nav_order: 2.5
---
<div class="blog-index">
  <header class="blog-masthead">
    <div>
      <h1>Research <em>notebook</em></h1>
      <p>Short posts on multimodal learning, experiments, and the questions that come up between papers.</p>
    </div>
    <img src="{{ '/assets/img/notebook/pixel/room-bookshop.webp' | relative_url }}" width="320" height="320" alt="Pixel-art interior of the canal bookshop.">
  </header>

  {% assign notebook_posts = site.posts | where_exp: 'post', 'post.blog_index != false' | sort: 'date' | reverse %}
  {% if notebook_posts.size > 0 %}
    <ol class="notebook-posts">
      {% for post in notebook_posts %}
        <li>
          <time datetime="{{ post.date | date_to_xmlschema }}">{{ post.date | date: '%d %b %Y' }}</time>
          <div>
            <h2><a href="{{ post.redirect | default: post.url | relative_url }}">{{ post.title | escape }}</a></h2>
            {% if post.description %}<p>{{ post.description | escape }}</p>{% endif %}
          </div>
        </li>
      {% endfor %}
    </ol>
  {% else %}
    <section class="blog-empty" aria-label="Posts">
      <p>No posts yet... pondering</p>
    </section>
  {% endif %}
</div>
