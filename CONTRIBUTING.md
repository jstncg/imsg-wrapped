# Contributing

Thank you for looking into it. A good report helps as much as a change.

**A report:** [open an issue](https://github.com/jstncg/imsg-wrapped/issues). Everybody can read it, so leave out real names, numbers and texts, also in pictures. A security problem goes [the private way](SECURITY.md).

**Before you send a change:** I write imsg wrapped in a private repository, and each version comes here as one commit. So I take your change over by hand, with your name in the message, and close the pull request without merging it. When you send one, you agree that I may also use it in a version that is not open.

**A change:**

1. For anything bigger than a fix, open an issue first, so that you do not work for nothing.
2. `bash mac/build.sh` makes the app, `bash scripts/check.sh` runs the checks. They use made-up chats and show no window. `npm run format` lays the code out.
3. Use made-up names and texts in tests. Numbers like 212 555 0123 belong to nobody.
4. The app may never get a way to the internet, and it may never write into the database of Messages.
5. A new sentence of the story: run `APPROVE=1 npm run numbers`, and read the change of `e2e/lines.json` as the person whose year it is. Nothing sad gets a joke.
