# File mentions

Write `@path` in a message and the file's content goes to the model with it.

![File mentions](./diagram.svg)

- Paths are relative to the workspace; quote paths with spaces: `@"my file.md"`
- Up to 16 files per message, 512 KB each
- Binary files and files outside the workspace are skipped
