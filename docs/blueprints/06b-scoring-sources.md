# 06b — Scoring sources: the Speaking and Writing rating scales

On 26 Dec 2026 the owner supplied two files, forwarded by an examiner:
- `updated_speaking (1).pdf`: the Speaking scale. It has a text layer, and the text below is extracted from it by machine.
- `Rating scales writing (1).pdf`: the Writing scale. It is image-only, so I typed the text below from it by hand and checked it against an OCR pass.

These are the descriptors the marking screens show beside the work (06 M1, decision T1).
**They are for teacher screens only, never student pages.** The PDFs themselves are not in
the repo. Put them in `reference/`, which is gitignored, if you keep them on disk.

## What they settle

| Question | Answer | Source |
|---|---|---|
| Speaking: what each point means | Matches `docs/marking.md` exactly for all four stages (Q1–3 tops out at Above A2, Q4–6 at Above B1, Q7 at Above B2, Q8 at Above C1, out of 6). | Speaking PDF |
| Speaking: raw mark (out of 21) to the 0–75 score | The table in `docs/marking.md` is unchanged. The owner's picture ("Umumiy ball va foiz") matches it row for row. | `marking.md`, the picture |
| Writing: the maximum per task (part 4, O1) | **Task 1.1 out of 5, Task 1.2 out of 5, Task 2 out of 6, so 16 in all.** | Writing PDF |
| Writing: the level of each point | 1.1: 1 = A1 or lower … 5 = B2 or above. 1.2: 1 = A2 … 5 = C1 or above. 2: 1 = A2 … 6 = Above C1. | Writing PDF |

## What they do not settle (owner)

1. **Writing Task 2: 5 or 6?** The PDF goes up to 6. A message forwarded with it says "5-5-5", which would make 15 in all. Build with 5 / 5 / 6, but keep the maximums in `spec.ts` so one line changes it.
2. **Writing raw → 0–75.** There is still no table. The Speaking table works for marks out of 21 and must not be stretched to 16. Until one is supplied, Writing stays "raw" and the result says so (as today).
3. **The top half of the owner's picture ("Savollar bo'yicha baholash jadvali") disagrees with the PDF.** It puts every point one level higher. For Q1–3, the picture has 3 = Higher A2, while the PDF and `marking.md` have 4 = Higher A2. **Use the PDF.** The picture's percentage half is fine.
4. **The examiner's 20 sample marks don't all follow the table.** In 11 of 20, the percentage shown isn't what the table gives for that total. Here they all are:

   | Candidate | Marks | Total | % given | Table says |
   |---|---|---|---|---|
   | C1 | 4+3+2+2 | 11 (written as 10) | 38 | 43 |
   | C2 | 3+2+1+1 | 7 | 26 | 32 |
   | C3 | 3+2+1+1 | 7 | 29 | 32 |
   | C5 | 5+3+2+1 | 11 | 35 | 43 |
   | C9 | 5+3+3+3 | 14 | 61 | 51 |
   | C11 | 5+3+3+1 | 12 | 43 | 46 |
   | C12 | 4+2+1+1 | 8 | 29 | 35 |
   | C13 | 5+4+3+3 | 15 | 61 | 54 |
   | C15 | 4+2+1+1 | 8 | 32 | 35 |
   | C16 | 5+5+3+2 | 15 | 51 | 54 |
   | C18 | 4+2+2+1 | 9 | 35 | 38 |

   C4, C6, C7, C8, C10, C14, C17, C19 and C20 match. Ask the examiner which is right before using these as test data: either the marks were changed after the percentage was worked out, or a different table was used. **Don't change the table on the strength of this.**
5. **`Speaking.zip`: 20 real candidates' recordings, plus a question sheet each.** They are real people's voices, and the question sheets are most likely official exam material. **Neither goes into the repo, the live site or test fixtures** (CLAUDE.md, the first hard rule). If the owner wants teacher calibration later ("mark these 20, then compare with the examiner"), that is a separate decision, with the files kept off the server.

## How to build with them

- Put the point counts and level labels in `spec.ts` next to `speakingStages` and `writingTasks`. That's the one place exam numbers live.
- The descriptor text goes in a new file, `src/lib/exam/descriptors.ts`, keyed by section, stage or task, and point. Copy it from below word for word. Teacher screens only.
- A unit test checks that every stage and task has a descriptor for every point from 0 to max, and that each level label matches `spec.ts`.

---

## Speaking — Rating scale for Multilevel speaking exams

### Questions 1–3 (stage 1.1)

**5 — Above A2**

- Can communicate clearly and effectively on familiar personal topics, producing connected responses with some development and elaboration.
- Can explain simple opinions, preferences or experiences and provide relevant reasons or details.
- Uses a range of basic and some less familiar grammatical structures with generally good control.
- Vocabulary is sufficiently varied and appropriate for the topics, with occasional attempts at more precise expression.
- Speech is generally fluent, with only occasional hesitation, repetition or reformulation.
- Ideas are linked into a simple, coherent response.
- Pronunciation is clear and generally easy to understand.

**4 — Higher A2**

- Can produce connected sentences to communicate information, describe experiences, and express simple opinions or preferences.
- Can provide brief explanations, reasons or supporting details, although development may be limited.
- Uses a range of basic grammatical structures with generally adequate control, though errors are noticeable.
- Vocabulary is generally sufficient for familiar topics but may be repetitive or limited in precision.
- Some hesitation, repetition and reformulation occur but usually do not prevent communication.
- Ideas can be linked into a simple sequence.
- Pronunciation is generally understandable, although some words or sounds may require listener attention.

**3 — Lower A2**

- Can communicate basic information and express simple opinions about familiar personal topics.
- Can provide brief descriptions or responses beyond isolated words or phrases, but has limited ability to extend or explain ideas.
- Uses mainly basic grammatical structures, with frequent errors that may sometimes affect clarity.
- Vocabulary is limited but generally sufficient for familiar topics.
- Hesitation, repetition and reformulation are noticeable and may interrupt the flow of speech.
- Ideas are usually linked only in a simple way.
- Pronunciation is generally understandable, though the listener may occasionally need to make an effort.

**2 — Higher A1**

- Can communicate simple information about familiar personal topics using familiar words, phrases and basic sentences.
- Can respond to questions and provide limited personal information or simple descriptions, but has difficulty extending responses.
- Uses a limited range of basic grammatical structures with frequent errors.
- Vocabulary is mainly limited to familiar words and expressions.
- Speech is often hesitant, with frequent pauses, repetition or reformulation.
- Ideas are usually expressed as separate simple statements.
- Pronunciation is sometimes difficult to understand.

**1 — Lower A1**

- Can produce isolated words, memorised expressions and very simple sentences related to familiar personal information.
- Can communicate only very basic information and has considerable difficulty responding beyond short, formulaic utterances.
- Uses a very limited range of grammatical structures and vocabulary, with frequent errors.
- Speech is characterised by frequent pauses, repetition and breakdowns.
- Ideas are rarely connected.
- Pronunciation may frequently interfere with understanding.

**0**

- There is no meaningful language or the responses are entirely unrelated to the task (e.g. memorized answers, guessing).

### Questions 4–6 (stage 1.2)

**5 — Above B1**

- Can communicate effectively and relatively fluently when describing, comparing and discussing familiar public, educational or everyday topics.
- Can develop ideas beyond a straightforward sequence, give reasons and explanations, and express and support opinions with relevant detail.
- Uses a range of grammatical structures with generally good control, including some more complex forms.
- Vocabulary is sufficiently broad and flexible to express ideas with some precision, although occasional limitations may occur.
- Speech is generally fluent, with only occasional hesitation or reformulation.
- Ideas are clearly connected and logically organised.
- Pronunciation is clear and generally easy to understand.

**4 — Higher B1**

- Can produce a clear, connected response when describing and comparing the visual information and expressing opinions or preferences.
- Can develop main ideas with reasons, explanations or examples, although development may not always be even.
- Uses a range of familiar grammatical structures with reasonable control and some successful use of more complex forms.
- Vocabulary is adequate and shows some flexibility, although repetition or occasional imprecision may occur.
- Speech is generally sustained, with noticeable but manageable hesitation.
- Ideas are organised into a connected sequence and relationships between ideas are generally clear.
- Pronunciation is generally clear and intelligible.

**3 — Lower B1**

- Can give a straightforward description and comparison and express opinions with simple reasons or explanations.
- Can produce a connected response rather than a series of isolated sentences, but development of ideas is limited.
- Uses mainly familiar grammatical structures with reasonable control, although errors become more frequent when attempting more complex forms.
- Vocabulary is adequate for familiar topics but may be repetitive or lack precision.
- Hesitation, repetition and reformulation are noticeable but generally do not prevent communication.
- Ideas are linked into a simple, linear sequence.
- Pronunciation is generally intelligible.

**2 — Higher A2**

- Can communicate basic information about the visual material and familiar topics using simple sentences and familiar expressions.
- Can make simple comparisons and express basic preferences or opinions, but has difficulty providing sufficient reasons or developing ideas.
- Uses a limited range of basic grammatical structures with frequent errors.
- Vocabulary is sufficient for simple, familiar ideas but often repetitive.
- Speech contains frequent pauses, repetition and reformulation.
- Ideas are mainly presented as separate statements or simple sequences.
- Pronunciation may sometimes require listener effort.

**1 — Lower A2**

- Can communicate very simple information related to the visual material or topic using familiar words, phrases and basic sentences.
- Can identify or describe some simple features but has considerable difficulty comparing, explaining or expressing developed opinions.
- Uses a very limited range of basic grammatical structures and vocabulary, with frequent errors.
- Speech is highly hesitant and may contain frequent repetition and breakdowns.
- Ideas are rarely connected.
- Pronunciation may frequently interfere with understanding.

**0**

- Speech is insufficient to demonstrate the ability to communicate at A2 level, or there is no meaningful language, or the responses are entirely unrelated to the task (e.g. memorized answers, guessing).

### Question 7 (stage 2)

**5 — Above B2**

- Can give a clear, sustained and well-developed response on a fairly abstract topic.
- Can develop and connect ideas effectively, moving from personal experience to broader perspectives and supporting views with relevant reasons, explanations and examples.
- Can express, clarify and qualify opinions with a degree of precision and flexibility.
- Uses a broad range of grammatical structures with generally high control and a broad vocabulary appropriate to the topic.
- Speech is fluent and sustained, with only occasional hesitation or reformulation.
- Ideas are logically organised and connected using a range of appropriate cohesive and discourse devices.
- Pronunciation is clear and easy to understand.

**4 — Higher B2**

- Can give a clear and sustained response on an abstract topic, developing relevant points with explanations, reasons and supporting detail.
- Can express and justify opinions and make connections between personal experience and broader issues, although development may not always be equally strong.
- Uses a fairly broad range of grammatical structures with generally good control, including complex forms.
- Vocabulary is sufficiently broad and flexible to discuss the topic with some precision.
- Speech is generally fluent, with some hesitation when planning or formulating ideas.
- Ideas are systematically organised and connected, with an effective range of cohesive devices.
- Pronunciation is generally clear and intelligible.

**3 — Lower B2**

- Can produce a sustained response on a fairly abstract topic and develop relevant ideas with some explanation, reasons or examples.
- Can express and justify opinions, although ideas may be unevenly developed or insufficiently connected.
- Uses a range of grammatical structures, including some complex forms, with generally adequate control, though errors increase with greater complexity.
- Vocabulary is sufficient to discuss the topic but may be repetitive or occasionally imprecise.
- Hesitation, pausing and reformulation are noticeable but generally allow the candidate to maintain the response.
- Ideas are generally connected, although organisation may be uneven and cohesive devices may be limited.
- Pronunciation is generally intelligible.

**2 — B1**

- Can produce a straightforward, connected response on a familiar or somewhat abstract topic.
- Can express opinions and give simple reasons, explanations or examples, but has difficulty developing ideas in depth or maintaining a clear line of argument.
- Uses mainly familiar grammatical structures with reasonable control, although errors increase when attempting more complex forms.
- Vocabulary is adequate for expressing familiar ideas but may be repetitive or lack precision.
- Hesitation, pausing and reformulation are noticeable but generally do not prevent communication.
- Ideas are linked into a simple sequence, although organisation may be uneven.
- Pronunciation is generally intelligible.

**1 — A2**

- Can communicate simple information and express basic opinions about familiar aspects of the topic using familiar words, phrases and simple sentences.
- Can provide brief descriptions or personal information but has difficulty extending, explaining or connecting ideas.
- Uses a limited range of basic grammatical structures and familiar vocabulary, with frequent errors.
- Pausing, repetition and reformulation are frequent and may interrupt communication.
- Ideas are usually presented as separate points rather than as a connected response.
- Pronunciation may require considerable listener effort.

**0**

- Speech is insufficient to demonstrate the ability to communicate at A2 level, or there is no meaningful language, or the response is entirely unrelated to the task (e.g. memorized answers, guessing).

### Question 8 (stage 3)

**6 — Above C1**

- Can give a clear, fluent, well-structured and persuasive argument on a complex topic.
- Can integrate and develop ideas from different perspectives, evaluate and qualify arguments, and synthesise relevant points into a coherent position.
- Can use a broad and flexible range of grammatical structures and vocabulary with a high degree of control and precision.
- Can express subtle distinctions in meaning and adapt language effectively to the communicative purpose.
- Speech is fluent and sustained, with minimal hesitation or reformulation.
- Discourse is logically and effectively organised, with flexible use of cohesive and discourse devices.
- Pronunciation is clear and natural, with no significant impact on communication.

**5 — C1**

- Can give a clear, well-structured and sustained balanced argument, developing and connecting relevant points from both perspectives.
- Can provide convincing reasons, explanations and supporting detail and can acknowledge, contrast or qualify different views.
- Uses a broad range of grammatical structures with a high degree of control, including complex forms.
- Vocabulary is broad, flexible and sufficiently precise for discussing the topic and expressing relationships between ideas.
- Speech is fluent and sustained; occasional hesitation or reformulation does not disrupt the overall flow.
- Ideas are logically organised and effectively connected through a range of cohesive and discourse devices.
- Pronunciation is clear and easy to understand.

**4 — Higher B2**

- Can give a clear and sustained argument addressing both perspectives and can develop relevant ideas with reasons, explanations or examples.
- Can make comparisons and express a position, although evaluation and qualification of different views may be limited or uneven.
- Uses a broad range of grammatical structures with generally good control, including complex forms, though errors occur.
- Vocabulary is sufficiently broad to discuss the topic and express relationships between ideas, with some imprecision or repetition.
- Speech is generally fluent but may include noticeable hesitation when developing more complex ideas.
- Ideas are logically organised and generally well connected.
- Pronunciation is generally clear and intelligible.

**3 — Lower B2**

- Can produce a sustained response and present relevant points from the two perspectives, although the argument may be only partly developed or balanced.
- Can give reasons, explanations or examples to support a position, but connections between ideas may be straightforward.
- Uses a range of grammatical structures, including some complex forms, with generally adequate control.
- Vocabulary is sufficient for discussing the topic but may be repetitive or occasionally imprecise.
- Hesitation, pausing and reformulation are noticeable but generally allow the candidate to maintain the response.
- Ideas are generally connected, although organisation may be uneven and cohesive devices may be limited.
- Pronunciation is generally intelligible.

**2 — B1**

- Can express a position on the topic and provide some simple reasons or explanations, but has difficulty constructing and sustaining a balanced argument.
- Ideas are generally straightforward and may be presented as a sequence of points rather than developed and connected into a coherent argument.
- Relies to some extent on the input prompts.
- Uses mainly familiar grammatical structures, with errors when attempting more complex forms.
- Vocabulary is adequate for expressing basic ideas but limitations make it difficult to discuss the topic fully.
- Hesitation, repetition and reformulation are noticeable.
- Pronunciation is generally intelligible.

**1 — A2**

- Can communicate simple information or a basic personal opinion related to the topic using familiar words, phrases and simple sentences.
- Can mention some relevant points but cannot develop or justify them adequately.
- Relies heavily on the input and may reproduce isolated points without establishing clear relationships between them.
- Uses a limited range of basic grammatical structures and familiar vocabulary, with frequent errors.
- Pausing, repetition and reformulation frequently interrupt communication.
- Pronunciation may make understanding difficult.

**0**

- Speech is insufficient to demonstrate the ability to communicate at A2 level, or there is no meaningful language, or the response is entirely unrelated to the task (e.g. memorized answers, guessing).

---

## Writing — Rating scales

### Task 1.1 (informal)

**5 — B2 or above**

- The response fulfils the communicative purpose clearly and effectively. It addresses the required content and develops the main ideas with relevant details.
- The informal register is consistently appropriate.
- A range of familiar and some more complex grammatical structures is used with generally good control; errors occur mainly in more ambitious language and do not affect communication.
- Vocabulary is sufficiently varied and precise for the task.
- Ideas are connected into a coherent message using a range of appropriate cohesive devices.
- Spelling and punctuation are consistently accurate apart from occasional minor slips.

**4 — Higher B1**

- The response fulfils the communicative purpose and is generally clear. It addresses most or all of the required content and provides some relevant development.
- The informal register is generally appropriate, although occasional shifts in tone may occur.
- A range of familiar grammatical structures is used with good control; errors occur when attempting less familiar or more complex structures but do not normally affect communication.
- Vocabulary is sufficient for the task, with some ability to express ideas beyond basic statements.
- Ideas are connected into a reasonably coherent message using simple but effective cohesive devices.
- Spelling and punctuation are generally accurate.

**3 — Lower B1**

- The response conveys the main message but fulfils the communicative purpose only partly. It addresses some of the required content, though ideas may be brief, insufficiently developed or occasionally unclear.
- The informal register is generally understandable but may not be maintained consistently.
- Simple grammatical structures are generally controlled, while attempts at more complex structures contain noticeable errors.
- Vocabulary is sufficient for basic communication but may be repetitive or imprecise.
- Ideas are linked mainly through simple cohesive devices and may follow a straightforward sequence.
- Spelling and punctuation are generally understandable despite noticeable errors.

**2 — A2**

- The response communicates some basic information but provides limited evidence of B1-level writing. It addresses at least part of the required content, although important information may be missing or unclear.
- Awareness of the informal register may be limited.
- It uses mainly simple sentence structures, with frequent errors that sometimes affect communication.
- Vocabulary is limited and may be repetitive or inappropriate for parts of the task.
- The response may consist largely of separate sentences with limited connection between ideas.
- Spelling and punctuation errors are noticeable and may occasionally affect readability.

**1 — A1 or lower**

- The response provides very limited evidence of the ability to complete the task. It contains isolated words, phrases or very simple sentences, with little meaningful development of the required content.
- Grammatical and lexical limitations frequently impede communication.
- There is little evidence of coherent organisation or awareness of the intended reader and register.
- The response may contain substantial use of L1, be largely memorised, or be substantially off-topic.

**0**

- No attempt (answer sheet is blank), or no meaningful language produced.

### Task 1.2 (formal)

**5 — C1 or above**

- The response fulfils the communicative purpose fully, clearly and effectively. It addresses and develops all the required content, selecting and organising information appropriately for the intended reader.
- The formal register is consistently appropriate and language is used flexibly to perform the required functions.
- A wide range of grammatical structures is used with a high degree of control; occasional minor errors do not affect communication.
- Vocabulary is varied, precise and appropriate to the task, with effective paraphrasing where needed.
- Ideas are well connected and logically organised, with cohesive devices used flexibly rather than mechanically.
- Spelling, punctuation and paragraphing are consistently accurate and support easy reading, apart from occasional minor slips.

**4 — Higher B2**

- The response fulfils the communicative purpose clearly and effectively. It addresses all or nearly all required content and develops the main points sufficiently.
- The formal register is consistently appropriate, with only occasional minor lapses.
- A range of grammatical structures, including complex structures, is used with generally good control; errors do not normally impede communication.
- Vocabulary is sufficiently broad and precise to discuss the required content, with occasional inappropriate choices that do not affect meaning.
- Ideas are logically organised and connected using a range of appropriate cohesive devices.
- Spelling and punctuation are generally accurate, with minor errors that do not affect readability.

**3 — Lower B2**

- The response generally fulfils the communicative purpose but may lack some clarity, development or consistency. Most required content is addressed, although some points may be insufficiently developed.
- The formal register is generally appropriate but may occasionally become inconsistent or too informal.
- Some complex grammatical structures are used successfully, although errors become more noticeable as complexity increases.
- Vocabulary is sufficient for the task but may show repetition, imprecision or occasional inappropriate choices.
- The response has an overall logical organisation, although connections between some ideas may be simple, mechanical or unclear.
- Spelling and punctuation are generally accurate enough for communication.

**2 — B1**

- The response communicates the main message but provides limited evidence of B2-level performance.
- Some required content is addressed, but important points may be missing or insufficiently developed.
- The formal register may be inconsistent, although the intended purpose is generally understandable.
- The writer can produce connected text using mainly familiar grammatical structures; errors become noticeable when more complex structures are attempted.
- Vocabulary is sufficient for straightforward communication but may be repetitive or imprecise.
- The response uses basic cohesive devices and follows a generally linear sequence of ideas.
- Spelling and punctuation errors may affect readability.
- The response may be substantially underlength (less than 50%).

**1 — A2**

- The response provides limited evidence of the ability to communicate the required message.
- It addresses only a small amount of the required content and relies mainly on simple sentence structures.
- Errors in grammar, vocabulary, spelling and punctuation are frequent and may impede understanding.
- Ideas are weakly connected or presented mainly as separate sentences.
- There is limited awareness of the formal relationship between writer and reader.
- The response may be substantially underlength (less than 25%) or contain substantial irrelevant material.

**0**

- There is no meaningful language (beyond a few words), or there is substantial use of L1, or the response is completely off-topic (e.g. memorized script, guessing), or no attempt (answer sheet is blank).

### Task 2 (forum post / essay)

**6 — Above C1**

- The response fulfils the communicative purpose with a very high degree of precision, flexibility and control. It develops a clear and well-substantiated position, handling complex ideas and alternative perspectives effectively. Arguments are logically developed and relationships between ideas, including subtle contrasts, qualifications and implications, are expressed precisely.
- A wide range of grammatical structures is used with very high control.
- Vocabulary is broad, precise and used flexibly, allowing the writer to express subtle distinctions and shades of meaning.
- The text is highly coherent and cohesive, with discourse organised naturally and effectively.
- The genre and tone are consistently appropriate to the intended publication context.
- Spelling, punctuation and paragraphing are consistently accurate.

**5 — C1**

- The response fulfils the communicative purpose clearly, effectively and in an appropriately developed way. It presents a clear position and develops relevant arguments, examples and/or explanations, including appropriate qualification or consideration of alternative views where relevant to the task. Complex ideas are organised logically, and relationships between ideas are clear rather than dependent on mechanical linking expressions.
- A wide range of grammatical structures is used with generally strong control; occasional minor errors do not impede communication.
- Vocabulary is varied and sufficiently precise to discuss abstract and less familiar topics, although occasional awkward choices may occur.
- The text is well organised into paragraphs and demonstrates flexible use of cohesive devices.
- The genre and tone are appropriate to the task.
- Spelling and punctuation are consistently accurate apart from occasional minor slips.

**4 — Higher B2**

- The response fulfils the communicative purpose clearly and provides a well-organised discussion of the topic. It presents a clear position and develops the main ideas with relevant reasons, examples or explanations. Some complexity of thought is evident, although ideas may not always be fully qualified or explored.
- A range of grammatical structures, including complex forms, is used with generally good control; errors do not normally affect communication.
- Vocabulary is sufficiently broad for the topic, with some ability to discuss abstract ideas, although occasional imprecision or repetition may occur.
- Ideas are logically organised and connected through appropriate cohesive devices, though some transitions may be predictable or mechanical.
- The genre and tone are generally appropriate.
- Spelling and punctuation are generally accurate, with minor errors that do not affect readability.

**3 — Lower B2**

- The response addresses the topic and communicates a generally clear message, but development may be uneven. The writer presents a position, although it may not always be clearly maintained or sufficiently supported. Some relevant reasons or examples are provided, but ideas may be repetitive, insufficiently developed or occasionally off-topic.
- Some complex grammatical structures are used successfully, although errors become more noticeable with greater complexity.
- Vocabulary is sufficient to discuss the topic but may lack precision or variety.
- The text has an overall organisation, but connections between ideas may sometimes be unclear, repetitive or mechanical.
- The response is generally appropriate to the genre, although aspects of tone or style may be inconsistent.

**2 — B1**

- The response communicates a basic position on the topic but provides limited evidence of B2-level writing. Ideas are generally relevant but may be simple, repetitive or insufficiently developed. Reasons and examples are basic, and the writer may have difficulty developing an argument systematically.
- Grammatical control is generally good for simple structures, while errors are more frequent when complex structures are attempted.
- Vocabulary is adequate for familiar topics but may be repetitive or imprecise, sometimes affecting clarity.
- The text uses basic cohesive devices to connect ideas in a mostly linear sequence.
- Organisation and paragraphing may be limited.
- Spelling and punctuation errors may affect readability.
- The response may be substantially underlength. (less than 50%)

**1 — A2**

- The response provides limited evidence of the ability to produce connected writing. It shows limited focus on the topic and contains simple, sometimes unclear or partly irrelevant ideas.
- It relies mainly on simple grammatical structures, with frequent errors that sometimes impede understanding.
- Vocabulary is limited and often insufficient to express the required ideas.
- The text may consist mainly of separate sentences with little organisation or cohesion.
- Spelling and punctuation errors are frequent and may affect readability.
- The response may be substantially underlength. (less than 25%)

**0**

- There is no meaningful language (beyond a few words), or there is substantial use of L1, or the response is completely off-topic (e.g. memorized script, guessing), or no attempt (answer sheet is blank).
