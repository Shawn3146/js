/**
 * jshtlist.js - A Lightweight, Zero-Dependency SQL-like Database Library for the Browser
 *
 * MIT License
 * Copyright (c) 2026 Shawn
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * [... full MIT license ...]
 *
 * Ported from PyHtList (Python) to JavaScript for browser use.
 * Instead of saving to file, data is stored in memory (localStorage optional).
 * Binds to an HTML div to display table contents.
 */

(function (global) {
  'use strict';

  // ============================================================
  // data__ - Convert a value to its SQL literal representation
  // ============================================================
  function data__(_data) {
    var dt = _data;
    if (typeof dt === 'string') {
      dt = dt.replace(/\\/g, '\\\\');
      dt = dt.replace(/\n/g, '\\n');
      dt = dt.replace(/\t/g, '\\t');
      dt = dt.replace(/\f/g, '\\f');
      dt = dt.replace(/\r/g, '\\r');
      dt = dt.replace(/\b/g, '\\b');
      dt = dt.replace(/"/g, '\\"');
      dt = '"' + dt + '"';
    } else {
      dt = String(dt);
    }
    return dt;
  }

  // ============================================================
  // sql_token - Tokenize a SQL command string
  // ============================================================
  function sql_token(sql) {
    var tokens = [];
    var buf = [];
    var quote = null;
    var bracket_depth = 0;
    var escape = false;
    var i, c;

    for (i = 0; i < sql.length; i++) {
      c = sql[i];
      if (quote !== null) {
        buf.push(c);
        if (escape) {
          escape = false;
        } else if (c === '\\') {
          escape = true;
        } else if (c === quote) {
          quote = null;
        }
        continue;
      }
      if (c === '(') {
        bracket_depth += 1;
        buf.push(c);
      } else if (c === ')') {
        bracket_depth -= 1;
        buf.push(c);
      } else if (c === '"' || c === "'") {
        quote = c;
        buf.push(c);
      } else if (c === ' ' || c === '\t' || c === '\n' || c === '\r') {
        if (bracket_depth === 0) {
          if (buf.length > 0) {
            tokens.push(buf.join(''));
            buf = [];
          }
        } else {
          buf.push(c);
        }
      } else {
        buf.push(c);
      }
    }
    if (buf.length > 0) {
      tokens.push(buf.join(''));
    }
    return tokens;
  }

  // ============================================================
  // safeEval - Safely parse a literal value (number, string, list)
  // ============================================================
  function safeEval(literal) {
    // Try number first
    if (/^-?\d+(\.\d+)?$/.test(literal)) {
      return Number(literal);
    }
    // Try quoted string
    var m = literal.match(/^"((?:[^"\\]|\\.)*)"$/);
    if (m) {
      return m[1]
        .replace(/\\n/g, '\n')
        .replace(/\\t/g, '\t')
        .replace(/\\r/g, '\r')
        .replace(/\\f/g, '\f')
        .replace(/\\b/g, '\b')
        .replace(/\\\\/g, '\\')
        .replace(/\\"/g, '"');
    }
    // Try single-quoted string
    m = literal.match(/^'((?:[^'\\]|\\.)*)'$/);
    if (m) {
      return m[1]
        .replace(/\\n/g, '\n')
        .replace(/\\t/g, '\t')
        .replace(/\\r/g, '\r')
        .replace(/\\f/g, '\f')
        .replace(/\\b/g, '\b')
        .replace(/\\\\/g, '\\')
        .replace(/\\'/g, "'");
    }
    // Try array literal: (1, "a", 3) => [1, "a", 3]
    if (literal.startsWith('(') && literal.endsWith(')')) {
      var inner = literal.slice(1, -1);
      var items = parseCommaSeparated(inner);
      return items;
    }
    return literal;
  }

  // parseCommaSeparated - Parse comma-separated values respecting quotes and brackets
  function parseCommaSeparated(str) {
    var result = [];
    var buf = '';
    var quote = null;
    var depth = 0;
    var i, c;
    for (i = 0; i < str.length; i++) {
      c = str[i];
      if (quote !== null) {
        buf += c;
        if (c === '\\') {
          // skip next char if escaped
          if (i + 1 < str.length) {
            buf += str[i + 1];
            i++;
          }
        } else if (c === quote) {
          quote = null;
        }
        continue;
      }
      if (c === '"' || c === "'") {
        quote = c;
        buf += c;
      } else if (c === '(') {
        depth++;
        buf += c;
      } else if (c === ')') {
        depth--;
        buf += c;
      } else if (c === ',' && depth === 0) {
        if (buf.length > 0) {
          result.push(safeEval(buf.trim()));
        }
        buf = '';
      } else {
        buf += c;
      }
    }
    if (buf.trim().length > 0) {
      result.push(safeEval(buf.trim()));
    }
    return result;
  }

  // ============================================================
  // JsHtList Cursor - SQL Execution Engine
  // ============================================================
  function Cursor(db) {
    this.db = db; // reference to the JsHtList instance
    this.v = null; // result buffer for fetchall/fetchone
  }

  Cursor.prototype.executemany = function (commands, datas) {
    var i;
    for (i = 0; i < datas.length; i++) {
      this.execute(commands, datas[i]);
    }
  };

  Cursor.prototype.execute = function (command, data) {
    var keep = 1;
    var com = command;
    var s, i;

    // Replace &s placeholders
    if (data) {
      for (i = 0; i < data.length; i++) {
        s = data__(data[i]);
        com = com.replace('&s', s);
      }
    }

    // Tokenize
    var sql = [];
    var tokens = sql_token(com);
    for (i = 0; i < tokens.length; i++) {
      if (tokens[i] === '--') {
        keep = 0;
      }
      if (keep) {
        sql.push(tokens[i]);
      }
    }

    var len = sql.length;
    var value = this.db.value;

    if (len === 5) {
      // insert into X values (...)
      if (sql[0] === 'insert' && sql[1] === 'into' && sql[3] === 'values') {
        if (!value[sql[2]]) {
          value[sql[2]] = [];
        }
        value[sql[2]].push(safeEval(sql[4]));
      }
      // update X set N (...)
      else if (sql[0] === 'update' && sql[2] === 'set') {
        value[sql[1]][Number(sql[3]) - 1] = safeEval(sql[4]);
      }
      // delete from X index N
      else if (sql[0] === 'delete' && sql[1] === 'from' && sql[3] === 'index') {
        value[sql[2]].splice(Number(sql[4]) - 1, 1);
      }
      // drop table if exists X
      else if (sql[0] === 'drop' && sql[1] === 'table' && sql[2] === 'if' && sql[3] === 'exists') {
        if (sql[4] in value) {
          delete value[sql[4]];
        }
      } else {
        throw new SyntaxError('SQL syntax error');
      }
    } else if (len === 6) {
      // create table if not exists X
      if (sql[0] === 'create' && sql[1] === 'table' && sql[2] === 'if' && sql[3] === 'not' && sql[4] === 'exists') {
        if (!(sql[5] in value)) {
          value[sql[5]] = [];
        }
      } else {
        throw new SyntaxError('SQL syntax error');
      }
    } else if (len === 4) {
      // select * from X or select N from X
      if (sql[0] === 'select' && sql[2] === 'from') {
        if (sql[1] === '*') {
          this.v = value[sql[3]];
        } else {
          this.v = [value[sql[3]][Number(sql[1]) - 1]];
        }
      } else {
        throw new SyntaxError('SQL syntax error');
      }
    } else if (len === 3) {
      // delete from X
      if (sql[0] === 'delete' && sql[1] === 'from') {
        value[sql[2]] = [];
      }
      // create table X
      else if (sql[0] === 'create' && sql[1] === 'table') {
        if (sql[2] in value) {
          throw new SyntaxError('Table already exists');
        }
        value[sql[2]] = [];
      }
      // drop table X
      else if (sql[0] === 'drop' && sql[1] === 'table') {
        delete value[sql[2]];
      } else {
        throw new SyntaxError('SQL syntax error');
      }
    } else {
      throw new SyntaxError('SQL syntax error');
    }

    // Persist to localStorage after every change
    this.db._save();
  };

  Cursor.prototype.fetchall = function () {
    var vl = this.v;
    this.v = null;
    return vl;
  };

  Cursor.prototype.fetchone = function (index) {
    if (index === undefined) index = 1;
    var vl = this.v;
    this.v = null;
    if (vl && index >= 1 && index <= vl.length) {
      return vl[index - 1];
    }
    return null;
  };

  // ============================================================
  // JsHtList - Main class, binds to a div and manages data
  // ============================================================
  function JsHtList(options) {
    options = options || {};

    // Storage key in localStorage
    this.storageKey = options.storageKey || 'jshtlist_db';
    // The div element to bind to
    this.div = null;
    if (options.div) {
      if (typeof options.div === 'string') {
        this.div = document.querySelector(options.div);
      } else {
        this.div = options.div;
      }
    }

    // Internal data structure, same as PyHtList: { htlist: [], db: [] }
    this.value = this._load() || { htlist: [], db: [] };

    // If a div is provided, render the table immediately
    if (this.div) {
      this._render();
    }
  }

  // Load data from localStorage
  JsHtList.prototype._load = function () {
    try {
      var raw = localStorage.getItem(this.storageKey);
      if (raw) {
        return JSON.parse(raw);
      }
    } catch (e) {
      // ignore
    }
    return null;
  };

  // Save data to localStorage
  JsHtList.prototype._save = function () {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.value));
    } catch (e) {
      // localStorage might be full or disabled
      console.warn('jshtlist: Failed to save to localStorage', e);
    }
  };

  // Create a cursor (same as PyHtList's cursor())
  JsHtList.prototype.cursor = function () {
    return new Cursor(this);
  };

  // Render all tables as HTML into the bound div
  JsHtList.prototype._render = function () {
    if (!this.div) return;
    var html = this._generateHTML();
    this.div.innerHTML = html;
  };

  // Generate HTML table representation of all data
  JsHtList.prototype._generateHTML = function () {
    var html = '';
    var tableNames = Object.keys(this.value);
    var t, tableName, rows, r, row, c, cell;

    for (t = 0; t < tableNames.length; t++) {
      tableName = tableNames[t];
      rows = this.value[tableName];

      html += '<div class="jshtlist-table-wrapper">';
      html += '<h3 class="jshtlist-table-name">' + this._escapeHtml(tableName) + '</h3>';
      html += '<table class="jshtlist-table">';

      if (rows && rows.length > 0) {
        // Header row (first row as header)
        html += '<thead><tr>';
        for (c = 0; c < rows[0].length; c++) {
          html += '<th>Col ' + (c + 1) + '</th>';
        }
        html += '</tr></thead>';

        // Data rows
        html += '<tbody>';
        for (r = 0; r < rows.length; r++) {
          row = rows[r];
          html += '<tr>';
          for (c = 0; c < row.length; c++) {
            cell = row[c];
            html += '<td>' + this._escapeHtml(String(cell)) + '</td>';
          }
          html += '</tr>';
        }
        html += '</tbody>';
      } else {
        html += '<tbody><tr><td class="jshtlist-empty">(empty table)</td></tr></tbody>';
      }

      html += '</table>';
      html += '<div class="jshtlist-row-count">' + (rows ? rows.length : 0) + ' row(s)</div>';
      html += '</div>';
    }

    return html;
  };

  // Escape HTML special characters
  JsHtList.prototype._escapeHtml = function (str) {
    var div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
  };

  // Execute a SQL command and re-render the display
  JsHtList.prototype.execute = function (command, data) {
    var cur = this.cursor();
    cur.execute(command, data);
    this._render();
  };

  // Execute many commands and re-render
  JsHtList.prototype.executemany = function (command, datas) {
    var cur = this.cursor();
    cur.executemany(command, datas);
    this._render();
  };

  // Select and return data without re-rendering
  JsHtList.prototype.query = function (command, data) {
    var cur = this.cursor();
    cur.execute(command, data);
    return cur.fetchall();
  };

  // Clear all data
  JsHtList.prototype.clear = function () {
    this.value = { htlist: [], db: [] };
    this._save();
    if (this.div) {
      this._render();
    }
  };

  // Refresh display (re-render from current data)
  JsHtList.prototype.refresh = function () {
    if (this.div) {
      this._render();
    }
  };

  // Destroy the instance and optionally remove localStorage data
  JsHtList.prototype.destroy = function (clearStorage) {
    if (clearStorage) {
      try {
        localStorage.removeItem(this.storageKey);
      } catch (e) {}
    }
    if (this.div) {
      this.div.innerHTML = '';
    }
    this.value = null;
    this.div = null;
  };

  // Add default CSS styles (call once to inject styles)
  JsHtList.injectStyles = function () {
    var css = `
      .jshtlist-table-wrapper {
        margin-bottom: 20px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      .jshtlist-table-name {
        margin: 0 0 8px 0;
        font-size: 16px;
        font-weight: 600;
        color: #333;
      }
      .jshtlist-table {
        border-collapse: collapse;
        width: 100%;
        background: #fff;
        border: 1px solid #e0e0e0;
        border-radius: 4px;
        overflow: hidden;
      }
      .jshtlist-table th {
        background: #f5f5f5;
        font-weight: 600;
        text-align: left;
        padding: 8px 12px;
        border-bottom: 2px solid #e0e0e0;
        color: #555;
        font-size: 13px;
      }
      .jshtlist-table td {
        padding: 6px 12px;
        border-bottom: 1px solid #f0f0f0;
        color: #333;
        font-size: 13px;
      }
      .jshtlist-table tr:hover td {
        background: #fafafa;
      }
      .jshtlist-empty {
        color: #999;
        font-style: italic;
        text-align: center;
        padding: 20px;
      }
      .jshtlist-row-count {
        font-size: 12px;
        color: #888;
        margin-top: 4px;
      }
    `;
    var style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
  };

  // ============================================================
  // Exports
  // ============================================================
  global.JsHtList = JsHtList;
  global.jshtlist = {
    JsHtList: JsHtList,
    connect: function (options) {
      return new JsHtList(options);
    }
  };

})(typeof window !== 'undefined' ? window : this);