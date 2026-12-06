// Seed content for the Skill Development Journey ("AI Literacy & Digital Skills" track).
// AI-generated course content, stored in the database at seed time (see server/seed.ts).
import type { QuizQuestion } from "@shared/schema";

export const COURSES_SEED_VERSION = "1";

export interface SeedLesson {
  title: string;
  content: string; // markdown
  quiz: QuizQuestion[];
}

export interface SeedCourse {
  slug: string;
  title: string;
  description: string;
  level: "beginner" | "intermediate" | "advanced";
  orderIndex: number;
  estimatedMinutes: number;
  lessons: SeedLesson[];
}

export const SEED_COURSES: SeedCourse[] = [
  {
    slug: "ai-basics",
    title: "AI Basics: What It Is and Isn't",
    description:
      "Start from zero. Understand what artificial intelligence really is, where you already use it every day, and how to think clearly about what it can and can't do.",
    level: "beginner",
    orderIndex: 1,
    estimatedMinutes: 40,
    lessons: [
      {
        title: "What is Artificial Intelligence?",
        content: `## AI in plain language

Artificial intelligence (AI) is software that performs tasks that normally require human judgment — recognizing speech, understanding text, spotting patterns, or making predictions.

Unlike a calculator that follows fixed rules, modern AI **learns from examples**. Show a system millions of photos labeled "cat" or "dog," and it learns to tell them apart on its own. This is called **machine learning**, and it powers almost everything people call "AI" today.

## You already use AI every day

- **Your phone keyboard** predicting your next word
- **Email** filtering spam out of your inbox
- **Maps** estimating traffic and travel time
- **Streaming apps** recommending shows
- **Banks** flagging unusual charges on your card

None of this is science fiction — it's pattern recognition applied to everyday problems.

## What made AI suddenly so visible?

Around 2022, a new kind of AI called a **large language model (LLM)** — the technology behind tools like ChatGPT — became available to everyone. LLMs are trained on enormous amounts of text, which lets them answer questions, write drafts, summarize documents, and explain ideas in ordinary conversation.

## Key takeaway

AI is not magic and not a mind. It is a powerful pattern-matching tool. People who understand what it does well — and where it fails — get the most value from it.`,
        quiz: [
          {
            question: "What is the main way modern AI systems 'learn'?",
            options: [
              "Programmers write a rule for every situation",
              "They learn patterns from large amounts of example data",
              "They copy answers from a built-in encyclopedia",
              "They ask humans for permission before each answer",
            ],
            correctIndex: 1,
            explanation:
              "Modern AI is built with machine learning: instead of hand-written rules, systems find patterns in large sets of examples.",
          },
          {
            question: "Which of these is an everyday example of AI you may already use?",
            options: [
              "A wall calendar",
              "Spam filtering in your email",
              "A printed phone book",
              "A hand-held calculator",
            ],
            correctIndex: 1,
            explanation:
              "Spam filters learn from examples of junk mail to predict which new messages are spam — a classic everyday AI.",
          },
          {
            question: "What is a large language model (LLM)?",
            options: [
              "A robot with arms and cameras",
              "A database of every fact in the world",
              "An AI trained on huge amounts of text that can understand and generate language",
              "A new kind of computer chip",
            ],
            correctIndex: 2,
            explanation:
              "LLMs like the one behind ChatGPT are trained on massive text collections, letting them read, write, and explain in natural language.",
          },
        ],
      },
      {
        title: "What AI Can and Can't Do",
        content: `## Strengths: where AI shines

- **Drafting and rewriting text** — letters, emails, resumes, summaries
- **Explaining ideas** at whatever level you ask for ("explain like I'm 12")
- **Finding patterns** in large amounts of information
- **Translating** between languages
- **Brainstorming** options when you're stuck

## Weaknesses: where AI fails

1. **It can be confidently wrong.** AI generates likely-sounding text; it does not "know" facts. Wrong answers delivered with confidence are called **hallucinations**.
2. **It doesn't truly understand.** It has no lived experience, goals, or common sense — it predicts words.
3. **It reflects its training data.** If the data contains bias or gaps, the output can too.
4. **It may be out of date.** Unless connected to live sources, an AI's knowledge stops at its training cutoff.

## The golden rule: verify what matters

Use AI freely for drafts, ideas, and explanations. But when the answer affects your money, health, legal rights, or reputation — **verify it with a trusted source** before acting. Treat AI like a bright, fast intern: helpful, tireless, and in need of supervision.

## A simple mental model

> AI is best at tasks where **you can judge the output yourself**.

If you can read a draft and tell whether it's good, AI saves you time. If you can't tell whether the answer is right, be careful relying on it.`,
        quiz: [
          {
            question: "What is an AI 'hallucination'?",
            options: [
              "When the AI refuses to answer",
              "When the AI produces a confident but false or made-up answer",
              "When the AI takes too long to respond",
              "When the AI repeats your question back to you",
            ],
            correctIndex: 1,
            explanation:
              "Hallucinations are plausible-sounding but incorrect outputs — the single most important AI limitation to remember.",
          },
          {
            question: "Which task is AI generally BEST suited for?",
            options: [
              "Making final legal decisions on its own",
              "Drafting a letter that you will review and edit",
              "Diagnosing your medical condition without a doctor",
              "Deciding how to invest your savings unsupervised",
            ],
            correctIndex: 1,
            explanation:
              "AI excels at producing drafts you can judge and refine. High-stakes decisions still need qualified humans and trusted sources.",
          },
          {
            question: "When should you double-check an AI answer with a trusted source?",
            options: [
              "Never — modern AI is always accurate",
              "Only when the answer is long",
              "Whenever the answer affects your money, health, legal rights, or reputation",
              "Only when the AI says it is unsure",
            ],
            correctIndex: 2,
            explanation:
              "The golden rule: verify anything high-stakes. AI can be confidently wrong, and it won't always warn you.",
          },
        ],
      },
      {
        title: "Staying Safe: Privacy, Scams, and Misinformation",
        content: `## Protect your personal information

Anything you type into an AI tool may be stored by the company that runs it. Follow these habits:

- **Don't share** Social Security numbers, full account numbers, passwords, or medical record details.
- **Generalize instead.** Rather than "My SSN is…", ask "What documents do I need to replace a Social Security card?"
- **Check settings.** Many tools let you turn off chat history or opt out of training.

## AI-powered scams are rising

Scammers now use AI to make old tricks more convincing:

- **Voice cloning** — a call that sounds exactly like a family member asking for emergency money
- **Deepfake photos and videos** — fabricated images of real people
- **Polished phishing emails** — no more obvious typos to tip you off

**Defenses that work:**
1. Agree on a **family code word** for real emergencies.
2. **Hang up and call back** on a number you already know.
3. Be suspicious of **urgency + secrecy + payment** — the scam trifecta.
4. Never send gift cards, wire transfers, or crypto to callers.

## Spotting AI-generated misinformation

Fake images and stories spread fast. Before sharing:

- Check whether **reputable news outlets** report the same thing.
- Look closely at images — AI often garbles **hands, text on signs, and backgrounds**.
- Ask: who benefits if I believe this?

## Key takeaway

The same skepticism that protected you from old scams protects you now — the fakes are just prettier. Verify identity through a second channel, and verify claims through trusted sources.`,
        quiz: [
          {
            question: "Which of these should you avoid typing into a public AI chatbot?",
            options: [
              "A question about local library hours",
              "Your Social Security number",
              "A request to explain a word",
              "A draft of a thank-you note",
            ],
            correctIndex: 1,
            explanation:
              "Never share SSNs, account numbers, or passwords with AI tools — your input may be stored by the provider.",
          },
          {
            question: "You get an urgent call that sounds like your grandchild asking for wire-transfer money. What's the safest response?",
            options: [
              "Send the money immediately — it's an emergency",
              "Ask the caller to prove it by repeating your address",
              "Hang up and call your grandchild back on the number you already have",
              "Give a smaller amount just in case",
            ],
            correctIndex: 2,
            explanation:
              "Voice cloning makes callers sound real. Verifying through a channel you control — calling back a known number — defeats it.",
          },
          {
            question: "Which combination is the classic warning sign of a scam?",
            options: [
              "Politeness, patience, and paperwork",
              "Urgency, secrecy, and a demand for payment",
              "A local phone number and a weekday call",
              "An email with an unsubscribe link",
            ],
            correctIndex: 1,
            explanation:
              "Pressure to act now, keep it secret, and pay in hard-to-trace ways is the scam trifecta — AI just makes the delivery more convincing.",
          },
        ],
      },
      {
        title: "Your First Conversation with an AI Assistant",
        content: `## Getting started

Free AI assistants (like ChatGPT, Gemini, or Copilot) work like a text conversation: you type a request — called a **prompt** — and the AI responds. There are no commands to memorize. Plain English works.

## Five great first prompts

1. *"Explain how Medicare Part B works in simple terms."*
2. *"Help me write a polite email asking my landlord to fix a leaking faucet."*
3. *"Give me a week of simple dinner ideas using chicken, rice, and vegetables."*
4. *"I'm applying for a receptionist job. What questions should I expect in the interview?"*
5. *"Summarize this paragraph in two sentences: [paste text]"*

## The conversation is the feature

Don't settle for the first answer. You can reply:

- "Make it shorter."
- "Use a friendlier tone."
- "Give me three more options."
- "Explain that last part more simply."

Each follow-up refines the result — like working with a helpful assistant, not searching the web.

## Good habits from day one

- **Be specific.** "Write a 3-sentence thank-you note to my son's teacher" beats "write a note."
- **Give context.** Who is it for? What's the goal? What tone?
- **Stay in charge.** Read everything before you send or act on it. You are the editor; the AI is the drafter.

## Try it now

After this lesson, open any AI assistant and try prompt #2 with your own real situation. Notice how one follow-up ("make it friendlier") changes the result. That loop — ask, review, refine — is the core skill of the whole journey.`,
        quiz: [
          {
            question: "What is a 'prompt'?",
            options: [
              "A monthly fee for using AI",
              "The request or instruction you type to an AI assistant",
              "An error message from the AI",
              "A special programming language",
            ],
            correctIndex: 1,
            explanation:
              "A prompt is simply what you type to the AI — a question, request, or instruction in plain language.",
          },
          {
            question: "The AI's first draft of your email isn't quite right. What's the best next step?",
            options: [
              "Give up — AI can't do this task",
              "Start a brand-new conversation and hope for better luck",
              "Reply with a follow-up like 'make it shorter and friendlier'",
              "Send it anyway without reading it",
            ],
            correctIndex: 2,
            explanation:
              "Refining through follow-ups is the core skill. Conversations improve results; you rarely need to start over.",
          },
          {
            question: "Which prompt is likely to get the MOST useful result?",
            options: [
              "\"Write something\"",
              "\"Email\"",
              "\"Write a 3-sentence thank-you note to my neighbor for watering my plants, in a warm tone\"",
              "\"Do my work for me\"",
            ],
            correctIndex: 2,
            explanation:
              "Specific requests with context (who, what, length, tone) consistently produce better results than vague ones.",
          },
        ],
      },
    ],
  },
  {
    slug: "practical-prompting",
    title: "Practical Prompting: Getting Great Results from AI",
    description:
      "Level up from casual questions to reliable results. Learn the anatomy of a strong prompt, proven patterns for common tasks, and how to iterate like a pro.",
    level: "intermediate",
    orderIndex: 2,
    estimatedMinutes: 45,
    lessons: [
      {
        title: "Anatomy of a Great Prompt",
        content: `## The four building blocks

Strong prompts usually contain four parts. You won't always need all four, but knowing them lets you diagnose weak results.

1. **Role** — who the AI should act as.
   *"You are an experienced career counselor."*
2. **Task** — exactly what you want.
   *"Review my resume summary and suggest improvements."*
3. **Context** — the background the AI can't guess.
   *"I'm applying for warehouse supervisor roles; I have 8 years of experience but no college degree."*
4. **Format** — how the answer should look.
   *"Give me a bulleted list of 5 specific changes, most important first."*

## Before and after

**Weak:** "Help with my resume."

**Strong:** "You are an experienced career counselor. Review the resume summary below and suggest improvements. I'm applying for warehouse supervisor roles with 8 years of experience and no degree. Give me 5 specific changes as a bulleted list, most important first. [paste summary]"

Same request — dramatically different results.

## Why this works

The AI has no idea who you are or what you need unless you say so. Every piece of context you give **narrows the space of possible answers** toward the one you actually want. Vague in, generic out. Specific in, tailored out.

## Quick reference

| Block | Question it answers |
|-------|--------------------|
| Role | Who is answering? |
| Task | What exactly do I want? |
| Context | What background matters? |
| Format | How should it look? |`,
        quiz: [
          {
            question: "Which four elements make up the anatomy of a strong prompt?",
            options: [
              "Speed, length, grammar, spelling",
              "Role, task, context, format",
              "Question, answer, rating, reply",
              "Topic, opinion, source, date",
            ],
            correctIndex: 1,
            explanation:
              "Role (who the AI acts as), task (what you want), context (background), and format (how the answer should look).",
          },
          {
            question: "Why does adding context improve AI answers?",
            options: [
              "It makes the AI work faster",
              "It narrows the possible answers toward what you actually need",
              "It unlocks hidden premium features",
              "Longer prompts are always better regardless of content",
            ],
            correctIndex: 1,
            explanation:
              "The AI can't guess your situation. Context rules out generic answers and steers toward tailored ones — it's about relevance, not length.",
          },
          {
            question: "\"Give me the answer as a table with three columns\" is an example of which prompt element?",
            options: ["Role", "Task", "Context", "Format"],
            correctIndex: 3,
            explanation:
              "Specifying how the output should be structured — list, table, word count, tone — is the format block.",
          },
        ],
      },
      {
        title: "Prompt Patterns for Everyday Tasks",
        content: `## Reusable patterns

Once you know a pattern, you can reuse it forever by swapping in your details.

### 1. The Rewriter
> "Rewrite the following to be [clearer / friendlier / more professional / shorter]. Keep the meaning the same. [paste text]"

Perfect for emails, complaints, applications, and awkward messages.

### 2. The Explainer
> "Explain [topic] as if I'm [a beginner / 12 years old / new to this field]. Use an everyday analogy, then give one concrete example."

### 3. The Options Generator
> "Give me 5 different options for [task], ranging from safe to creative. For each, one sentence on the trade-off."

Great for names, plans, gift ideas, meal plans, and approaches to a hard conversation.

### 4. The Checklist Builder
> "I need to [goal, e.g., prepare for a rental inspection]. Build me a step-by-step checklist, ordered by priority, with time estimates."

### 5. The Devil's Advocate
> "Here's my plan: [plan]. Argue against it. What am I missing? What's most likely to go wrong?"

The most underused pattern — AI is excellent at stress-testing your thinking.

### 6. The Summarizer
> "Summarize this in [3 bullets / 100 words] for [audience]. Highlight anything that requires action or a deadline. [paste text]"

## Combining patterns

Patterns chain naturally: generate options → pick one → stress-test it → build the checklist. A 10-minute AI session can replace an afternoon of staring at a blank page.`,
        quiz: [
          {
            question: "Which pattern is best when you feel stuck between approaches to a problem?",
            options: [
              "The Rewriter",
              "The Options Generator",
              "The Summarizer",
              "The Explainer",
            ],
            correctIndex: 1,
            explanation:
              "The Options Generator produces a range of choices with trade-offs — ideal for breaking decision paralysis.",
          },
          {
            question: "What does the 'Devil's Advocate' pattern ask the AI to do?",
            options: [
              "Write a persuasive ad for your idea",
              "Argue against your plan and find weaknesses you missed",
              "Translate your plan into another language",
              "Score your plan from 1 to 10",
            ],
            correctIndex: 1,
            explanation:
              "Asking AI to attack your plan surfaces blind spots — one of the most valuable and underused prompting techniques.",
          },
          {
            question: "You have a long benefits letter and only care about deadlines and required actions. Which pattern fits best?",
            options: [
              "The Summarizer with 'highlight anything that requires action or a deadline'",
              "The Options Generator",
              "The Rewriter with 'make it friendlier'",
              "The Devil's Advocate",
            ],
            correctIndex: 0,
            explanation:
              "The Summarizer pattern with an explicit instruction to surface actions and deadlines extracts exactly what you need.",
          },
        ],
      },
      {
        title: "Iterating: From First Draft to Final Result",
        content: `## The refine loop

Professionals rarely accept the first AI answer. They loop:

**Ask → Review → Refine → Repeat**

Each cycle takes seconds and compounds quality. Three useful refinement moves:

### 1. Adjust one dial at a time
- "Shorter."
- "More formal."
- "Add a specific example in paragraph two."

Changing one thing per message keeps control and shows you what each change does.

### 2. Ask the AI to critique itself
> "Review your answer above. What's weak or missing? Then produce an improved version."

This 'self-critique' move often lifts quality more than any other single technique.

### 3. Show, don't just tell
If you have an example of the style you want, paste it:
> "Match the tone and structure of this example: [paste]"

AI imitates examples far better than it follows abstract descriptions.

## When to restart instead of refine

Refining works when the draft is *directionally right*. If the AI misunderstood the assignment entirely, don't patch it — restart with a better prompt that includes what you learned:

> "Let's start over. To be clear: I need X, not Y. Here's the context you were missing: …"

## Saving what works

When a prompt produces a great result, **save it** — in a notes app, a document, wherever you'll find it. A personal library of proven prompts is the cheapest productivity tool you'll ever build.`,
        quiz: [
          {
            question: "What is the recommended refinement loop?",
            options: [
              "Ask → Accept → Send",
              "Ask → Review → Refine → Repeat",
              "Copy → Paste → Post",
              "Ask → Delete → Ask again identically",
            ],
            correctIndex: 1,
            explanation:
              "Review each draft, request one targeted change, and repeat. Quality compounds with each quick cycle.",
          },
          {
            question: "What is the 'self-critique' technique?",
            options: [
              "Criticizing yourself for using AI",
              "Asking the AI to find weaknesses in its own answer and then improve it",
              "Rating the AI one star in the app store",
              "Asking a friend to review your prompt",
            ],
            correctIndex: 1,
            explanation:
              "Asking the AI to review and improve its own output is one of the highest-leverage single techniques in prompting.",
          },
          {
            question: "The AI completely misunderstood what you wanted. What's the best move?",
            options: [
              "Keep sending small tweaks and hope it drifts back on course",
              "Restart with a clearer prompt that includes the missing context",
              "Accept the answer anyway",
              "Type the same prompt again in all capital letters",
            ],
            correctIndex: 1,
            explanation:
              "Refine when the draft is directionally right; restart with better context when the AI missed the assignment entirely.",
          },
        ],
      },
      {
        title: "AI for Documents, Forms, and Real-Life Paperwork",
        content: `## Paperwork is where AI pays off fastest

Government forms, insurance letters, leases, job applications — dense documents written for lawyers, not people. AI is exceptionally good at translating them.

### Decode a confusing document
> "I received this letter. Explain in plain language: (1) what it says, (2) what it means for me, (3) what I must do and by when. [paste letter]"

### Prepare before you call an office
> "I need to call the county about [issue]. List the questions I should ask and the documents I should have ready."

Walking in prepared changes outcomes.

### Draft a formal response
> "Help me write a formal appeal letter for [situation]. Facts: [list]. Tone: firm but respectful. Keep it under one page."

### Fill out applications
Don't hand the whole form to AI. Instead, work section by section:
> "This question asks: '[question]'. My situation is: [facts]. Draft a clear answer in 2-3 sentences."

## Critical safety rules for paperwork

1. **Redact before you paste.** Remove SSNs, account numbers, and case numbers — they're rarely needed for the AI to help.
2. **AI explains; officials decide.** An AI's reading of a benefits rule is a starting point, not a ruling. Confirm with the agency.
3. **Deadlines are sacred.** Have AI extract every date, then verify each one yourself against the original document.
4. **Keep the original.** Work from a copy; never let a paraphrase replace the source document in anything official.

## The payoff

People report that decoding one scary letter — a tax notice, an insurance denial, a court form — is the moment AI becomes real for them. That's the skill you now have.`,
        quiz: [
          {
            question: "Before pasting a benefits letter into an AI tool, you should:",
            options: [
              "Add your SSN so the AI has full context",
              "Remove personal identifiers like SSNs and account numbers",
              "Retype it in all capital letters",
              "Translate it to formal legal language first",
            ],
            correctIndex: 1,
            explanation:
              "Redact identifiers first — the AI can explain the letter perfectly well without them, and your data stays safer.",
          },
          {
            question: "An AI explains that you qualify for a property tax exemption. What should you do next?",
            options: [
              "Consider it settled — AI read the rules",
              "Confirm with the county office before relying on it",
              "Stop paying property taxes immediately",
              "Forward the AI chat to the tax office as your application",
            ],
            correctIndex: 1,
            explanation:
              "AI explains; officials decide. Its reading is a helpful starting point that must be confirmed with the agency.",
          },
          {
            question: "What's the recommended way to use AI on a long application form?",
            options: [
              "Paste the entire form and ask the AI to complete it",
              "Work section by section, giving your facts for each question",
              "Let the AI invent plausible answers to save time",
              "Skip questions the AI finds difficult",
            ],
            correctIndex: 1,
            explanation:
              "Section-by-section keeps you in control, keeps answers truthful, and produces clearer responses than dumping the whole form.",
          },
        ],
      },
    ],
  },
  {
    slug: "ai-at-work",
    title: "AI at Work: Career Skills for the AI Era",
    description:
      "Put AI to work in your job and job search. Automate routine writing, learn new skills faster, use AI ethically, and stand out in a changing labor market.",
    level: "advanced",
    orderIndex: 3,
    estimatedMinutes: 50,
    lessons: [
      {
        title: "AI in Your Job Search",
        content: `## The modern job search is an AI-assisted job search

Employers already use AI to screen resumes. Using AI on your side levels the field — as long as everything stays truthful.

### Tailor your resume to each posting
> "Here is my resume: [paste]. Here is the job posting: [paste]. List the top 8 keywords and skills from the posting, then suggest which of MY real experiences best match each. Don't invent anything."

That last sentence matters: AI will happily fabricate experience if you let it. **Never submit claims you can't back up in an interview.**

### Write cover letters that don't sound robotic
> "Draft a cover letter connecting my experience [2-3 real highlights] to this posting [paste]. One page, confident but not boastful. Then I'll tell you what to change."

Always personalize the draft — hiring managers can smell an unedited AI letter.

### Prepare for interviews
- "What are the 10 most likely interview questions for a [role] position?"
- "Ask me those questions one at a time and give feedback on my answers."
- "What smart questions should I ask the interviewer?"

### Research the employer
> "What should a candidate know about [company/industry] before an interview? What challenges is this industry facing right now?"

## Applicant tracking systems (ATS)

Many employers use software to filter resumes before a human sees them. AI can help you pass:
> "Does my resume use the same terms as this posting? List mismatches — where the posting says X and my resume says Y for the same skill."

## Key takeaway

AI shortens every step — but authenticity wins. Use AI to present your real experience in its best light, never to manufacture a fake one.`,
        quiz: [
          {
            question: "What's the most important rule when using AI on your resume?",
            options: [
              "Let AI add impressive experiences you don't have",
              "Everything must stay truthful — never submit claims you can't back up",
              "Use as many buzzwords as possible regardless of fit",
              "Make the resume as long as possible",
            ],
            correctIndex: 1,
            explanation:
              "AI will invent experience if you let it. Fabricated claims collapse in interviews and can cost you the job afterward.",
          },
          {
            question: "What is an applicant tracking system (ATS)?",
            options: [
              "A government job board",
              "Software employers use to filter resumes before humans read them",
              "An AI that conducts final interviews",
              "A tool that writes job postings",
            ],
            correctIndex: 1,
            explanation:
              "ATS software screens resumes for relevant terms — matching the posting's language for your real skills helps you pass.",
          },
          {
            question: "Which is an effective way to use AI for interview prep?",
            options: [
              "Have AI attend the interview for you",
              "Memorize AI-written answers word for word",
              "Ask the AI to play interviewer, question you one at a time, and critique your answers",
              "Skip preparation since AI got you the interview",
            ],
            correctIndex: 2,
            explanation:
              "Mock interviews with feedback build real fluency — far more effective than memorizing scripted answers.",
          },
        ],
      },
      {
        title: "Working Smarter: AI for Everyday Productivity",
        content: `## Find your repetitive writing

Almost every job includes recurring text: status updates, customer replies, meeting notes, schedules, incident reports. That's your AI opportunity. Rule of thumb:

> If you write roughly the same thing more than twice a month, build a prompt for it.

### Turn messy notes into clean output
> "Turn these rough notes into a professional status update for my manager. Keep it under 150 words: [paste notes]"

### Handle difficult messages
> "Draft a reply to this frustrated customer. Acknowledge the problem, explain the fix, stay calm and professional: [paste message]"

AI is excellent at keeping a level tone when you're annoyed — sometimes the draft's biggest value is emotional distance.

### Summarize meetings
> "From this transcript/notes, extract: decisions made, action items with owners, and open questions: [paste]"

### Plan your week
> "Here's everything on my plate: [list]. Help me sequence it: what's urgent vs. important, what can batch together, what can wait."

## Build your personal prompt library

Keep a document with your proven prompts. After a month most people have 5-10 that cover the bulk of their routine writing. That library is portable — it goes with you to every future job.

## Respect workplace rules

- **Check your employer's AI policy** before pasting work content into public tools. Customer data, internal documents, and trade secrets may be prohibited.
- **You own the output.** Review everything before it goes out under your name — errors in an AI draft become *your* errors the moment you hit send.`,
        quiz: [
          {
            question: "What's the rule of thumb for spotting AI automation opportunities at work?",
            options: [
              "Automate anything you enjoy doing",
              "If you write roughly the same thing more than twice a month, build a prompt for it",
              "Only automate tasks that take over a day",
              "Wait for your employer to require it",
            ],
            correctIndex: 1,
            explanation:
              "Recurring writing — updates, replies, reports — is the highest-value, lowest-risk place to apply AI at work.",
          },
          {
            question: "Before pasting work documents into a public AI tool, you should:",
            options: [
              "Check your employer's AI policy",
              "Remove your name so no one knows",
              "Only do it after business hours",
              "Nothing — work content is always fine to share",
            ],
            correctIndex: 0,
            explanation:
              "Many employers restrict what can enter public AI tools. Customer data and internal documents are often prohibited.",
          },
          {
            question: "An AI-drafted email you sent contained a factual error. Who is responsible?",
            options: [
              "The AI company",
              "You — output sent under your name is yours",
              "No one; errors are expected with AI",
              "Your internet provider",
            ],
            correctIndex: 1,
            explanation:
              "You own what you send. Reviewing AI drafts before they go out is a non-negotiable professional habit.",
          },
        ],
      },
      {
        title: "Learning New Skills with AI as Your Tutor",
        content: `## The always-available tutor

AI's most underrated use: a patient tutor for anything, available at midnight, that never judges a "dumb question." Research consistently shows the fastest learning comes from **active practice with feedback** — exactly what AI provides.

### Build a learning plan
> "I want to learn [skill] for [goal]. I can spend [time] per week. Build a 4-week plan with specific practice tasks — not just reading."

### Learn by explaining (the Feynman technique)
> "I'll explain [concept] in my own words. Tell me what I got wrong or missed: [your explanation]"

Explaining exposes the gaps that reading hides.

### Generate endless practice
- "Give me 5 practice problems on [topic], easiest to hardest. I'll answer one at a time."
- "Quiz me with scenario questions a [role] would face on the job."

### Get unstuck instantly
> "I'm trying to [task] and stuck at [exact point]. Here's what I tried: [attempts]. Guide me with a hint first — don't just give the answer."

Asking for hints instead of answers keeps the learning in your head, not the AI's.

## What still requires humans

- **Credentials** — certificates and licenses come from institutions
- **Hands-on practice** — you can't learn to weld from a chatbot
- **Mentors and networks** — people open doors; AI doesn't know anyone
- **Accountability** — a class schedule or study partner beats willpower

The winning combination: AI for daily explanation and practice, humans and institutions for credentials, hands-on time, and connections.`,
        quiz: [
          {
            question: "According to learning research, what makes AI tutoring effective?",
            options: [
              "It replaces the need to practice",
              "Active practice with immediate feedback",
              "Watching the AI solve everything for you",
              "Reading longer explanations than books provide",
            ],
            correctIndex: 1,
            explanation:
              "Learning sticks through active practice with feedback — AI provides unlimited practice problems and instant correction.",
          },
          {
            question: "What is the Feynman technique as applied with AI?",
            options: [
              "Asking the AI increasingly hard trivia",
              "Explaining a concept in your own words and having the AI find your gaps",
              "Copying the AI's explanations into a notebook",
              "Speed-reading AI summaries of textbooks",
            ],
            correctIndex: 1,
            explanation:
              "Explaining reveals what you don't actually understand. The AI acts as the checker who catches your gaps.",
          },
          {
            question: "When stuck on a practice problem, why ask the AI for a hint instead of the answer?",
            options: [
              "Hints use less electricity",
              "Working through it yourself is what builds the skill",
              "AI is not allowed to give full answers",
              "Hints are more accurate than answers",
            ],
            correctIndex: 1,
            explanation:
              "If the AI hands you the answer, the AI learned — not you. Hints keep the productive struggle where it belongs.",
          },
        ],
      },
      {
        title: "AI Ethics, Your Rights, and What Comes Next",
        content: `## Using AI ethically

A simple test for any AI use: **would you be comfortable if everyone knew?**

- **Disclose when it matters.** School assignments, published writing, and legal filings often have AI-use rules — know them.
- **Don't present AI work as expertise you lack.** Using AI to write a report you understand is a tool; submitting analysis you can't explain is a risk.
- **Respect other people's data.** Don't feed someone else's private information into AI tools without their consent.

## Your rights when AI judges you

AI now influences hiring, lending, insurance, and housing decisions. Know your protections:

- **Adverse action notices:** if credit is denied, you're entitled to know why — even when an algorithm decided.
- **Human review:** many processes allow appeal to a human. Ask: *"Was this decision automated, and can a person review it?"*
- **Anti-discrimination law still applies.** An algorithm that produces discriminatory outcomes is still illegal discrimination.

## How work is changing

The most consistent research finding: AI rarely eliminates whole jobs — it eliminates *tasks* within jobs. Routine writing, scheduling, and lookup shrink; judgment, relationships, and hands-on work grow in value.

**The durable strategy:**
1. Be the person in your workplace who uses AI *well* — it's a visible, learnable edge.
2. Invest in what AI can't do: trust, physical skill, local knowledge, accountability.
3. Keep learning in public — the habit matters more than any single tool.

## Your journey continues

You've built a complete foundation: what AI is, how to prompt it, how to stay safe, and how to apply it to work and learning. The field will keep moving — but you now have the mental models to evaluate every new tool that arrives. Certificate earned; curiosity required. Keep going.`,
        quiz: [
          {
            question: "What's a good everyday test for whether an AI use is ethical?",
            options: [
              "Whether the AI agrees to do it",
              "Whether you'd be comfortable if everyone knew you used AI this way",
              "Whether it saves more than an hour",
              "Whether anyone is likely to find out",
            ],
            correctIndex: 1,
            explanation:
              "The transparency test catches most problems: hidden AI use in graded, published, or expert work is usually where trouble lies.",
          },
          {
            question: "An algorithm denies your credit application. What are you entitled to?",
            options: [
              "Nothing — algorithmic decisions are final",
              "An explanation of why, and often the ability to request human review",
              "Automatic approval on your next application",
              "The company's source code",
            ],
            correctIndex: 1,
            explanation:
              "Adverse action rules require lenders to tell you why credit was denied, and discrimination law applies to algorithms too.",
          },
          {
            question: "What does research consistently show about AI and jobs?",
            options: [
              "AI eliminates entire professions overnight",
              "AI mostly changes the tasks within jobs — routine tasks shrink while judgment and relationships grow in value",
              "AI has no effect on any job",
              "Only technology jobs are affected",
            ],
            correctIndex: 1,
            explanation:
              "AI reshapes jobs task by task. The durable strategy is using AI well while investing in skills it can't replicate.",
          },
        ],
      },
    ],
  },
];
