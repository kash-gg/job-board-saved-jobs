const list = document.getElementById("jobs");
const search = document.getElementById("search");
const jobsStatus = document.getElementById("jobs-status");
const savedList = document.getElementById("saved");
const savedEmpty = document.getElementById("saved-empty");
const savedHeading = document.getElementById("saved-heading");
const saveStatus = document.getElementById("save-status");

let jobs = [];
let savedJobs = null;
let searchRequest = 0;
const pending = new Set();

function jobItem(job, inSavedList) {
  const item = document.createElement("li");
  const description = document.createElement("div");
  description.textContent = `${job.title} at ${job.company}, ${job.location}. Rs ${job.stipend.toLocaleString("en-IN")} a month.`;

  const isSaved = savedJobs?.some((saved) => saved.id === job.id);
  const label = inSavedList ? "Remove" : isSaved ? "Saved" : "Save";
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.jobId = job.id;
  button.textContent = label;
  button.setAttribute("aria-label", `${label} ${job.title}`);
  button.disabled = savedJobs === null;
  button.setAttribute("aria-disabled", String(pending.has(job.id) || (!inSavedList && isSaved === true)));
  button.addEventListener("click", () => {
    if (button.getAttribute("aria-disabled") !== "true") changeSaved(job, inSavedList, button);
  });
  item.append(description, button);
  return item;
}

function renderJobs() {
  list.replaceChildren(...jobs.map((job) => jobItem(job, false)));
}

function renderSaved() {
  savedList.replaceChildren(...savedJobs.map((job) => jobItem(job, true)));
  savedEmpty.textContent = savedJobs.length ? "" : "No saved jobs yet.";
  savedEmpty.hidden = savedJobs.length > 0;
}

async function showJobs() {
  const request = ++searchRequest;
  try {
    const response = await fetch(`/api/jobs?q=${encodeURIComponent(search.value)}`);
    if (!response.ok) throw new Error("Job search failed");
    const matches = await response.json();
    if (request !== searchRequest) return;
    jobs = matches;
    jobsStatus.textContent = jobs.length ? "" : "No jobs match your search.";
    renderJobs();
  } catch {
    if (request !== searchRequest) return;
    jobs = [];
    jobsStatus.textContent = "Could not load jobs. Try searching again.";
    renderJobs();
  }
}

async function showSaved() {
  try {
    const response = await fetch("/api/saved");
    if (!response.ok) throw new Error("Saved jobs could not be loaded");
    savedJobs = await response.json();
    renderSaved();
    renderJobs();
  } catch {
    savedEmpty.textContent = "Could not load saved jobs. Reload the page to try again.";
  }
}

async function changeSaved(job, remove, button) {
  pending.add(job.id);
  button.setAttribute("aria-disabled", "true");
  try {
    const response = remove
      ? await fetch(`/api/saved/${encodeURIComponent(job.id)}`, { method: "DELETE" })
      : await fetch("/api/saved", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jobId: job.id }),
      });
    if (!response.ok) throw new Error("Saved jobs could not be updated");

    if (remove) {
      savedJobs = savedJobs.filter((saved) => saved.id !== job.id);
    } else {
      const savedJob = await response.json();
      if (!savedJobs.some((saved) => saved.id === job.id)) savedJobs.push(savedJob);
    }
    saveStatus.textContent = remove ? `Removed ${job.title}.` : `Saved ${job.title}.`;
  } catch {
    saveStatus.textContent = `Could not ${remove ? "remove" : "save"} ${job.title}. Try again.`;
  } finally {
    pending.delete(job.id);
    const restoreFocus = document.activeElement === button;
    renderJobs();
    renderSaved();
    if (restoreFocus) {
      const sectionList = remove ? savedList : list;
      const replacement = [...sectionList.querySelectorAll("button")]
        .find((candidate) => candidate.dataset.jobId === job.id);
      (replacement ?? savedHeading).focus();
    }
  }
}

search.addEventListener("input", showJobs);
showJobs();
showSaved();
