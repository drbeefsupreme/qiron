"use strict";
(() => {
  const width = 128, height = 96;
  const films = {
    intro: "/telethon.gif", crow: "/dr-crow.gif", beef: "/dr-beef.gif",
    peter: "/peter-thiel.gif", santa: "/santa.gif", snake: "/solid-snake.gif",
    daniel: "/daniel.gif", buffett: "/warren-buffett.gif",
  };
  const cache = new Map();
  const lineIds = ["line1", "line2", "line3", "line4", "line5", "lineF"];
  const legacy = {gif: ["sd", ...lineIds], blood: ["chart", "price", "interest"]};
  const colors = ["#fff", "#fff70e", "#c02336", "#0000ff", "#f00", "#fff"];
  const speeds = [10, 20, 40, 80, 120, 40];
  const mod = (n, m) => ((n % m) + m) % m;

  function surface(w, h) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    return canvas;
  }

  function unpackLzw(data, size, length) {
    const clear = 1 << size;
    const prefixes = new Uint16Array(4096), suffixes = new Uint8Array(4096);
    const stack = new Uint8Array(4097), result = new Uint8Array(length);
    let next = clear + 2, bits = size + 1, previous = -1, first = 0, bit = 0, written = 0;
    while (bit < data.length * 8 && written < length) {
      const at = bit >> 3;
      const word = data[at] | data[at + 1] << 8 | data[at + 2] << 16;
      const code = (word >>> (bit % 8)) & ((1 << bits) - 1);
      bit += bits;
      if (code === clear) {
        next = clear + 2;
        bits = size + 1;
        previous = -1;
        continue;
      }
      if (code === clear + 1) break;
      if (code > next || (code === next && previous < 0)) throw Error("Invalid GIF code");
      let cursor = code, count = 0;
      if (code === next) {
        stack[count++] = first;
        cursor = previous;
      }
      while (cursor >= clear) {
        stack[count++] = suffixes[cursor];
        cursor = prefixes[cursor];
      }
      first = cursor;
      result[written++] = first;
      while (count) result[written++] = stack[--count];
      if (previous >= 0 && next < 4096) {
        prefixes[next] = previous;
        suffixes[next++] = first;
        if (next === 1 << bits && bits < 12) bits++;
      }
      previous = code;
    }
    if (written !== length) throw Error("Incomplete GIF frame");
    return result;
  }

  async function loadFilm(path) {
    const response = await fetch(path);
    if (!response.ok) throw Error("Unable to load " + path);
    const data = new Uint8Array(await response.arrayBuffer());
    const word = p => data[p] | data[p + 1] << 8;
    let p = 13;
    function palette(flags) {
      if (!(flags & 128)) return null;
      const start = p;
      p += 3 * (2 << (flags & 7));
      return data.subarray(start, p);
    }
    function blocks() {
      const start = p;
      while (p < data.length && data[p]) p += data[p] + 1;
      if (p >= data.length) throw Error("Incomplete GIF blocks");
      const bytes = new Uint8Array(p - start);
      let pos = 0;
      for (let i = start; i < p; i += data[i] + 1) {
        bytes.set(data.subarray(i + 1, i + 1 + data[i]), pos);
        pos += data[i];
      }
      p++;
      return bytes.subarray(0, pos);
    }
    const w = word(6), h = word(8), global = palette(data[10]);
    if (!w || !h || w > width || h > height) throw Error("Invalid film size");
    const frames = [];
    let duration = 0, delay = 100, transparent = -1, disposal = 0;
    while (p < data.length) {
      const tag = data[p++];
      if (tag === 59) break;
      if (tag === 33) {
        const type = data[p++], extension = blocks();
        if (type === 249) {
          disposal = (extension[0] >> 2) & 7;
          transparent = extension[0] & 1 ? extension[3] : -1;
          delay = 10 * (extension[1] | extension[2] << 8) || 100;
        }
        continue;
      }
      if (tag !== 44) throw Error("Invalid GIF block");
      const x = word(p), y = word(p + 2), fw = word(p + 4), fh = word(p + 6);
      const flags = data[p + 8];
      p += 9;
      const table = palette(flags) || global, size = data[p++];
      duration += delay;
      frames.push({x, y, fw, fh, table, size, bytes: blocks(), interlaced: flags & 64,
        transparent, disposal, end: duration});
      transparent = -1;
      disposal = 0;
      delay = 100;
    }
    if (!frames.length) throw Error("Empty GIF");
    const columns = Math.min(16, frames.length);
    const atlas = surface(columns * w, Math.ceil(frames.length / columns) * h);
    const g = atlas.getContext("2d"), frame = g.createImageData(w, h);
    for (let i = 0; i < frames.length; i++) {
      const f = frames[i];
      const pixels = unpackLzw(f.bytes, f.size, f.fw * f.fh);
      const before = f.disposal === 3 && frame.data.slice();
      let source = 0;
      const passes = f.interlaced ? [[0, 8], [4, 8], [2, 4], [1, 2]] : [[0, 1]];
      for (const [start, step] of passes) {
        for (let row = start; row < f.fh; row += step) {
          let dest = 4 * ((row + f.y) * w + f.x);
          for (let col = 0; col < f.fw; col++, dest += 4) {
            const index = pixels[source++];
            if (index === f.transparent) continue;
            frame.data[dest] = f.table[3 * index];
            frame.data[dest + 1] = f.table[3 * index + 1];
            frame.data[dest + 2] = f.table[3 * index + 2];
            frame.data[dest + 3] = 255;
          }
        }
      }
      g.putImageData(frame, (i % columns) * w, Math.floor(i / columns) * h);
      if (f.disposal === 2) {
        for (let row = f.y; row < f.y + f.fh; row++) {
          const start = 4 * (row * w + f.x);
          frame.data.fill(0, start, start + f.fw * 4);
        }
      } else if (before) frame.data.set(before);
      if (i % 16 === 15) await new Promise(resolve => setTimeout(resolve, 0));
    }
    const ends = frames.map(frame => frame.end);
    const draw = (ctx, elapsed) => {
      const phase = elapsed % duration;
      const i = ends.findIndex(end => phase < end);
      ctx.drawImage(atlas, i % columns * w, Math.floor(i / columns) * h, w, h,
        (width - w) / 2, (height - h) / 2, w, h);
    };
    draw.interval = Math.min(...ends.map((end, i) => end - (ends[i-1] || 0)));
    draw.duration = duration;
    draw.frames = frames.length;
    return draw;
  }

  window.QyronFilm = loadFilm;

  function film(key) {
    let entry = cache.get(key);
    if (!entry || Date.now() >= entry.retryAt) {
      entry = {draw: null, retryAt: Infinity};
      cache.set(key, entry);
      const path = films[key] || "math/" + key.slice(5) + ".gif";
      entry.ready = loadFilm(path).then(draw => { entry.draw = draw; }, error => {
        console.warn(error);
        entry.retryAt = Date.now() + 10000;
      });
    }
    return entry;
  }

  const fonts = {
    small: {w: 5, h: 7, rows: atob("AAAAAAAAACAgICAAIABQUFAAAAAAAFD4UPhQAABwoHAocACAkCBAkBAAAECgQKBQACAgIAAAAAAgQEBAQCAAQCAgICBAAABQIHAgUAAAICD4ICAAAAAAADAgQAAAAPAAAAAAAAAAYGAAABAgQIAAACBQUFBQIAAgYCAgIHAAYJAQIEDwAPAQYBCQYAAgYKDwICAA8IDgEJBgAGCA4JCQYADwECAgQEAAYJBgkJBgAGCQkHAQYAAAYGAAYGAAAGBgAGBAgAAQIEAgEAAAAPAA8AAAAEAgECBAACBQECAAIABgkLCwgGAAYJCQ8JCQAOCQ4JCQ4ABgkICAkGAA4JCQkJDgAPCA4ICA8ADwgOCAgIAAYJCAsJBwAJCQ8JCQkABwICAgIHAAEBAQEJBgAJCgwMCgkACAgICAgPAAkPDwkJCQAJDQ0LCwkABgkJCQkGAA4JCQ4ICAAGCQkJDQYBDgkJDgoJAAYJBAIJBgAHAgICAgIACQkJCQkGAAkJCQkGBgAJCQkPDwkACQkGBgkJAAUFBQICAgAPAQIECA8ABwQEBAQHAAAIBAIBAAAHAQEBAQcAAgUAAAAAAAAAAAAADwAEAgAAAAAAAAAHCQsFAAgIDgkJDgAAAAYICAYAAQEHCQkHAAAABgsMBgACBQQOBAQAAAAHCQYIBwgIDgkJCQACAAYCAgcAAQABAQEFAggICgwKCQAGAgICAgcAAAAKDwkJAAAADgkJCQAAAAYJCQYAAAAOCQkOCAAABwkJBwEAAA4JCAgAAAAHDAMOAAQEDgQEAwAAAAkJCQcAAAAFBQUCAAAACQkPDwAAAAkGBgkAAAAJCQUCBAAADwIEDwABAgYCAgEAAgICAgICAAQCAwICBAAFCgAAAAAAA=")},
    large: {w: 8, h: 13, rows: atob("AAAAAAAAAAAAAAAAAAAAEBAQEBAQEAAQAAAAACQkJAAAAAAAAAAAAAAAJCR+JH4kJAAAAAAAEDxQUDgUFHgQAAAAACJSJAgIECQqRAAAAAAAADBISDBKRDoAAAAAEBAQAAAAAAAAAAAAAAQICBAQEAgIBAAAAAAgEBAICAgQECAAAAAAJBh+GCQAAAAAAAAAAAAAEBB8EBAAAAAAAAAAAAAAAAAAODBAAAAAAAAAAHwAAAAAAAAAAAAAAAAAAAAQOBAAAAACAgQIECBAgIAAAAAAGCRCQkJCQiQYAAAAABAwUBAQEBAQfAAAAAA8QkICBBggQH4AAAAAfgIECBwCAkI8AAAAAAQMFCRERH4EBAAAAAB+QEBcYgICQjwAAAAAHCBAQFxiQkI8AAAAAH4CBAgIEBAgIAAAAAA8QkJCPEJCQjwAAAAAPEJCRjoCAgQ4AAAAAAAAEDgQAAAQOBAAAAAAABA4EAAAODBAAAAAAgQIECAQCAQCAAAAAAAAAH4AAH4AAAAAAABAIBAIBAgQIEAAAAAAPEJCAgQICAAIAAAAADxCQk5SVkpAPAAAAAAYJEJCQn5CQkIAAAAAeERCRHhEQkR4AAAAADxCQEBAQEBCPAAAAAB4REJCQkJCRHgAAAAAfkBAQHhAQEB+AAAAAH5AQEB4QEBAQAAAAAA8QkBAQE5CRjoAAAAAQkJCQn5CQkJCAAAAAHwQEBAQEBAQfAAAAAAfBAQEBAQERDgAAAAAQkRIUGBQSERCAAAAAEBAQEBAQEBAfgAAAACCgsaqkpKCgoIAAAAAQkJiUkpGQkJCAAAAADxCQkJCQkJCPAAAAAB8QkJCfEBAQEAAAAAAPEJCQkJCUko8AgAAAHxCQkJ8UEhEQgAAAAA8QkBAPAICQjwAAAAA/hAQEBAQEBAQAAAAAEJCQkJCQkJCPAAAAACCgkRERCgoKBAAAAAAgoKCgpKSkqpEAAAAAIKCRCgQKESCggAAAACCgkQoEBAQEBAAAAAAfgIECBAgQEB+AAAAADwgICAgICAgPAAAAACAgEAgEAgEAgIAAAAAeAgICAgICAh4AAAAABAoRAAAAAAAAAAAAAAAAAAAAAAAAAD+AAAQCAAAAAAAAAAAAAAAAAAAADwCPkJGOgAAAABAQEBcYkJCYlwAAAAAAAAAPEJAQEI8AAAAAAICAjpGQkJGOgAAAAAAAAA8Qn5AQjwAAAAAHCIgIHwgICAgAAAAAAAAADpERDhAPEI8AABAQEBcYkJCQkIAAAAAABAAMBAQEBB8AAAAAAAEAAwEBAQEREQ4AABAQEBESHBIREIAAAAAMBAQEBAQEBB8AAAAAAAAAOySkpKSggAAAAAAAABcYkJCQkIAAAAAAAAAPEJCQkI8AAAAAAAAAFxiQmJcQEBAAAAAAAA6RkJGOgICAgAAAAAAXCIgICAgAAAAAAAAADxCMAxCPAAAAAAAICB8ICAgIhwAAAAAAAAAREREREQ6AAAAAAAAAERERCgoEAAAAAAAAACCgpKSqkQAAAAAAAAAQiQYGCRCAAAAAAAAAEJCQkY6AkI8AAAAAAB+BAgQIH4AAAAADhAQCDAIEBAOAAAAABAQEBAQEBAQEAAAAABwCAgQDBAICHAAAAAAJFRIAAAAAAAAAAA=")},
    side: {w: 6, h: 10, rows: atob("AAAAAAAAAAAAAAAgICAgIAAgAAAAUFBQAAAAAAAAAFBQ+FD4UFAAAAAgcKBwKHAgAAAASKhQIFCokAAAAECgoECokGgAAAAgICAAAAAAAAAAECBAQEAgEAAAAEAgEBAQIEAAAAAAiFD4UIgAAAAAACAg+CAgAAAAAAAAAAAAMCBAAAAAAAD4AAAAAAAAAAAAAAAgcCAAAAgIECBAgIAAAAAgUIiIiFAgAAAAIGCgICAg+AAAAHCICDBAgPgAAAD4CBAwCIhwAAAAEDBQkPgQEAAAAPiAsMgIiHAAAAAwQICwyIhwAAAA+AgQECBAQAAAAHCIiHCIiHAAAABwiJhoCBBgAAAAACBwIAAgcCAAAAAgcCAAMCBAAAAIECBAIBAIAAAAAAD4APgAAAAAAEAgEAgQIEAAAABwiBAgIAAgAAAAcIiYqLCAcAAAACBQiIj4iIgAAADwSEhwSEjwAAAAcIiAgICIcAAAAPBISEhISPAAAAD4gIDwgID4AAAA+ICA8ICAgAAAAHCIgICYiHAAAACIiIj4iIiIAAAAcCAgICAgcAAAADgQEBAQkGAAAACIkKDAoJCIAAAAgICAgICA+AAAAIiI2KiIiIgAAACIiMiomIiIAAAAcIiIiIiIcAAAAPCIiPCAgIAAAABwiIiIiKhwCAAA8IiI8KCQiAAAAHCIgHAIiHAAAAD4ICAgICAgAAAAiIiIiIiIcAAAAIiIiFBQUCAAAACIiIioqNiIAAAAiIhQIFCIiAAAAIiIUCAgICAAAAD4CBAgQID4AAAAcEBAQEBAcAAAAICAQCAQCAgAAABwEBAQEBBwAAAAIFCIAAAAAAAAAAAAAAAAAAD4ACAQAAAAAAAAAAAAAABwCHiIeAAAAICAsMiIyLAAAAAAAHCIgIhwAAAACAhomIiYaAAAAAAAcIj4gHAAAAAwSEDwQEBAAAAAAAB4iIh4CIhwAICAsMiIiIgAAAAgAGAgICBwAAAACAAYCAgISEgwAICAiJDgkIgAAABgICAgICBwAAAAAADQqKioiAAAAAAAsMiIiIgAAAAAAHCIiIhwAAAAAACwyIjIsICAAAAAaJiImGgICAAAALDIgICAAAAAAABwgHAI8AAAAEBA8EBASDAAAAAAAIiIiJhoAAAAAACIiFBQIAAAAAAAiIioqFAAAAAAAIhQIFCIAAAAAACIiJhoCIhwAAAA+BAgQPgAAAAYIBBgECAYAAAAICAgICAgIAAAAGAQIBggEGAAAABIqJAAAAAAAAA=")},
    normal: {w: 6, h: 11, rows: atob("AAAAAAAAAAAAAAAAICAgICAgACAAAABQUFAAAAAAAAAAAFBQ+FD4UFAAAAAAIHCooHAoqHAgAAAASKhQIFCokAAAAABgkKBAqJBoAAAAICAgAAAAAAAAAAAQICBAQEAgIBAAAEAgIBAQECAgQAAAAAAgqHCoIAAAAAAAACAg+CAgAAAAAAAAAAAAAGBgIEAAAAAAAPgAAAAAAAAAAAAAAABgYAAAAAgIEBAgIEBAgIAAAHCIiIiIiHAAAAAAIGCgICAgIAAAAABwiAgQIED4AAAAAHCICDAIiHAAAAAAEDBQkPgQEAAAAAD4gPAICIhwAAAAAHCA8IiIiHAAAAAA+AgQECAgIAAAAABwiIhwiIhwAAAAAHCIiHgICHAAAAAAAAAwMAAwMAAAAAAAAGBgAGBgIEAAAAgQIEAgEAgAAAAAAAD4APgAAAAAAABAIBAIECBAAAAAAHCICBAgACAAAAAAcIi4qLiAeAAAAHCIiPiIiIiIAAAA8IiI8IiIiPAAAABwiICAgICIcAAAAPCIiIiIiIjwAAAA+ICA8ICAgPgAAAD4gIDwgICAgAAAAHCIgLiIiIhwAAAAiIiI+IiIiIgAAABwICAgICAgcAAAAAgICAgIiIhwAAAAiJCgwKCQiIgAAACAgICAgICA+AAAAIjYqKiIiIiIAAAAiMjIqKiYmIgAAABwiIiIiIiIcAAAAPCIiPCAgICAAAAAcIiIiIiokGgIAADwiIjwkIiIiAAAAHCIgHAICIhwAAAA+CAgICAgICAAAACIiIiIiIiIcAAAAIiIiIhQUCAgAAAAiIiIqKioUFAAAACIiFAgUIiIiAAAAIiIUCAgICAgAAAA+AgQIECAgPgAAAA4ICAgICAgIDgAAEBAICAQEAgIBAQA4CAgICAgICDgAAAAIFCIAAAAAAAAAAAAAAAAAAAA/AAAQCAQAAAAAAAAAAAAAABwCHiIeAAAAICAgLDIiIjwAAAAAAAAeICAgHgAAAAICAh4iIiYaAAAAAAAAHCI+IB4AAAAMEBAcEBAQEAAAAAAAAB4iIiYaAhwAICAgLDIiIiIAAAAACAAYCAgIDAAAAAAIABgICAgICDAAICAgJCg4JCIAAAAYCAgICAgIBgAAAAAAADwqKioqAAAAAAAAPCIiIiIAAAAAAAAcIiIiHAAAAAAAACwyIiI8ICAAAAAAHiIiJhoCAgAAAAAsMiAgIAAAAAAAABwgHAI8AAAAEBAQPBAQEAwAAAAAAAAiIiImGgAAAAAAACIiFBQIAAAAAAAAIioqKhQAAAAAAAAiFAgUIgAAAAAAACIiIiYaAhwAAAAAPgQIED4AAAYICAgIMAgICAgGAAgICAgICAgICAAwCAgICAYICAgIMAAAAAAQKgQAAAAAA==")},
    bold: {w: 6, h: 11, rows: atob("AAAAAAAAAAAAAAAAADAwMDAwADAAAABsbGwAAAAAAAAAAABo/Gj8aAAAAAAAMHi0sHg0tHgwAAAASKhQIFCokAAAAABwyNBg1Mh0AAAAMDAwAAAAAAAAAAAYMDBgYGAwMBgAAGAwMBgYGDAwYAAAAAAwtHi0MAAAAAAAADAw/DAwAAAAAAAAAAAAAHBwMGAAAAAAAPgAAAAAAAAAAAAAAAA4OAAAAAwMGBgwMGBgwMAAAHDY2NjY2HAAAAAAMHCwMDAwMAAAAABw2BgwYMD4AAAAAHDYGDAY2HAAAAAAEDBwsPgwMAAAAAD4wPAYGNhwAAAAAHDA8NjY2HAAAAAA+BgwMGBgYAAAAABw2Nhw2NhwAAAAAHDY2HgYGHAAAAAAAABwcABwcAAAAAAAAHBwAHBwMGAAABgwYMBgMBgAAAAAAAD4APgAAAAAAABgMBgMGDBgAAAAAHCYGBAgACAAAAAAcMjY2NjAeAAAAHDY2PjY2NjYAAAA8NjY8NjY2PAAAABwyMDAwMDIcAAAAPDQ2NjY2NDwAAAA+MDA8MDAwPgAAAD4wMDwwMDAwAAAAHDIwNjIyMhwAAAA2NjY+NjY2NgAAAB4MDAwMDAweAAAABgYGBgY2NhwAAAAyNDgwODQyMgAAADAwMDAwMDA+AAAAIjY+PjY2NjYAAAAiMjI6Oj42MgAAABw2NjY2NjYcAAAAPDY2PDAwMDAAAAAcNjY2Nj42HgIAADw2Njw8NjY2AAAAHDIwHAYGJhwAAAA/DAwMDAwMDAAAADY2NjY2NjYcAAAANjY2PhwcHAgAAAA2NjY2Pj42FAAAADY2FAgUNjY2AAAANjY2HgwMDAwAAAA+Bg4cODAwPgAAAB4YGBgYGBgYHgAAMDAYGAwMBgYDAwA8DAwMDAwMDDwAAAAMHjMAAAAAAAAAAAAAAAAAAAA/AAAQGAwAAAAAAAAAAAAAABwGHjYeAAAAMDAwPDY2NjwAAAAAAAAeMDAwHgAAAAYGBh42NjYaAAAAAAAAHDY+MB4AAAAOGBgeGBgYGAAAAAAAAB42NjYeBhwAMDAwPDY2NjYAAAAADAAcDAwMDgAAAAAMABwMDAwMDDgAMDAwNDg4NDIAAAAcDAwMDAwMBgAAAAAAAD41NTU1AAAAAAAAPDIyMjIAAAAAAAAcNjY2HAAAAAAAACw2NjY8MDAAAAAAHjY2Nh4GBgAAAAAsNjAwMAAAAAAAABwwHAY8AAAADAwMHgwMDAYAAAAAAAA2NjY2GgAAAAAAADY2HBwIAAAAAAAANTU1NQoAAAAAAAAzHgweMwAAAAAAADY2NjYeBhwAAAAAPgYMGD4AAAYMDAwMOAwMDAwGAAwMDAwMDAwMDAAYDAwMDAcMDAwMGAAAAAAaLAAAAAAAA==")},
  };

  const glyphSheets = new Map();

  function lettering(g, font, color, text, x, y, span = width) {
    const key = font.w + "/" + font.h + "/" + (font === fonts.bold) + "/" + color;
    let sheet = glyphSheets.get(key);
    if (!sheet) {
      sheet = surface(font.w * 95, font.h);
      const ink = sheet.getContext("2d");
      ink.fillStyle = color;
      for (let glyph = 0; glyph < 95; glyph++) {
        for (let row = 0; row < font.h; row++) {
          const bits = font.rows.charCodeAt(glyph * font.h + row);
          for (let col = 0; col < font.w; col++) {
            if (bits & (128 >> col)) ink.fillRect(glyph * font.w + col, row, 1, 1);
          }
        }
      }
      if (glyphSheets.size >= 32) glyphSheets.delete(glyphSheets.keys().next().value);
      glyphSheets.set(key, sheet);
    }
    const first = Math.max(0, Math.floor(-x / font.w));
    for (let i = first; i < text.length && x + i * font.w < span; i++) {
      const code = text.charCodeAt(i);
      const glyph = code >= 32 && code <= 126 ? code - 32 : 31;
      g.drawImage(sheet, glyph * font.w, 0, font.w, font.h, x + i * font.w, y, font.w, font.h);
    }
  }

  function chart(g, scene) {
    g.clearRect(0, 0, width, height);
    g.fillStyle = "#253b41";
    for (let row = 29; row <= 73; row += 11) g.fillRect(3, row, 122, 1);
    const candles = scene.candles || [];
    if (!candles.length) return;
    const low = Math.min(...candles.map(c => c.low)), high = Math.max(...candles.map(c => c.high));
    const y = price => high === low ? 51 : 73 - Math.floor((price - low) * 44 / (high - low));
    candles.forEach((c, i) => {
      const x = 122 - (candles.length - i - 1) * 5;
      g.fillStyle = c.close >= c.open ? "#4cf19c" : "#fe4455";
      g.fillRect(x, y(c.high), 1, y(c.low) - y(c.high) + 1);
      g.fillRect(x - 1, Math.min(y(c.open), y(c.close)), 3, Math.abs(y(c.open) - y(c.close)) + 1);
    });
  }

  function price(g, scene) {
    const label = (scene.mark_cents / 100).toFixed(2);
    g.fillStyle = "#050811";
    g.fillRect(1, 51, Math.max(52, 4 + 8 * label.length), 24);
    lettering(g, fonts.small, "#fe4455", "BABY BLOOD", 3, 52);
    lettering(g, fonts.large, "#f8efc9", label, 3, 61);
  }

  function notional(cents) {
    const amount = BigInt(cents ?? 0);
    if (amount < 100000n) return String(Number(amount) / 100);
    let scale = 100000n, index = 0;
    const suffix = "KMBTQ";
    while (index < suffix.length-1 && amount >= scale*1000n) {
      scale *= 1000n;
      ++index;
    }
    const tenth = amount % scale * 10n / scale;
    return String(amount / scale) + (tenth ? "." + tenth : "") + suffix[index];
  }

  function interest(g, scene) {
    lettering(g, fonts.small, "#4cf19c", "LONG " + notional(scene.long_oi_cents), 3, 78);
    lettering(g, fonts.small, "#fe4455", "SHORT " + notional(scene.short_oi_cents), 66, 78);
  }

  function coins(cents) {
    const value = Math.floor(Number(cents ?? 0) / 100);
    if (value < 1000) return String(value);
    const suffix = "KMBTQ";
    let scale = 1000, power = 0;
    while (power < 4 && value / scale >= 1000) {
      scale *= 1000;
      ++power;
    }
    const whole = Math.floor(value / scale), tenth = Math.floor(value % scale * 10 / scale);
    return whole < 100 && tenth ? whole + "." + tenth + suffix[power] : whole + suffix[power];
  }

  const medals = ["#ffd84a", "#c8d6e5", "#e08d52"];
  function leaders(g, board) {
    const rows = (board || []).slice(0, 3);
    g.fillStyle = "#050811";
    g.fillRect(61, 0, 67, 9 + 8 * Math.max(1, rows.length));
    lettering(g, fonts.small, "#ffd84a", "TOP TRADERS", 64, 1);
    if (!rows.length) lettering(g, fonts.small, "#253b41", "NO TRADES", 64, 9);
    rows.forEach((row, i) => {
      const value = coins(row.balance_cents), valueX = 128 - 5 * value.length;
      const room = Math.max(0, Math.floor((valueX - 72) / 5));
      lettering(g, fonts.small, medals[i], String(i + 1), 62, 9 + 8 * i);
      lettering(g, fonts.small, "#f8efc9", ascii(row.name).slice(0, room), 69, 9 + 8 * i);
      lettering(g, fonts.small, "#4cf19c", value, valueX, 9 + 8 * i);
    });
  }

  const ascii = text => Array.from(String(text ?? ""), ch => ch >= " " && ch <= "~" ? ch : "?").join("");
  const kickers = ["MARGIN CALL", "F IN THE CHAT", "RIP BOZO", "BLOOD BANK", "CODE RED", "NGMI"];
  const verdicts = ["LIQUIDATED", "GOT WRECKED", "IS REKT", "DONATED BLOOD", "BLED OUT", "SPLATTERED"];
  const alertMs = 4000;
  function liquidation(g, alert, elapsed) {
    const flash = elapsed < 1200 && Math.floor(elapsed / 100) % 2 === 0;
    const blink = Math.floor(elapsed / 250) % 2 === 0;
    g.fillStyle = flash ? "#f8efc9" : "#6e000e";
    g.fillRect(0, 26, 128, 50);
    g.fillStyle = blink ? "#fe4455" : "#fff0a8";
    g.fillRect(0, 26, 128, 1);
    g.fillRect(0, 75, 128, 1);
    g.fillRect(0, 26, 1, 50);
    g.fillRect(127, 26, 1, 50);
    const copy = alert.seq % 6;
    const centered = (font, y, color, text) =>
      lettering(g, font, color, text, Math.floor((128 - font.w * text.length) / 2), y);
    const detail = (alert.side === "up" ? "LONG " : "SHORT ") + alert.leverage + "X -" + coins(alert.lost_cents);
    centered(fonts.small, 28, flash ? "#fe4455" : "#fff0a8", kickers[copy]);
    centered(fonts.large, 37, flash ? "#050811" : "#fff", ascii(alert.name).slice(0, 16));
    centered(fonts.large, 51, flash ? "#fe4455" : blink ? "#fff0a8" : "#fe4455", verdicts[copy]);
    centered(fonts.small, 66, flash ? "#050811" : "#f8efc9", detail);
  }

  const scrollFonts = [fonts.bold, fonts.normal, fonts.large, fonts.side, fonts.small, fonts.small];
  const scrollRows = [43, 19, 67, 91, 91, 1];
  function scroll(g, index, layer, travel) {
    if (!layer || !layer.text) return;
    g.save();
    const vertical = index === 3 || index === 4;
    const span = vertical ? height : width;
    if (vertical) {
      if (index === 3) g.translate(0, height);
      else g.translate(width, 0);
      g.rotate(index === 3 ? -Math.PI / 2 : Math.PI / 2);
    }
    const font = scrollFonts[index];
    const len = layer.text.length * font.w - 1;
    const cycle = span + len;
    const wrap = index === 0 || index === 3;
    const bounce = Math.abs(mod(travel, 2 * cycle) - cycle);
    let x = wrap ? span - mod(travel, cycle) : bounce - len;
    if (index === 2) x = span - bounce;
    if (layer.speed === 0) x = 0;
    lettering(g, font, colors[index], layer.text, Math.round(x), scrollRows[index], span);
    g.restore();
  }

  function banner(g, value, elapsed, top, background) {
    g.fillStyle = background;
    g.fillRect(0, top, width, 9);
    if (!value) return;
    const text = Array.from(value, ch => ch >= " " && ch <= "~" ? ch : "?").join("");
    const span = text.length * fonts.small.w + 18;
    for (let x = -(Math.floor(elapsed / 50) % span); x < width; x += span)
      lettering(g, fonts.small, "#fff0a8", text, x, top + 1);
  }

  function ticker(g, quotes, elapsed) {
    g.fillStyle = "#000";
    g.fillRect(0, 87, width, 9);
    if (!quotes || !quotes.length) return;
    const labels = quotes.map(q => q.symbol + " " + (q.price_cents / 100).toFixed(2));
    const advances = labels.map(label => label.length * 5 + 12);
    const period = advances.reduce((a, b) => a + b, 0);
    let x = Math.floor(mod(elapsed / 40, period)) - period;
    while (x < width) {
      labels.forEach((label, i) => {
        if (x + advances[i] > 0 && x < width) lettering(g, fonts.small, quotes[i].color, label, x, 88);
        x += advances[i];
      });
    }
  }

  class EffectRamp {
    from = 0;
    target = 0;
    started = 0;

    level(now) {
      const progress = Math.min(1, Math.max(0, (now - this.started) / 15000));
      return this.from + (this.target - this.from) * progress;
    }

    set(target, now) {
      if (target === this.target) return;
      this.from = this.level(now);
      this.target = target;
      this.started = now;
    }
  }

  function effects(g, melt, hue, now) {
    const frame = g.getImageData(0, 0, width, height), pixels = frame.data;
    const t = now % 60000 * (2 * Math.PI / 60000);
    for (let x = 0; x < width; x++) {
      const wave = 0.5 + 0.32 * Math.sin(x * 0.11 + t * 9) + 0.18 * Math.sin(x * 0.27 - t * 5);
      const drop = Math.floor(wave * wave * melt * 0.48);
      const angle = hue * 0.030 * Math.sin(x * 0.044 + t * 11);
      const cosine = Math.cos(angle);
      const a = Math.round((1 + 2 * cosine) * 256 / 3);
      const b = Math.round(((1 - cosine) / 3 - Math.sin(angle) / Math.sqrt(3)) * 256);
      const c = 256 - a - b;
      for (let y = height - 1; y >= 0; y--) {
        const dest = 4 * (y * width + x), src = dest - 4 * drop * width;
        const r = pixels[src] || 0, green = pixels[src + 1] || 0, blue = pixels[src + 2] || 0;
        pixels[dest] = (a * r + b * green + c * blue + 128) >> 8;
        pixels[dest + 1] = (c * r + a * green + b * blue + 128) >> 8;
        pixels[dest + 2] = (b * r + c * green + a * blue + 128) >> 8;
      }
    }
    g.putImageData(frame, 0, 0);
  }

  let splicePhotos;
  function loadSplicePhotos() {
    if (!splicePhotos) {
      splicePhotos = ["jfk", "911"].map(name => {
        const img = new Image();
        img.src = "/splice-" + name + ".png";
        return img;
      });
    }
    return splicePhotos;
  }

  window.QyronCanvas = function (canvas, {instantFx = false, manual = false} = {}) {
    canvas.width = width;
    canvas.height = height;
    const g = canvas.getContext("2d", {alpha: false, willReadFrequently: true});
    const started = new Map();
    const meltRamp = new EffectRamp(), hueRamp = new EffectRamp();
    const chartCanvas = surface(width, height);
    let scene, visible = [], layers = [], motion = [], request = 0, previousFrame = -Infinity;
    let destroyed = false, tickerStart = null;
    let cueStart = 0, spliceStart = 0, splicePeriod = 0, lastSlot = 0;
    let knownAlerts = null, pendingAlerts = [], currentAlert = null, alertStart = 0;

    function render(now) {
      if (!manual) request = requestAnimationFrame(render);
      if (now - previousFrame < 32) return;
      const gap = now - previousFrame;
      previousFrame = now;
      g.fillStyle = "#000";
      g.fillRect(0, 0, width, height);
      for (const id of visible) {
        const elapsed = Math.max(0, now - started.get(id));
        if (id === "sd") {
          if (scene.sd_widgets && scene.gif?.playing) {
            for (const key of scene.sd_widgets) film(key).draw?.(g, elapsed);
          } else if (!scene.gif || scene.gif.playing !== false) {
            lettering(g, fonts.small, "#667480", "PANEL SD MEDIA", 29, 39);
            lettering(g, fonts.small, "#89959e", "HARDWARE ONLY", 32, 50);
          }
        } else if (id === "chart") {
          g.drawImage(chartCanvas, 0, 0);
        } else if (id === "price") {
          price(g, scene);
        } else if (id === "interest") {
          interest(g, scene);
          ticker(g, scene.tickers, now - tickerStart);
        } else if (id === "join") {
          banner(g, scene.join_banner, elapsed, 0, "#080d1c");
        } else if (id === "callin") {
          banner(g, scene.callin_banner || "TELETHON CALL-IN", elapsed, 87, "#000");
        } else if (id === "leader") {
          leaders(g, scene.leaderboard);
        } else if (id === "rekt") {
          if (currentAlert && now - alertStart >= alertMs) currentAlert = null;
          if (!currentAlert && pendingAlerts.length) {
            currentAlert = pendingAlerts.shift();
            alertStart = now;
          }
          if (currentAlert) liquidation(g, currentAlert, now - alertStart);
        } else if (id === "ticker") {
          ticker(g, scene.tickers, now - tickerStart);
        } else if (Object.prototype.hasOwnProperty.call(films, id) || /^math-[a-z0-9-]+$/.test(id)) {
          const entry = film(id);
          if (entry.draw) entry.draw(g, elapsed);
          else if (entry.retryAt !== Infinity)
            lettering(g, fonts.small, "#ff846e", "MEDIA UNAVAILABLE", 21, 44);
        } else {
          const index = lineIds.indexOf(id);
          if (index >= 0) {
            const m = motion[index];
            scroll(g, index, layers[index], m.distance + Math.max(0, now - m.since) * m.speed / 1000);
          }
        }
      }
      const melt = instantFx ? scene.melt : meltRamp.level(now);
      const hue = instantFx ? scene.hue : hueRamp.level(now);
      if (melt || hue) effects(g, melt, hue, now);
      if (scene.screen_cue) {
        const elapsed = Math.max(0, now - cueStart);
        if (elapsed < 10000) {
          const kind = scene.screen_cue.kind === "crack" ? 1 : 2;
          window.QyronScreenCues.draw(g, kind, Math.floor(elapsed), scene.screen_cue.seed);
        }
      }
      if (splicePeriod) {
        const elapsed = Math.max(0, now - spliceStart);
        const slot = Math.floor(elapsed / splicePeriod);
        if (slot > lastSlot) {
          const photo = splicePhotos[(slot - 1) % 2];
          if (gap < 200 && elapsed % splicePeriod < 160 && photo.complete && photo.naturalWidth)
            g.drawImage(photo, 0, 0);
          lastSlot = slot;
        }
      }
      if (scene.brightness != null && scene.brightness < 255) {
        g.fillStyle = "rgba(0,0,0," + (1 - scene.brightness / 255) + ")";
        g.fillRect(0, 0, width, height);
      }
    }

    return {
      update(nextScene) {
        if (destroyed) return;
        const now = manual ? 0 : performance.now();
        meltRamp.set(nextScene.melt ?? 0, now);
        hueRamp.set(nextScene.hue ?? 0, now);
        const cue = nextScene.screen_cue;
        if (cue && (!scene || !scene.screen_cue || cue.seed !== scene.screen_cue.seed || cue.kind !== scene.screen_cue.kind))
          cueStart = now - cue.elapsed_ms;
        const period = (nextScene.splice_seconds || 0) * 1000;
        if (period) {
          loadSplicePhotos();
          const epoch = now - nextScene.splice_elapsed_ms;
          if (period !== splicePeriod || nextScene.splice_generation !== scene?.splice_generation) {
            spliceStart = epoch;
            lastSlot = Math.floor(nextScene.splice_elapsed_ms / period);
          }
        }
        splicePeriod = period;
        if (scene && nextScene.market_epoch !== scene.market_epoch) {
          pendingAlerts = [];
          currentAlert = null;
        }
        const recent = (nextScene.liquidations || []).filter(event => event.age_ms < 30000);
        if ((nextScene.widgets || []).includes("rekt")) {
          for (const event of recent.slice(0, 4).reverse()) {
            if (knownAlerts && knownAlerts.has(event.seq)) continue;
            if (!knownAlerts && event.age_ms > alertMs) continue;
            pendingAlerts.push(event);
            if (pendingAlerts.length > 4) pendingAlerts.shift();
          }
          knownAlerts = new Set(recent.map(event => event.seq));
        }
        if (scene?.gif?.file !== nextScene.gif?.file) started.delete("sd");
        if (nextScene.restart_at != null && scene?.restart_at !== nextScene.restart_at) {
          for (const key of nextScene.widgets) {
            if (key === "sd" || key in films || key.startsWith("math-"))
              started.set(key, now - nextScene.restart_elapsed_ms);
          }
        }
        scene = nextScene;
        const widgets = scene.widgets || legacy[scene.mode] || [scene.mode];
        if (widgets.includes("ticker") || widgets.includes("interest")) tickerStart ??= now;
        else tickerStart = null;
        for (const id of started.keys()) if (!widgets.includes(id)) started.delete(id);
        for (const id of widgets) if (!started.has(id)) started.set(id, now);
        let first = 0;
        widgets.forEach((id, i) => {
          if (id === "sd" || id === "intro") first = i;
        });
        visible = widgets.slice(first);
        if (visible.includes("chart")) chart(chartCanvas.getContext("2d"), scene);
        layers = lineIds.map((_, i) => (scene.layers || []).find(layer => layer.id === i + 1));
        motion = lineIds.map((id, i) => {
          const old = motion[i], layer = layers[i];
          const speed = layer && layer.speed != null ? layer.speed : speeds[i];
          const active = widgets.includes(id) && !!(layer && layer.text);
          const distance = active && old && old.active && old.speed && speed
            ? old.distance + (now - old.since) * old.speed / 1000 : 0;
          return {active, distance, speed, since: now};
        });
        if (!manual && !request) render(now);
      },
      async prepare() {
        const media = visible.flatMap(id => id === "sd" ? scene.sd_widgets || [] : [id])
          .filter(id => Object.hasOwn(films, id) || id.startsWith("math-")).map(film);
        await Promise.all(media.map(entry => entry.ready));
        if (media.some(entry => !entry.draw)) throw Error("Unable to load some layers.");
        return media.map(({draw}) => ({duration:draw.duration, frames:draw.frames, interval:draw.interval}));
      },
      frameAt(ms) {
        if (!manual) throw Error("A manual canvas is required.");
        render(ms);
        return g.getImageData(0,0,width,height).data;
      },
      destroy() {
        destroyed = true;
        cancelAnimationFrame(request);
      },
    };
  };
})();
