---
layout: post
layout_preview: true
permalink: /blog/preview/
title: What makes a book difficult?
description: TinyLibrary asks whether a reading order that makes sense for children also helps a vision-language model learn.
cover: /assets/img/notebook/pixel/tinylibrary.webp
cover_alt: An open picture book with a castle rising from its pages.
paper_url: https://aclanthology.org/2026.babylm-main.27/
code_url: https://github.com/dhevarghese/TinyLibrary
toc: true
related_posts: false
sitemap: false
---

## Two readings of difficulty

A book written for a three-year-old can be surprisingly hard for a language model to predict. TinyLibrary makes it possible to compare those two notions of difficulty across roughly 46,000 illustrated pages of children's books. Each book has an inferred reader age band.

In the figure below, switch between a grade-level readability score and a model's average surprise at the next token. A higher value means more difficult text according to the selected measure.

{% assign bands = '3–5,6–8,9–12,12+' | split: ',' %}
{% assign grades = '3.51,5.34,7.76,10.76' | split: ',' %}
{% assign losses = '2.856,2.542,2.523,2.748' | split: ',' %}
<figure>
  <fieldset class="metric-switch">
    <legend>Difficulty by reader age</legend>
    <label><input type="radio" name="difficulty-metric" value="readability" checked> Readability</label>
    <label><input type="radio" name="difficulty-metric" value="loss"> Model surprise</label>
    {% for measure in (1..2) %}
      {% if measure == 1 %}
        {% assign metric = 'Flesch–Kincaid grade' %}{% assign values = grades %}{% assign maximum = 12.0 %}{% assign table_class = 'readability-metric' %}
      {% else %}
        {% assign metric = 'Mean loss per token' %}{% assign values = losses %}{% assign maximum = 3.0 %}{% assign table_class = 'loss-metric' %}
      {% endif %}
      <table class="{{ table_class }}" aria-label="{{ metric }} by reader age">
        <thead><tr><th scope="col">Age band</th><th scope="col">{{ metric }}</th></tr></thead>
        <tbody>{% for band in bands %}{% assign value = values[forloop.index0] %}
          <tr><th scope="row">{{ band }}</th><td><div class="metric-value"><span class="bar" aria-hidden="true" style="--bar:{{ value | times: 100.0 | divided_by: maximum }}%"></span><span>{{ value }}</span></div></td></tr>
        {% endfor %}</tbody>
      </table>
    {% endfor %}
  </fieldset>
  <figcaption>Readability rises with reader age. The SmolLM2-135M teacher assigns its highest loss to the youngest group. Each measure has its own scale. Values from <a href="https://aclanthology.org/2026.babylm-main.27.pdf#page=4">Table 1 of the TinyLibrary paper</a>.</figcaption>
</figure>

## Does reading order help?

The training runs held the token budget constant and varied the order in which the model encountered the material. At ten epochs, both staged age-based schedules scored below a random ordering on BLiMP, a test of grammatical judgments. The five-epoch runs gave mixed results. Across those budgets, inferred reading age did not give the models a consistent training advantage. [Experiments and results](https://aclanthology.org/2026.babylm-main.27.pdf#page=6)
