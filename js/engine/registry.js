/* Template registry. A template is a design layer on top of the shared engine.
   See README.md ("How to add a template") for the full contract. */
(function () {
  'use strict';
  var CM = (window.CalendarMaker = window.CalendarMaker || {});
  var list = [];

  CM.registerTemplate = function (t) {
    if (!t || !t.id) throw new Error('Template needs an id');
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === t.id) { list[i] = t; return; }
    }
    list.push(t);
  };
  CM.templates = {
    all: function () { return list.slice(); },
    get: function (id) {
      for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
      return null;
    },
    ready: function () { return list.filter(function (t) { return t.status !== 'soon'; }); }
  };

  /* Output formats. Templates lay themselves out for a width x height canvas in "design units". */
  CM.formats = {
    phone: { id: 'phone', label: 'Phone 9:16', W: 1000, H: 1777.78, png: { w: 1080, h: 1920 }, page: { w: 108, h: 192 } },
    print: { id: 'print', label: 'Print A3 / A4', W: 1000, H: 1414.21, png: { w: 2480, h: 3508 }, page: { w: 297, h: 420 } }
  };
})();
