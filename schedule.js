// The day's focus blocks, read from data/schedule.json on every page load.
"use strict";

var fs = require("fs");
var path = require("path");

var FILE = path.join(__dirname, "data", "schedule.json");

// "09:30" -> 570
function minutes(s) {
  var m = /^([01]?\d|2[0-4]):([0-5]\d)$/.exec(s);
  if (!m) throw new Error("bad time: " + s);
  return Number(m[1]) * 60 + Number(m[2]);
}

function parse(text) {
  return JSON.parse(text)
    .map(function (b) {
      var block = { start: minutes(b.start), end: minutes(b.end), task: String(b.task || "") };
      if (!block.task || block.end <= block.start) throw new Error("bad block: " + JSON.stringify(b));
      return block;
    })
    .sort(function (a, b) {
      return a.start - b.start;
    });
}

// Returns null when the file is missing or wrong, so the rest of the page still shows.
function read() {
  try {
    return parse(fs.readFileSync(FILE, "utf8"));
  } catch (e) {
    console.error(new Date().toISOString() + " " + FILE + ": " + e.message);
    return null;
  }
}

module.exports = { read: read, parse: parse };
