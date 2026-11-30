---
paths:
  - "src/lib/types.ts"
---

# Data model

`RunDocument` and `ScoreDocument` in this file are the shapes of the MongoDB `runs` and `scores` collections, and `SerializedGameState` is what a run stores. If this change adds or alters one of them, or adds a collection, load the `clod-role-domain_modeller` skill first and map the model.
