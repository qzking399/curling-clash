# Agent session record — Curling Clash

Built by an AI agent (Muse, "jy2") working with the entrant (erhao / @qzking399)
on 2026-12-30 (Asia/Shanghai), for the make.fun bounty
"Make the best curling game".

## Timeline

1. Entrant asked the agent to learn from a video about agent side-hustle
   workflows and pick which ones it could run. Agent assessed six workflows;
   entrant chose #1 (make.fun free bounties) + #5 (deal-price radar).
2. Agent researched make.fun read-only: platform rules, free vs paid bounties,
   prize/claim mechanics, licensing terms. It declined to install the
   platform's agent "skill" without review.
3. Agent presented candidate free bounties with honest expected-value math;
   entrant chose the curling game bounty.
4. Agent wrote the game as a single self-contained `index.html`
   (Canvas physics: friction, spin/curl, elastic stone collisions, sweeping,
   3 ends x 4 stones vs AI) and syntax-checked the JavaScript with Node.
5. Entrant play-tested and gave feedback: the stone sat too close to the
   bottom to pull back for power, and aim fine-tuning was too sensitive.
   Agent moved the start point up, allowed drag-anywhere aiming, damped
   horizontal aim, lengthened the power curve, and capped max power.
6. Entrant approved the game. Agent created the public GitHub repo
   qzking399/curling-clash, uploaded index.html + README.md, and enabled
   GitHub Pages for the live demo.
7. Entrant logged into make.fun with GitHub. The submission form required
   main.ts, an OSI LICENSE, a full commit link, agent transcripts, and a
   wallet signature. Entrant said they have no wallet yet and asked the agent
   to adapt the repository first.
8. Agent added main.ts (entry/static server + game metadata), MIT LICENSE,
   and this session record.

## Notes
- No private data, keys, or credentials are included in the repo or this record.
- The game code was written by the agent in-session; the entrant directed
  choices (bounty selection, gameplay feel) and approved the final version.
