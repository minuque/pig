# Background tasks

Lets the model run long commands in the background, like dev servers or long test runs, without waiting.

![Background tasks](./diagram.svg)

- `bg_task_start` starts a command, with an optional timeout
- `bg_task_output` reads the latest output
- `bg_task_stop` stops it; tasks end when the session closes
