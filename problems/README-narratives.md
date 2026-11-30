# Narrative format

Each problem folder has a `narrative.md` written for a general audience with no math background.
The web app parses it, so the structure below is a contract.

## Structure

- `# <title>` - the problem title.
- `## hook` - the science story in two to four sentences, shown on the gallery card and at the top of the problem page.
- `## beat: <id>` - one section per Explain beat, in playback order.
  The `<id>` must be a beat id that the problem's visual implements.
  The first line of the section is the caption shown under the canvas (one short sentence).
  The remaining lines are the longer text shown in the side panel.
- `## claim` - the plain-words claim, stating the general case ("for every ...").
- `## assumptions` - a list, one assumption per bullet, each matching one hypothesis or modelling choice in the Lean statement.
- `## break-it` - the challenge text for the Break it mode.
- `## honesty` - the line shown after Break it, saying examples are not a proof.
- `## handoff` - the line that introduces the Lean proof.
- `## resources` (optional) - further reading, one bullet per link in the form `- [Title](https://...): one sentence on what it is`.
  Only link pages that have been checked to load; prefer primary sources.

## Writing rules

- One full sentence per line.
- Never use the em dash character.
- Never call an example, a simulation or a picture a proof.
  The words "proof", "prove" and "proved" are reserved for what Lean checks.
- State the general case, never only examples.
- Concrete before abstract: the claim comes after the reader has seen the pattern.
- Every assumption the Lean statement makes appears under `## assumptions` in plain words.
