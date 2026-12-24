# Student UI, for the designer

Everything the candidate sees today, as it is on 12 December 2026.

```
components/
  PaperRunner.tsx      Listening and Reading. Two panes, part tabs, one clock.
  WritingRunner.tsx    Writing. Task tabs, live word count.
  SpeakingRunner.tsx   Speaking. One take per part, no going back.
  SiteHeader.tsx       the public header on every non-exam page
  RandomTestButton.tsx "pick one for me" on a section's paper list
  exam/shell.tsx       the chrome all three runners share: cover sheet,
                       header, clock, part tabs, button styles
  exam/AudioPart.tsx   the Listening player, with its play count
  exam/SpeakerTest.tsx the "can you hear this" check before Speaking
app/
  root-layout.tsx      the <html> wrapper: fonts, and nothing else
  globals.css          every token and class the student side uses
  sit-a-paper-page.tsx the route that picks which runner to render
lib/exam/
  types.ts   what a paper, part, question and answer are
  spec.ts    every shape and duration. No screen may hardcode these.
  words.ts   the word count the browser and server must agree on
  paths.ts   url helpers
screenshots/           every student screen at 1366 wide
```

## Two things to know before redesigning

**Nothing is published.** The database has 14 draft papers and 0 published,
so a real candidate currently sees "No Multilevel Reading papers published
yet" on every section. The screenshots of the runners are taken through the
admin's preview route, which is why some of them are nearly empty: the
papers they render have a title and almost no content.

**`spec.ts` is the authority.** Part counts, question counts, durations,
how many times audio plays, and what a task asks for all come from there.
A screen must never state one itself.
