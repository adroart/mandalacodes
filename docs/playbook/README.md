---
title: "The playbook: who uses Mandala Codes and how each person gets there"
kg:
  id: mandala:playbook
  type: document
  status: active
  audience: private
  relations:
    depends_on: ["mandala:card-links", "art:part:work", "art:part:atlas"]
---

# The playbook

`playbook.json` holds what the site is for, the people who use it, each journey
step by step, and the parts of the site with what each one touches. It is public:
no faults, plans, notes or private addresses go in it. Adrian's own side, with
checks and his notes on each step, is kept outside this repository.

Ids never change once used, because notes and checks hang on them. Raise a
step's `v` when the step changes, so an earlier answer to it no longer counts.

## When a feature changes

In the same change:

1. Update its entry in `parts`: what it is for, who uses it, what it touches.
2. Update every journey step that lists it under `parts`, and raise its `v`.
3. Walk the journey again and take the pictures and marks from that walk.
4. If no journey needs the feature, say so in the pull request.

## Walking the journey

    npm run dev
    node scripts/playbook-walk.mjs --art <folder with 48.webp> --feed <saved /api/atlas> --out <folder>

The walk runs on a practice copy, answers every request itself and sends nothing.
It covers the steps on this site. The steps on adrianrasmussen.com are looked at
on that site, stopping before the request is sent.
