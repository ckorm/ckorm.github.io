#!/usr/bin/env node
'use strict';
// 打包 Netlify Server 所需资源：密文包、清单、混淆题库，全部复制到 netlify/server/data/
// 明文 .bundle-key、src-client、local-tools 不复制；部署时在 Netlify 环境变量配置 BUNDLE_KEY
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DATA = path.join(ROOT, 'netlify', 'server', 'data');
fs.mkdirSync(DATA, { recursive: true });

const items = [
  [path.join(ROOT, 'public', 'cloud', 'bundle.json'), 'bundle.json'],
  [path.join(ROOT, 'server', 'data', 'bundle-manifest.json'), 'bundle-manifest.json'],
  [path.join(ROOT, 'server', 'data', 'questions.json'), 'questions.json'],
  [path.join(ROOT, 'server', 'data', '.bundle-key'), 'key.txt'],
];
for (const [src, name] of items) {
  if (!fs.existsSync(src)) throw new Error('缺少构建产物: ' + src);
  fs.copyFileSync(src, path.join(DATA, name));
}
// 同步静态部署产物到上传目录（如果存在）
const UPLOAD = path.join(ROOT, '..', 'triangle-lies-upload');
if (fs.existsSync(UPLOAD)) {
  fs.mkdirSync(path.join(UPLOAD, 'netlify', 'server', 'data'), { recursive: true });
  for (const [, name] of items) fs.copyFileSync(path.join(DATA, name), path.join(UPLOAD, 'netlify', 'server', 'data', name));
  for (const f of ['netlify.toml', 'netlify/server/index.js', 'package.json', 'package-lock.json', 'public/loader.js', 'public/index.html', 'public/cloud/bundle.json', 'server/cloud.js', 'server/db.js', 'server/index.js', 'server/room.js', 'server/questions.js']) {
    const dst = path.join(UPLOAD, f);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(path.join(ROOT, f), dst);
  }
}
console.log('netlify server data ready:', fs.readdirSync(DATA).join(', '));
