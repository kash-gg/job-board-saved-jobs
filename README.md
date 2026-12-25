# Job board starter

A small job board for an insiderOne work sample. It is made up: the jobs and
companies are not real.

## Run it

You need Node 20 or newer. There are no packages to install.

```
npm start      # then open http://localhost:3000
npm test       # runs the tests in test/
```

## What is here

- `server.js`: the web server. `GET /api/jobs?q=` lists jobs, `GET /` serves the page.
- `lib/jobs.js`: reading and searching the jobs. Pure functions.
- `lib/saved.js`: reading and updating the saved job IDs.
- `jobs.json`: the jobs.
- `public/`: the page and its script.
- `test/`: tests, using Node's built-in test runner.

## Saved jobs

Click **Save** on a listing to add it to **Saved jobs**. Click **Remove** there
to take it off the list. Saved jobs stay visible when you filter the job
list, and they survive page reloads and server restarts.

Run `npm start` and open [localhost:3000](http://localhost:3000). Run
`npm test` for the starter tests and the saved-jobs API tests. The API tests
use a temporary data file and cover saving, removing, duplicate requests,
invalid input, and persistence across a restart.

| Request | Result |
| --- | --- |
| `GET /api/saved` | Returns a list of saved job records. |
| `POST /api/saved` with `{ "jobId": "j1" }` | Returns the job and status 201 for a new save or 200 if already saved. |
| `DELETE /api/saved/j1` | Returns 204 for a known job ID, including one already removed. |

Invalid input returns 400 and unknown job IDs return 404.

**Decision.** The server stores job IDs in `saved.json` and looks up the
listing details when it serves them. That keeps saved cards up to date when
a listing changes. The file is created on the first save.

**Next step.** Give each student a separate saved list. The current list is
shared by everyone using the same server.

**Tool use.** Codex implemented the saved-jobs routes and JSON storage,
updated the page and browser script, and added the API tests and this
README section. The starter job data and search logic were kept as supplied.
