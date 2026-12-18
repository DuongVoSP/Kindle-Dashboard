// Renders the whole dashboard as static HTML for the Kindle browser, whose visible
// area is 758x897. Landscape is the same page drawn sideways with -webkit-transform.
// Only HTML4 tables and CSS2: no scripts, flexbox, web fonts, images or colours.
"use strict";

var DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

var CSS = [
  "body{margin:0;background:#fff;color:#000;font-family:Helvetica,Arial,sans-serif}",
  ".page{padding:24px 36px}",
  "table{width:100%;table-layout:fixed;border-collapse:collapse;border-top:2px solid #000}",
  "table.first{border-top:0}",
  "td{vertical-align:top;padding:16px 8px 17px 18px;border-left:1px solid #888}",
  "td.c1{padding-left:0;border-left:0}",
  ".first td{padding-top:0}",
  ".l{font-size:18px;font-weight:bold;color:#333}",
  ".clock{font-size:104px;line-height:108px;font-weight:bold}",
  ".temp{font-size:72px;line-height:78px;font-weight:bold}",
  ".v{font-size:38px;line-height:44px;font-weight:bold;white-space:nowrap}",
  ".s{font-size:22px;line-height:31px}",
  ".bar{height:14px;margin:6px 10px 6px 0;border:1px solid #000}",
  ".bar div{height:14px;background:#000}",
  ".l span{font-weight:normal}",
  ".focus td{padding-right:0}",
  ".focus .l{margin-bottom:5px}",
  ".focus .s{font-size:24px;line-height:37px;padding:0 14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
  ".focus .d{min-width:150px;font-weight:normal}",
  ".focus .past{color:#777}",
  ".now{padding:12px 14px 14px;margin:4px 0;border:2px solid #000}",
  ".on.now{background:#000;color:#fff}",
  ".when{font-size:22px;line-height:28px}",
  ".left{float:right;font-weight:bold}",
  ".task{font-size:28px;line-height:36px;margin:4px 0 8px;font-weight:bold}",
  ".now .bar{margin:0;border-color:#fff}",
  ".now .bar div{background:#fff}",
  ".d{display:inline-block;min-width:130px;padding-right:8px;font-weight:bold}",
  ".foot td{padding:12px 0 0;border:0;vertical-align:middle;font-size:16px;color:#333}",
  ".foot .r{text-align:right}",
  ".foot a{display:inline-block;padding:9px 22px;border:2px solid #000;font-size:18px;font-weight:bold;color:#000;text-decoration:none}"
].join("\n");

// Page turned clockwise: hold the Kindle with its right edge up. The outer box
// clips, so the browser never sees the unrotated 890px width and scrolls.
var LANDSCAPE_CSS = [
  ".view{position:relative;width:758px;height:890px;overflow:hidden}",
  ".page{position:absolute;left:0;top:0;width:818px;height:710px;-webkit-transform-origin:0 0;transform-origin:0 0;" +
    "-webkit-transform:translate(758px,0) rotate(90deg);transform:translate(758px,0) rotate(90deg)}",
  ".usage .s{font-size:18px;line-height:26px;white-space:nowrap}",
  ".task{font-size:34px;line-height:42px;margin:6px 0 10px}",
  ".focus .s{font-size:26px;line-height:42px}",
  ".events .s{font-size:24px;line-height:37px;white-space:nowrap}",
  ".events .d{min-width:108px}"
].join("\n");

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function two(n) {
  return (n < 10 ? "0" : "") + n;
}

function hhmm(d) {
  return two(d.getHours()) + ":" + two(d.getMinutes());
}

// One row of tiles. `widths` are column percentages.
function row(cells, widths, cls) {
  return (
    "<table" + (cls ? ' class="' + cls + '"' : "") + "><tr>" +
    cells
      .map(function (c, i) {
        return "<td" + (i === 0 ? ' class="c1"' : "") + ' width="' + widths[i] + '%">' + c + "</td>";
      })
      .join("") +
    "</tr></table>\n"
  );
}

function evenWidths(n) {
  var widths = [];
  for (var i = 0; i < n; i++) widths.push(Math.floor(100 / n));
  return widths;
}

function tile(label, value, sub) {
  return (
    '<div class="l">' + esc(label) + "</div>" +
    '<div class="v">' + esc(value) + "</div>" +
    (sub ? '<div class="s">' + esc(sub) + "</div>" : "")
  );
}

// Portrait puts the reset time beside the label, landscape (narrow tiles) below the bar.
function usageTile(label, part, landscape) {
  if (!part) return tile(label, "--");
  var width = Math.max(0, Math.min(100, part.percent));
  var resets = part.resets ? "resets " + esc(part.resets) : "";
  return (
    '<div class="usage"><div class="l">' + esc(label) + (landscape ? "" : " <span>" + resets + "</span>") + "</div>" +
    '<div class="v">' + esc(part.percent) + "%</div>" +
    '<div class="bar"><div style="width:' + width + '%"></div></div>' +
    (landscape ? '<div class="s">' + resets + "</div>" : "") + "</div>"
  );
}

// 570 -> "09:30"
function clockTime(min) {
  return two(Math.floor(min / 60)) + ":" + two(min % 60);
}

// 111 -> "1h 51m"
function duration(min) {
  var h = Math.floor(min / 60);
  var m = min % 60;
  return (h ? h + "h" : "") + (h && m ? " " : "") + (m || !h ? m + "m" : "");
}

function span(block) {
  return clockTime(block.start) + "-" + clockTime(block.end);
}

// The block to focus on: the running one (black), else the next one (outlined).
function focusBox(block, min) {
  var on = block.start <= min;
  var done = Math.round((100 * (min - block.start)) / (block.end - block.start));
  return (
    '<div class="now' + (on ? " on" : "") + '"><div class="when"><span class="left">' +
    (on ? duration(block.end - min) + " left" : "in " + duration(block.start - min)) + "</span>" +
    (on ? "Now " : "Next ") + span(block) + "</div>" +
    '<div class="task">' + esc(block.task) + "</div>" +
    (on ? '<div class="bar"><div style="width:' + done + '%"></div></div>' : "") + "</div>"
  );
}

// The day's list, with the focus block enlarged in place and finished blocks in grey.
function focusRow(blocks, now) {
  var min = now.getHours() * 60 + now.getMinutes();
  var focus = (blocks || []).filter(function (b) {
    return b.end > min;
  })[0];
  var lines = (blocks || []).map(function (b) {
    if (b === focus) return focusBox(b, min);
    return '<div class="s' + (b.end <= min ? " past" : "") + '"><span class="d">' + span(b) + "</span>" + esc(b.task) + "</div>";
  });
  var label = "Focus today" + (lines.length && !focus ? " <span>all done</span>" : "");
  return row(['<div class="l">' + label + "</div>" + (lines.join("") || '<div class="s">--</div>')], [100], "focus");
}

// "2027-02-04","2027-02-10" -> "4-10 Feb"
function dateRange(start, end) {
  var a = start.split("-");
  var b = end.split("-");
  var am = MONTHS[Number(a[1]) - 1];
  var bm = MONTHS[Number(b[1]) - 1];
  if (start === end) return Number(a[2]) + " " + am;
  if (am === bm) return Number(a[2]) + "-" + Number(b[2]) + " " + bm;
  return Number(a[2]) + " " + am + "-" + Number(b[2]) + " " + bm;
}

// Landscape lists three holidays, portrait only has room for the next one, on the label's line.
function eventsTile(holidays, now, landscape) {
  var today = now.getFullYear() + "-" + two(now.getMonth() + 1) + "-" + two(now.getDate());
  var lines = (holidays || [])
    .filter(function (h) {
      return h.end >= today;
    })
    .slice(0, landscape ? 3 : 1)
    .map(function (h) {
      var label = h.start <= today ? "Today" : dateRange(h.start, h.end);
      if (!landscape) return '<div class="s"><span class="l">Next holiday</span> &nbsp;' + esc(label + ", " + h.name) + "</div>";
      return '<div class="s"><span class="d">' + esc(label) + "</span>" + esc(h.name) + "</div>";
    });
  if (!landscape && lines.length) return lines[0];
  return '<div class="l">Upcoming holidays</div>' + (lines.join("") || '<div class="s">--</div>');
}

function clockTile(now) {
  return (
    '<div class="clock">' + hhmm(now) + "</div>" +
    '<div class="s">' + DAYS[now.getDay()] + ", " + now.getDate() + " " + MONTHS[now.getMonth()] + " " + now.getFullYear() + "</div>"
  );
}

function weatherTile(w) {
  return (
    '<div class="l">' + esc(w ? w.place : "Weather") + "</div>" +
    '<div class="temp">' + (w ? w.temp + "&deg;" : "--") + "</div>" +
    '<div class="s">' + esc(w ? w.text : "") + "</div>"
  );
}

function footer(data, updated, landscape) {
  var old = Object.keys(data)
    .filter(function (n) {
      return data[n].old;
    })
    .map(function (n) {
      return n + " " + hhmm(new Date(data[n].at));
    });
  return (
    '<table class="foot"><tr><td width="75%">Updated ' + (updated ? hhmm(updated) : "--") +
    (old.length ? " | Old data: " + esc(old.join(", ")) : "") +
    '</td><td class="r" width="25%"><a href="' + (landscape ? "/" : "/?view=landscape") + '">Rotate</a></td></tr></table>\n'
  );
}

// `updated`: when the server last saved the data (shown in the footer).
function render(data, stocks, now, landscape, updated) {
  var claude = data.Claude.value || {};

  // Reload just after the minute changes, so the clock stays right.
  // Without a URL the browser reloads the current one, keeping the orientation.
  var reload = 61 - now.getSeconds();
  if (reload < 15) reload += 60;

  var clock = clockTile(now);
  var weather = weatherTile(data.Weather.value);
  var events = eventsTile(data.Holidays.value, now, landscape);
  var usage = [
    usageTile("Claude 5 hours", claude.session, landscape),
    usageTile("Claude week", claude.week, landscape)
  ];
  var quotes = stocks.map(function (code) {
    var q = data[code].value;
    return tile(code, q ? q.price : "--", q ? q.change : "");
  });

  return (
    '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><title>Dashboard</title>\n' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">\n' +
    '<meta http-equiv="refresh" content="' + reload + '">\n' +
    "<style>\n" + CSS + (landscape ? "\n" + LANDSCAPE_CSS : "") + "\n</style></head><body>\n" +
    '<div class="view"><div class="page">\n' +
    (landscape
      ? row([clock, weather, '<div class="events">' + events + "</div>"], [36, 22, 42], "first")
      : row([clock, weather], [58, 42], "first")) +
    focusRow(data.Schedule.value, now) +
    (landscape
      ? row(usage.concat(quotes), [25, 25].concat(quotes.map(function () { return Math.floor(50 / quotes.length); })))
      : row(usage, evenWidths(2)) + row(quotes, evenWidths(quotes.length))) +
    (landscape ? "" : row([events], [100])) +
    footer(data, updated, landscape) +
    "</div></div></body></html>\n"
  );
}

module.exports = { render: render };
