/* PNG export (SVG -> canvas) and print / PDF export (window.print with @page CSS). */
(function () {
  'use strict';
  var CM = (window.CalendarMaker = window.CalendarMaker || {});

  function blobToDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { reject(r.error); };
      r.readAsDataURL(blob);
    });
  }

  function loadImage(url) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('Could not render the calendar image')); };
      img.src = url;
    });
  }

  /* photos: { slotId: { blob, w, h, zoom, px, py } } -> same shape with href = data URL (self-contained SVG) */
  function withDataUrls(photos) {
    var keys = Object.keys(photos);
    return Promise.all(keys.map(function (k) { return blobToDataUrl(photos[k].blob); })).then(function (urls) {
      var out = {};
      keys.forEach(function (k, i) {
        var p = photos[k];
        out[k] = { href: urls[i], w: p.w, h: p.h, zoom: p.zoom, px: p.px, py: p.py };
      });
      return out;
    });
  }

  /* Returns a Promise<Blob> (image/png) */
  function renderPng(template, state, photos, formatId, showPlaceholders, page) {
    var fmt = CM.formats[formatId];
    return withDataUrls(photos).then(function (dataPhotos) {
      var svg = CM.render.buildSvg(template, state, {
        format: formatId, idPrefix: 'ex-', embedFonts: true, photos: dataPhotos,
        showPlaceholders: showPlaceholders, pixelW: fmt.png.w, pixelH: fmt.png.h, page: page || 0
      });
      var url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }));
      return loadImage(url).then(function (img) {
        var canvas = document.createElement('canvas');
        canvas.width = fmt.png.w; canvas.height = fmt.png.h;
        var c = canvas.getContext('2d');
        function paint() {
          c.fillStyle = '#ffffff';
          c.fillRect(0, 0, canvas.width, canvas.height);
          c.drawImage(img, 0, 0, canvas.width, canvas.height);
        }
        /* first draw warms up data-URI fonts and filters inside the SVG image, second draw is the real one */
        paint();
        return new Promise(function (r) { setTimeout(r, 60); }).then(function () {
          paint();
          return new Promise(function (resolve, reject) {
            canvas.toBlob(function (b) {
              URL.revokeObjectURL(url);
              if (b) resolve(b); else reject(new Error('PNG export failed (image too large for this browser?)'));
            }, 'image/png');
          });
        });
      });
    });
  }

  /* Minimal ZIP writer (stored, no compression) so several PNGs download as one file. files: [{ name, blob }] */
  var crcTable = null;
  function crc32(u8) {
    if (!crcTable) {
      crcTable = new Uint32Array(256);
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
        crcTable[n] = c >>> 0;
      }
    }
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < u8.length; i++) crc = crcTable[(crc ^ u8[i]) & 0xFF] ^ (crc >>> 8);
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(files) {
    var now = new Date();
    var dt = ((now.getFullYear() - 1980) << 9 | (now.getMonth() + 1) << 5 | now.getDate()) & 0xFFFF;
    var tm = (now.getHours() << 11 | now.getMinutes() << 5 | (now.getSeconds() >> 1)) & 0xFFFF;
    var enc = new TextEncoder();
    return Promise.all(files.map(function (f) { return f.blob.arrayBuffer(); })).then(function (bufs) {
      var parts = [], central = [], offset = 0;
      files.forEach(function (f, i) {
        var data = new Uint8Array(bufs[i]), name = enc.encode(f.name), crc = crc32(data);
        var lh = new DataView(new ArrayBuffer(30));
        lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, 0, true);
        lh.setUint16(10, tm, true); lh.setUint16(12, dt, true); lh.setUint32(14, crc, true);
        lh.setUint32(18, data.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
        parts.push(lh.buffer, name, data);
        var ch = new DataView(new ArrayBuffer(46));
        ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true);
        ch.setUint16(12, tm, true); ch.setUint16(14, dt, true); ch.setUint32(16, crc, true);
        ch.setUint32(20, data.length, true); ch.setUint32(24, data.length, true); ch.setUint16(28, name.length, true);
        ch.setUint32(42, offset, true);
        central.push(ch.buffer, name);
        offset += 30 + name.length + data.length;
      });
      var csize = 0;
      central.forEach(function (c) { csize += c.byteLength; });
      var end = new DataView(new ArrayBuffer(22));
      end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
      end.setUint32(12, csize, true); end.setUint32(16, offset, true);
      return new Blob(parts.concat(central, [end.buffer]), { type: 'application/zip' });
    });
  }

  function download(blob, filename) {
    var a = document.createElement('a');
    var url = URL.createObjectURL(blob);
    a.href = url; a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 2000);
  }

  /* Print / PDF: puts one full-page SVG per page into #print-root and sets @page to the chosen paper.
     pages: list of page numbers to print (default [0]); every page is its own sheet. */
  var printStyle = null;
  function preparePrint(template, state, photos, formatId, paper, showPlaceholders, pages) {
    var fmt = CM.formats[formatId];
    var pw = fmt.page.w, ph = fmt.page.h;
    if (formatId === 'print' && paper === 'A4') { pw = 210; ph = 297; }
    pages = pages && pages.length ? pages : [0];
    var html = pages.map(function (pg, i) {
      var svg = CM.render.buildSvg(template, state, {
        format: formatId, idPrefix: 'pr' + i + '-', embedFonts: false, photos: photos, showPlaceholders: showPlaceholders,
        pixelW: '100%', pixelH: '100%', page: pg
      });
      return '<div class="pr-page" style="width:' + pw + 'mm;height:' + ph + 'mm">' + svg + '</div>';
    }).join('');
    var root = document.getElementById('print-root');
    root.innerHTML = html;
    root.style.width = pw + 'mm';
    root.style.height = (ph * pages.length) + 'mm';
    if (!printStyle) {
      printStyle = document.createElement('style');
      printStyle.id = 'print-page-style';
      document.head.appendChild(printStyle);
    }
    printStyle.textContent = '@page{size:' + pw + 'mm ' + ph + 'mm;margin:0}';
    document.documentElement.classList.add('is-printing');
    return { w: pw, h: ph, pages: pages.length };
  }
  function cleanupPrint() {
    var root = document.getElementById('print-root');
    if (root) root.innerHTML = '';
    document.documentElement.classList.remove('is-printing');
  }
  window.addEventListener('afterprint', cleanupPrint);

  CM.exporter = { renderPng: renderPng, zip: zip, download: download, preparePrint: preparePrint, cleanupPrint: cleanupPrint };
})();
