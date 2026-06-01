# Dojo TodoMVC — Source

Original Dojo 1.x TodoMVC implementation, unmodified. This is the input to the round-trip experiment.

Source: [tastejs/todomvc](https://github.com/tastejs/todomvc/tree/master/examples/dojo), MIT licensed.

## Prerequisites

- Node.js 20+
- Git configured to use HTTPS (run once if needed):
```bash
  git config --global url."https://".insteadOf git://
```

## Install

```bash
npm install
```

## Build

```bash
./node_modules/util/buildscripts/build.sh --profile ./profiles/todomvc.profile.js --release
```

If permission denied:
```bash
chmod +x ./node_modules/util/buildscripts/build.sh
```

Build completes in ~10 seconds. Warnings are expected — errors: 0 means success.

## Run

```bash
npx serve .
```

Open [http://localhost:3000](http://localhost:3000).

## Verify

Manually confirm the following before running the experiment pipeline:

- [ ] Add a todo
- [ ] Complete a todo (click the circle)
- [ ] Edit a todo (double-click)
- [ ] Delete a todo (hover → click X)
- [ ] Filter: All / Active / Completed
- [ ] Clear completed
- [ ] Todo counter updates correctly
- [ ] Todos persist on page refresh
