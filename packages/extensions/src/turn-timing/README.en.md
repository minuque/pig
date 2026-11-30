# Turn timing

Records how long each turn takes, from sending to settling, and whether it finished, was stopped or failed.

![Turn timing](./diagram.svg)

- Starts the clock when you send, stops it when the turn settles
- Saves the result in the session file, so reopened sessions keep their timings
- Adds no tools and needs no setup
