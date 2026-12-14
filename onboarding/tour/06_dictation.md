# 6 · Dictation

![You speak a comment; the agent knows which words were spoken](img/p6-dictation.svg "You speak a comment and press ✨ Fix; the agent knows which words were spoken and suggests a correction for the misheard ones")

- Speak a comment instead of typing it.
- The agent is told which words you spoke and which you typed.
- So it reads a misheard word as misheard, and never "fixes" what you typed.

> ![mic] **Say it, don't type it.**\
> *Here:* this is the page that makes all the others faster: three to five times faster than typing, once it is a habit.

## Before you start
- Chrome or Edge, a microphone, and the internet: the browser sends the audio to its speech service.
- With edit-md's local Whisper installed, a **Chrome** / **Local** badge beside the language switches to it, and nothing leaves this PC.

> ![ask] **Not sure, or want it different? Just ask.**\
> *Here:* "It keeps writing *market* when I say *mark*" — the agent adds the pair to your glossary, so it is fixed as you speak.\
> *The shift:* don't change how you speak to suit the machine; teach the machine your words.

## Try it
Every step works on [the practice text](#practice-text) at the end of this page.

### Speak a comment
- ![select] The first sentence of [the practice text](#practice-text).
- ![click] **🎤**, along the popup's bottom left, or **Ctrl+D**.
- ![speak] A remark about it.
- ![click] **CZ** / **EN** beside the microphone picks the language.
- ![key] Ctrl+D again stops.

### Only where you are
- ![click] **🎤** in an open comment, and ![speak] start a remark.
- ![click] Your Claude Code chat, and keep talking.
- ![see] With the page still in view beside it, 🎤 has a dashed red border while you are away: the page listens only in the window you are in.
- ![click] Into this page again, and go on speaking: it carries on in the same box, and nothing you said in the chat is in it.
- ![see] ⚙ → *Dictation* → *Listen only in the window you are in*; off, it keeps listening while you are elsewhere.

### Spoken and typed
- ![type] Retype one of your spoken words by hand.
- ![click] **Send now**.
- ![agent] Answers, knowing which words were spoken.

### ✨ Fix
- ![select] The second sentence.
- ![speak] *the secret results should stay in the pain*
- ![click] **✨ Fix**, beside the microphone, before sending.
- ![agent] Reads your spoken words against this page, and suggests a correction under the box.
- ![click] **Use**, under the suggestion, takes it; without it, your text stays as it is.

> ![ask] **Not sure, or want it different? Just ask.**\
> *Here:* "Start dictating whenever a comment opens" — that is a setting, and the agent turns it on.\
> *The shift:* speaking is a first-class way to review, not a fallback for typing.

### A glossary that learns
- ![type] Type over a misheard word yourself.
- ![see] A row under the text box offers to remember the pair, so it is corrected as you speak next time.
- ![click] Keep it only if you want it: for you, it goes into your own glossary.

## Practice text
[↑ Back to the steps](#try-it)

### Seek results

Seek results stay in the left pane until you dismiss them.
Each result marks a span in the text and carries the agent's note.

[select]: img/select.svg "Select: drag across the text"
[click]: img/click.svg "Click: a button, a chip, or a block with Alt held"
[key]: img/key.svg "Press keys"
[type]: img/type.svg "Type"
[speak]: img/speak.svg "Speak"
[chat]: img/chat.svg "Say it in your Claude Code chat"
[agent]: img/agent.svg "The agent does this"
[see]: img/see.svg "What you should see"
[ask]: img/ask.svg "Ask your agent, in the chat or in a comment: it explains how things work here, says whether what you want exists, and adjusts the system to you"
[mic]: img/mic.svg "Use the mic: Ctrl+D in any comment or reply box, and say it; speaking is three to five times faster than typing"
