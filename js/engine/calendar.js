/* Date math for any year. No dependency on the Date object, so it is exact for the whole Gregorian range. */
(function () {
  'use strict';
  var CM = (window.CalendarMaker = window.CalendarMaker || {});

  var MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DAY_LETTERS_SUN = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  var DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function isLeapYear(y) {
    return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  }

  function daysInMonth(y, m) {
    return [31, isLeapYear(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m];
  }

  /* 0 = Sunday ... 6 = Saturday (Sakamoto's method) */
  function weekdayOf(y, m, d) {
    var t = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4];
    var yy = m < 2 ? y - 1 : y;
    return (yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) + t[m] + d) % 7;
  }

  /* weekStart: 0 = Sunday first, 1 = Monday first.
     Returns { rows, cells } where cells has rows * 7 entries (a day number or null). */
  function monthGrid(y, m, weekStart) {
    weekStart = weekStart === 1 ? 1 : 0;
    var lead = (weekdayOf(y, m, 1) - weekStart + 7) % 7;
    var n = daysInMonth(y, m);
    var rows = Math.ceil((lead + n) / 7);
    var cells = [];
    for (var i = 0; i < rows * 7; i++) {
      var d = i - lead + 1;
      cells.push(d >= 1 && d <= n ? d : null);
    }
    return { rows: rows, cells: cells, lead: lead, days: n };
  }

  /* Header letters, e.g. S M T W T F S (Sunday first) or M T W T F S S (Monday first). */
  function weekdayLetters(weekStart) {
    var out = [];
    for (var i = 0; i < 7; i++) out.push(DAY_LETTERS_SUN[(i + (weekStart === 1 ? 1 : 0)) % 7]);
    return out;
  }

  /* The one shared holiday list: every template, the preview and all exports draw these dates in red, the same way as Sundays.
     Fixed-date Indian national holidays only (no movable festivals). Month is 0-based, the name is used for labels. Repeats every year. */
  var HOLIDAYS = [
    { m: 0, d: 26, name: 'Republic Day' },
    { m: 7, d: 15, name: 'Independence Day' },
    { m: 9, d: 2, name: 'Gandhi Jayanti' },
    { m: 11, d: 25, name: 'Christmas' }
  ];
  function holidayName(m, d) {
    for (var i = 0; i < HOLIDAYS.length; i++) if (HOLIDAYS[i].m === m && HOLIDAYS[i].d === d) return HOLIDAYS[i].name;
    return '';
  }
  /* Red days: every Sunday plus the fixed holidays above */
  function isRedDay(y, m, d) { return weekdayOf(y, m, d) === 0 || !!holidayName(m, d); }

  CM.cal = {
    HOLIDAYS: HOLIDAYS,
    holidayName: holidayName,
    isRedDay: isRedDay,
    MONTH_NAMES: MONTH_NAMES,
    MONTH_SHORT: MONTH_SHORT,
    DAY_NAMES: DAY_NAMES,
    MIN_YEAR: 1900,
    MAX_YEAR: 2200,
    isLeapYear: isLeapYear,
    daysInMonth: daysInMonth,
    weekdayOf: weekdayOf,
    monthGrid: monthGrid,
    weekdayLetters: weekdayLetters
  };
})();
