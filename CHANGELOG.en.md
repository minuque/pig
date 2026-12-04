# Changelog

## 0.1.21

### Added

- Attachments in a sent message now render as chips; sending only images no longer shows the image caption
- When a new message arrives, the whole list glides up instead of jumping to the bottom in one frame

### Improved

- Toasts are centered with the top-bar view switch, and the expand button no longer shifts right after the sidebar collapses; long text stays on one line with an ellipsis
- The Q&A panel floats above the composer, so the transcript no longer moves up when it appears
- The command palette has a fixed 280px height and fills it with a skeleton on first load, so it no longer jumps when results arrive
- Added/removed line counts roll when they change
- Shimmer text truncates to the container width, so no half character is left at the cut
- The read-tool code card gets its surface color
- Elapsed time no longer reserves extra width, leaving no gap between Thinking and the seconds

## 0.1.20

### Added

- Attachments dropped into the composer are inserted as a chip at the caret and can be mixed with text; files show an icon and size by extension, images keep a thumbnail; deleting the chip in the text puts the file back in the attachment bar, and removing the attachment also removes the reference
- Commands and @ file references in a sent message now render as chips instead of plain text
- Tables in the conversation scroll inside a capped height with the header pinned to the top and only the body scrolling sideways; the full-screen preview pins its header too
- Context usage is folded into the "This session total" card and the composer no longer shows a context ring

### Improved

- Opening a session jumps immediately, and history and scroll position are cached per session, so you come back where you left
- A batch of layout shifts is gone: skeletons, onboarding, the disconnect banner, header switching, the task panel, the file panel, the attachment bar, settings forms and the archive table no longer resize once content arrives
- The sidebar got one selection scale: selected is a fixed `#EDEFF9` in light and `#1A2143` in dark, hover takes half of it, and the selected card gains a hairline in light mode; row action buttons are text again and sit on a fade in the card color, so long folder names no longer collide with Settle or leave a color patch
- A list drag needs 6px of movement, so a click with a shaky hand no longer picks the card up
- Rows in the project filter popover are 32px tall, its trailing icon buttons no longer hug the edge, and its hover tooltips that covered project names are gone
- The toast sits centered at the top of the whole window and wraps long messages up to three lines
- Tooltips use the same solid color as the scroll-to-bottom button; the notice about another client running the session joins the top banner row with the disconnect and archive notices
- The accent is `#5E6AD2` again with hover and text colors derived from it; small buttons drop to 24px, and the attachment button and model picker are both 28px
- The transcript minimap only responds along its strip and no longer sits over the text; an aborted turn is marked with a solid square like the stop button
- Streaming tables no longer flicker as rows grow; edit diffs scroll inside the code area and the gutter no longer bleeds into the message
- The startup screen preloads body and code fonts, so first paint no longer switches fonts
- A separate development instance can run alongside the one you normally use

## 0.1.9

### Improved

- The "Updated to" notice now appears after the startup screen ends instead of over it
- The Prompt templates page in Settings is now called Prompts, in both languages

## 0.1.8

### Added

- Ctrl/Cmd+K searches sessions and Ctrl/Cmd+N creates a session from inside the composer too
- Existing sessions with unsent text now show the draft marker in the sidebar; draft session cards have a warning tint, and hovering one offers a one-click discard
- The context usage card shows the session cost, and cumulative usage is grouped under "This session total"
- Single-choice options in the question panel have a radio circle
- The copy, sidebar toggle, and new session buttons animate their icons on hover

### Improved

- Questions are more reliable: a question loaded from history now shows the question panel, the "waiting for you" marker, and the notification; answered historical questions no longer count as pending, scanned pending questions only mark the sidebar without a notification, and a session never loaded that stops on a question is flagged in the sidebar too
- Choice questions in the question panel can be submitted once picked, IME composition no longer triggers them by mistake, and stashed drafts are kept per session
- After a disconnect the client keeps retrying with backoff, retries at once when the network returns or the window regains focus, and re-attaches background sessions after reconnecting
- Installing an update asks first when sessions are running; closing the window while a session runs is confirmed the same way, and only one app instance can run
- The Changes panel compares against the remote default branch, and with no remote it shows only uncommitted changes
- After pressing Up to recall history in the composer the cursor stays at the start, so repeated Up keeps going back; Ctrl/Cmd+B now only bolds and no longer toggles the sidebar as well
- The context usage card shows million-level token counts in M, and category names are left-aligned
- A tool group with a single thinking block drops its outer card, and its title shows the thinking time without repeating the duration
- The Back to bottom button follows content height changes, and expanding content at the bottom keeps the view pinned there
- Tool row targets no longer show a hover tooltip; table previews drop the inner card, and the dialog shrinks to the table width and stays centered; the dashed underline on sidebar folder links appears on hover; session cards that are working are dimmed one step and restore on hover
- Fixed a race where file watching was not ready before the reply was sent, so content appended right after the reply was missed

## 0.1.7

### Improved

- The live turn status no longer sits on its own line under the transcript; it is written into the row that is currently running, beside the elapsed time and output tokens, so it scrolls with the content it describes
- New messages fade in from below and user messages lift slightly, while opening an older session shows no animation; status text slides as a whole when it changes, and tool counts and tokens step one digit at a time
- The Changes section in the summary panel no longer lists every changed file: expanded it shows two lines, one with the branch and how many commits ahead and behind, one with the file count and a bar of added against deleted lines, so the size of the change reads at a glance
- A user message with attachments no longer shows a block of file paths below its text, and the message shown when you send stays put instead of redrawing once the stored copy arrives
- One version no longer produces two Releases on GitHub

## 0.1.6

### Improved

- The desktop app now runs on Electron 45, with a newer Chromium
- File changes in tool calls redraw only the lines that changed while streaming, so long diffs scroll and grow more smoothly
- Markdown in model replies closes several ways around sanitizing, and handles links and HTML more strictly
- A composer line that starts with an abbreviation such as "Ms." or "Dr." is no longer turned into a numbered list
- The networking used to reach model providers and the local gateway is updated to versions with security fixes, making it more robust against malicious or malformed server responses

## 0.1.5

### Added

- New Prompt templates page in Settings: global and project templates are listed separately, with create, edit, preview, delete, and an enable switch inside the page; extra folders or single .md files can be added as scan paths, and typing /name in the composer runs a template
- General settings now cover Pi's global configuration: steering delivery, prompt cache warming, image resizing, context compaction, network and retries, shell environment, thinking budgets, default tools, and Codemode; changes are written straight to Pi's config file
- Appearance adds Hide thinking blocks: with it on, the transcript no longer shows the model's thinking section, and the status bar still reports thinking
- Each model can set its own compaction reserve and how much recent context to keep after compaction; leave them empty to follow the general setting
- The summary panel gains a Changes section: branch, comparison base, commits ahead and behind, plus added and deleted lines per file and untracked files; it refreshes when a turn ends and when the window comes back to the front
- The working folder in the summary panel is a dashed link; click it to open the folder in the file manager

### Improved

- While the sidebar, file tree, or summary panel expands, collapses, or is dragged, the transcript column and the file viewer keep their width and relayout once at the end; collapsing no longer moves the navigation, the content slides over it, and controls on the right no longer slide in from outside the window
- Opening and closing the summary panel no longer makes the transcript drift up and down, and a transcript pinned to the bottom no longer paints an old position for a frame; the animation no longer restyles the whole page every frame, so it runs noticeably smoother
- The file tree is a permanent collapsible panel, so switching files no longer recreates the viewer; the summary panel slides in from the right edge with the same easing as the sidebar
- The summary panel shows only the folder name, with the full path in the hover tip, and the environment section shows the folder name when collapsed
- Settings text fields and selects share one width, long values end in an ellipsis with the full text on hover, and controls spell out their default, such as Default (Inter Variable) or Default (auto)
- Settings search finds Pi options; a hit opens Advanced and scrolls to that option
- Secondary form fields in Settings fold away: the MCP auth provider and exposure, per-model sampling parameters and request headers, and the source of a plugin
- Changing skills, templates, plugins, or Pi settings updates the composer's slash completion right away instead of waiting for a new session
- The image viewer's paging and close buttons are solid with white icons, and a long caption now truncates only the file name

## 0.1.4

### Added

- Images open in a full-window viewer: dark backdrop, images as large as they fit, and arrows, trackpad swipes, and arrow keys to page through all images in the same message, tool output, or composer

### Improved

- The About page keeps release notes and GitHub links in the About card, and release notes open in a dialog; the update-complete notice opens them directly
- Settings: Skills is now called 技能 in Chinese, the Archive item no longer shows a count, and the search box matches the sidebar toolbar
- Dialogs and confirmations have more breathing room, so text previews no longer feel cramped
- The close button on notification cards moved to the top-left corner
- Hover previews of tool screenshots lose their white frame, and the extra-image count sits left of the thumbnails

## 0.1.3

### Improved

- On Windows, Restart to Update now installs silently and reopens the app on its own, with no installer window and a much faster restart
- Later updates download only the parts that changed, so downloads are faster

## 0.1.2

### Added

- New Workspaces page in Settings: add, pin, and remove project folders, open them in the file manager, and set project icons and colors; click Delete to remove only the folder, hold it to delete its sessions too
- New Shortcuts page in Settings: every shortcut in one searchable list, also reachable from settings search
- New Plugins page in Settings: see the readme, tools, commands, and source of built-in, local, and project pi extensions; turn local and project extensions on as needed, and turn built-in plugins off

### Improved

- Much smaller installer and UI assets, and a faster first screen at startup
- Project letter icons are the same size in the sidebar, search, fork cards, and Settings

### Fixed

- Animations work again in the installed app: sidebar collapse and expand, the right rail sliding in and out, and sending a message

## 0.1.1

### Other

- No feature changes; verifies in-app updates from 0.1.0

## 0.1.0

### Added

- First-run setup: name and avatar, appearance, favorite models, and your first project
- New About page in Settings: version, update check, auto-update switch, and release notes
- In-app updates on Windows; restart to install once downloaded
