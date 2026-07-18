# JsHtList

> 一个轻量级、零依赖的浏览器端 SQL 风格数据库库。从 Python PyHtList 移植而来，数据存储在内存中，可选 localStorage 持久化。

## 特性

1. **零依赖**：纯原生 JavaScript，无需任何第三方库
2. **SQL 风格语法**：使用熟悉的 CREATE TABLE、INSERT INTO、SELECT、UPDATE、DELETE 等命令操作数据
3. **自动渲染**：绑定 HTML div 即可自动展示表格数据，带清爽的默认样式
4. **localStorage 持久化**：数据自动保存到浏览器 localStorage，刷新页面不丢失
5. **轻量小巧**：压缩后仅约 4KB

## 快速开始

### 1. 在 HTML 中引入

```html
<!-- 方式一：通过 Gitee Raw（开发调试） -->
<script src="https://gitee.com/shawn_python/ht/raw/master/jshtlist/jshtlist.js"></script>

<!-- 方式二：通过 GitHub CDN（生产推荐） -->
<!-- 从 Gitee 同步到 GitHub 后使用 jsDelivr -->
<script src="https://cdn.jsdelivr.net/gh/Shawn3146/jshtlist@v1.0.0/jshtlist.min.js"></script>
```

### 2. 注入默认样式（可选但推荐）

```html
<script>
  JsHtList.injectStyles();
</script>
```

### 3. 创建实例并绑定 div

```html
<div id="db-display"></div>

<script>
  // 绑定 div，自动渲染已有数据
  var db = new JsHtList({
    div: '#db-display',
    storageKey: 'my_app_db'  // localStorage 键名（可选，默认 'jshtlist_db'）
  });
</script>
```

### 4. 使用 SQL 操作数据

```javascript
// 创建表
db.execute("create table if not exists users");

// 插入数据（数组格式）
db.execute("insert into users values (1, 'Alice', 28)");
db.execute("insert into users values (2, 'Bob', 35)");
db.execute("insert into users values (3, 'Charlie', 22)");

// 查询所有数据
var allUsers = db.query("select * from users");
console.log(allUsers);
// 输出：[ [1, "Alice", 28], [2, "Bob", 35], [3, "Charlie", 22] ]

// 更新数据（按行号，从 1 开始）
db.execute("update users set 2 ('Bob', 36)");   // 更新第 2 行

// 删除数据（按行号）
db.execute("delete from users index 3");         // 删除第 3 行

// 清空表
db.execute("delete from users");
```

### 5. 使用 Cursor 风格（类似 Python DB-API）

```javascript
var cur = db.cursor();
cur.execute("select * from users");
var rows = cur.fetchall();

// 或者只取一行
cur.execute("select 2 from users");
var row = cur.fetchone();  // 获取第 2 行
```

## API 文档

### JsHtList 类

| 方法 / 属性 | 说明 |
| --- | --- |
| new JsHtList(options) | 创建实例。options.div 为 DOM 元素或选择器；options.storageKey 为 localStorage 键名 |
| execute(sql, data?) | 执行 SQL 命令，自动重新渲染绑定的 div |
| executemany(sql, datas) | 批量执行 SQL 命令 |
| query(sql, data?) | 执行查询，返回结果数组（不重新渲染） |
| cursor() | 返回一个 Cursor 对象 |
| clear() | 清空所有数据 |
| refresh() | 重新渲染绑定的 div |
| destroy(clearStorage?) | 销毁实例，可选是否清除 localStorage 数据 |
| JsHtList.injectStyles() | 向页面注入默认表格样式（静态方法） |

### Cursor 类

| 方法 | 说明 |
| --- | --- |
| cursor.execute(sql, data?) | 执行 SQL 命令 |
| cursor.executemany(sql, datas) | 批量执行 |
| cursor.fetchall() | 获取所有结果行 |
| cursor.fetchone(index?) | 获取指定行（默认第 1 行） |

### 支持的 SQL 语法

| 命令 | 示例 |
| --- | --- |
| CREATE TABLE [IF NOT EXISTS] name | create table if not exists users |
| DROP TABLE [IF EXISTS] name | drop table if exists users |
| INSERT INTO name VALUES (...) | insert into users values (1, 'Alice', 28) |
| SELECT * FROM name | select * from users |
| SELECT N FROM name | select 2 from users（获取第 N 行） |
| UPDATE name SET N (...) | update users set 2 ('Bob', 36)（更新第 N 行） |
| DELETE FROM name | delete from users（清空表） |
| DELETE FROM name INDEX N | delete from users index 3（删除第 N 行） |
| 占位符 &s | execute("insert into users values &s", [val]) |

## 完整示例

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>JsHtList 演示</title>
</head>
<body>
  <h1>JsHtList 数据库演示</h1>
  <div id="app"></div>

  <script src="https://cdn.jsdelivr.net/gh/Shawn3146/jshtlist@v1.0.0/jshtlist.min.js"></script>
  <script>
    // 注入样式
    JsHtList.injectStyles();

    // 创建数据库实例
    var db = new JsHtList({ div: '#app' });

    // 建表并写入数据
    db.execute("create table if not exists products");
    db.execute("insert into products values (1, '苹果', 5.8)");
    db.execute("insert into products values (2, '香蕉', 3.5)");
    db.execute("insert into products values (3, '樱桃', 12.0)");

    // 数据会自动渲染到 #app 中
  </script>
</body>
</html>
```

## 浏览器兼容性

支持所有现代浏览器（Chrome、Firefox、Safari、Edge），以及 IE 11+（需自行 polyfill Object.keys）。

## 许可

MIT License

Copyright (c) 2026 Shawn