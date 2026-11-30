# Subagents

Hands work to specialised subagents: one at a time, several in parallel, or as a chain.

![Subagents](./diagram.svg)

- Single: `agent` + `task`
- Parallel: up to 8 tasks, 4 running at once
- Chain: each step gets the previous output as `{previous}`
- Agents live in `~/.pi/agent/agents`; project agents in `.pi/agents` need opting in
