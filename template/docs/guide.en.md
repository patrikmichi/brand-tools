# Guide for a brand manager

[Slovensky](guide.sk.md)

You talk to an assistant (Claude or Codex) in everyday words the whole time. You need no command line. You set up your computer once, and after that you just write what you want.

## 1. What you need first

- An invitation to this brand from the person who looks after it, on GitHub and in views/.
- A [GitHub](https://github.com/signup) account. It is free.
- A subscription to one assistant: Claude (Pro, Max, Team or Enterprise) or ChatGPT with Codex.

## 2. Install the programs

Download only from these pages and keep the suggested choices while installing.

| Program | What for | Mac | Windows |
|---|---|---|---|
| [Claude](https://claude.com/download) **or** [ChatGPT with Codex](https://chatgpt.com/download) | the assistant | the macOS download | the Windows download |
| [Node.js](https://nodejs.org/en/download), LTS version | the tools of the brand | `.pkg` installer | `.msi` installer |
| git | saving and sharing your work | see below | [Git for Windows](https://git-scm.com/install/windows) |
| [Google Chrome](https://www.google.com/chrome/) | making pictures | yes | yes |
| [GitHub Desktop](https://desktop.github.com/download/) | getting the brand onto your computer | yes | yes |

**Mac only:**

- **git** is part of Apple's tools. The first time something needs it, a window offers to install the "command line developer tools". Click **Install** and wait.
- So that your work can be saved to GitHub, also install [Git Credential Manager](https://github.com/git-ecosystem/git-credential-manager/releases/latest): download the `.pkg` file (the `arm64` one for a Mac with an Apple chip) and run it.

On Windows all of this comes with Git for Windows.

Restart the computer after installing.

## 3. Get the brand onto your computer

1. Open GitHub's invitation e-mail and accept the invitation.
2. Start GitHub Desktop and sign in with your GitHub account.
3. Choose **File > Clone repository…** and pick the brand on the **GitHub.com** tab.
4. For **Local path** choose a folder you will find again, such as `Documents`. Click **Clone**.

## 4. Open the brand in the assistant

**Claude:** sign in and switch to **Code** at the top. Under the message box choose the **Local** environment and then the folder of the brand (**Open folder…**).

**Codex:** sign in to the ChatGPT app, choose **Codex** and open the folder of the brand as a project.

When the app asks whether you trust the folder, or whether to allow the tools (MCP servers), say yes. Without that the assistant does not see the tools of the brand. The first start takes longer because they are downloaded.

## 5. Say hello

Write: **Hi, let's start.**

The assistant checks your computer, says what is missing and how to get it, connects views/ (your browser opens and you sign in) and shows what waits. Never type a password or a code into the chat.

## 6. Your first post, from a thought to approval

1. **Note the thought:** "Note this: …" and say it the way it came to you.
2. **Develop it:** "Develop this." The assistant asks for what only you know.
3. **Write the text:** "Write an Instagram post from it." Read it and say what to change.
4. **Pictures:** "Make the graphics for it." Look at every picture.
5. **Send for approval:** "Send it for approval for Tuesday at nine." You get a link.
6. **Approve:** open the link, check text, pictures and time, and press the button to approve. A person always does this, never the assistant.
7. **Save:** "Save this." Only then the others see it.

A change after approval needs a new approval.

## Videos

Footage and project files stay on your own drive; they are not saved with the brand. Tell the assistant where they are, such as "My videos are on the drive Work in the folder footage". It notes that for this computer only. Editing uses DaVinci Resolve (Studio 21.1 or later, connected directly only on a Mac) and animation uses After Effects (Mac). If you make no videos, you need neither.

## When something does not work

1. Write: **Something does not work, check the computer.** Describe what you saw.
2. Quit the assistant completely, open it again, then open the folder of the brand.
3. The assistant says it cannot find `node`, `npx` or `git`: restart the computer. If that does not help, install the program again.
4. On Windows you see "running scripts is disabled": tell the assistant "use npx.cmd".
5. views/ does not connect: try later and tell the person who looks after the brand. Texts and pictures can be prepared without it.
6. Saving fails at signing in to GitHub: on a Mac tell the assistant "run git-credential-manager configure" and try again.
7. Otherwise send that person a screenshot.

## Obsidian (optional)

The notes in `vault` are comfortable to read in [Obsidian](https://obsidian.md): open the folder `vault` in it as a new vault. You do not need it for your work.
