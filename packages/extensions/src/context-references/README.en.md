# Session references

When you quote another session or a reply, it hands the quote to the model and lets the model page through that session when needed.

![Session references](./diagram.svg)

- Quote cards expand into context the model can read
- The model can call `read_session` to page through the quoted session
- Read-only: the quoted session is never changed
